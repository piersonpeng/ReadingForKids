import { trackSchema } from './narration.ts'
import { settingsSchema } from './storySettings.ts'
import { generationSchema, hasWord } from './storyWorkflow.ts'
import { z } from 'zod'
import { fixtureStories } from './content/fixtureStories.ts'
import manifest from '../../sample-content/manifest.json' with { type: 'json' }

const name = z.string().trim().min(1).max(160)
const id = z.string().regex(/^[a-z0-9_-]{1,80}$/i)
const vocab = z.object({ word: name, meaningZh: name })
export const unitSchema = z.object({
  position: z.number().int().positive().max(999),
  title: name,
  words: z.array(vocab).min(1).max(200),
  patterns: z.array(name).min(1).max(50),
})
export const bookSchema = z.object({
  publisher: name,
  gradeLevel: name,
  term: name,
  units: z.array(unitSchema).max(100),
})
const definition = vocab.extend({
  phonetic: z.string().max(80).default(''),
  hintZh: name.nullable().default(null),
  kind: z.enum(['extension', 'glue', 'studied', 'name']).default('glue'),
})
const passage = z.string().trim().min(1).max(600)
export const translationText = z.string().trim().min(1).max(800)
export const storySchema = z.object({
  id,
  generation: generationSchema.optional(),
  bookId: id,
  position: z.number().int().positive(),
  wordRefs: z.array(z.object({
    position: z.number().int().positive(),
    word: name,
    role: z.enum(['target', 'review']),
  })).max(40).optional(),
  title: name,
  pages: z.array(passage).min(1).max(100),
  coverUrl: z.string().startsWith('/api/images/').nullable().optional(),
  illustrations: z.array(z.object({
    page: z.number().int().nonnegative().max(99),
    url: z.string().startsWith('/api/images/'),
  })).max(100).optional(),
  imageStyle: z.string().trim().max(2000).optional(),
  translations: z.array(z.object({ text: passage, zh: translationText })).max(100).optional(),
  words: z.array(definition).max(1500),
  published: z.boolean(),
  tracks: z.array(trackSchema).max(4).optional(),
})
export const catalogSchema = z.object({
  storySettings: settingsSchema.optional(),
  revision: z.number().int().nonnegative(),
  books: z.array(bookSchema.extend({ id })).max(500),
  stories: z.array(storySchema).max(2000),
})
export type Book = z.infer<typeof catalogSchema>['books'][number]
export type Unit = z.infer<typeof unitSchema>
export type Item = z.infer<typeof storySchema>
export type Catalog = z.infer<typeof catalogSchema>
export function publishedItems(stories: Item[]) {
  return stories.filter((s) => s.published).map(({ generation: _private, ...story }) => story)
}

export function coversTarget(story: Item, word: string) {
  return hasWord(story.pages, word) && (!story.wordRefs || story.wordRefs.some((ref) =>
    ref.role === 'target' && ref.position === story.position && ref.word.toLowerCase() === word.toLowerCase()))
}

export function refreshStoryReferences(previous: Catalog, updated: Catalog) {
  const existing = new Map(previous.stories.map((s) => [s.id, s]))
  for (const story of updated.stories) {
    const before = existing.get(story.id)
    const changed = before && (before.title !== story.title || before.bookId !== story.bookId ||
      before.position !== story.position || JSON.stringify(before.pages) !== JSON.stringify(story.pages))
    if (changed && story.generation) {
      story.generation.status = 'stale'
      delete story.generation.speakers
    }
    if (story.wordRefs && (!before || changed)) {
      story.wordRefs = story.wordRefs.filter((ref) => hasWord(story.pages, ref.word))
    }
  }
}
export const passageTranslations = (pages: string[], chinese: string[]) =>
  pages.flatMap((text, i) => chinese[i]?.trim() ? [{ text, zh: chinese[i].trim() }] : [])
export const label = (book: Omit<Book, 'id' | 'units'>) =>
  [book.publisher, book.gradeLevel, book.term].join(' ')
export const lines = (s: string) =>
  s
    .split(/\r?\n/)
    .map((v) => v.trim())
    .filter(Boolean)
export function parseWords(s: string) {
  return lines(s).map((line) => {
    const [word, ...meaning] = line.split(/\s*[:：=]\s*|\t/)
    return { word, meaningZh: meaning.join('；') }
  })
}
export function checkCatalog(data: Catalog) {
  const unique = (values: (string | number)[], what: string) => {
    if (new Set(values).size !== values.length) throw new Error(what + '重复')
  }
  unique(
    data.books.map((b) => b.id),
    '教材编号',
  )
  unique(data.books.map(label), '教材版本、年级和册次')
  unique(
    data.stories.map((s) => s.id),
    '故事编号',
  )
  for (const b of data.books) {
    unique(
      b.units.map((u) => u.position),
      '单元序号',
    )
    for (const u of b.units)
      unique(
        u.words.map((w) => w.word.toLowerCase()),
        'Unit ' + u.position + ' 的单词',
      )
  }
  for (const s of data.stories) {
    const book = data.books.find((b) => b.id === s.bookId)
    const unit = book?.units.find((u) => u.position === s.position)
    if (!unit || !book)
      throw new Error('请先移动或删除关联的故事，再移除该单元或教材')
    if (s.wordRefs) {
      unique(s.wordRefs.map((ref) => ref.role + ':' + ref.position + ':' + ref.word.toLowerCase()), '故事单词引用')
      for (const ref of s.wordRefs) {
        const refUnit = book.units.find((u) => u.position === ref.position)
        if (!refUnit?.words.some((word) => word.word.toLowerCase() === ref.word.toLowerCase())) {
          throw new Error('故事关联的单词必须来自所属教材单元')
        }
        if (ref.role === 'target' && ref.position !== s.position) {
          throw new Error('故事目标词必须来自故事所属单元')
        }
        if (ref.role === 'review' && ref.position >= s.position) {
          throw new Error('故事复习词必须来自之前的单元')
        }
      }
    }
  }
  return data
}
function unit(position: number, title: string, words: string, ...patterns: string[]) {
  return { position, title, words: parseWords(words.replaceAll('|', '\n')), patterns }
}
export const seed: Catalog = checkCatalog(
  catalogSchema.parse({
    revision: 0,
    books: [
      {
        id: 'pep1',
        publisher: '人教版',
        gradeLevel: '三年级',
        term: '上册',
        units: [
          unit(
            1,
            'Good night',
            'blue:蓝色|red:红色|teeth:牙齿|night:夜晚|good:好的',
            'I have a ...',
            'It is ...',
          ),
          unit(
            2,
            'My world',
            'bag:书包|book:书|school:学校|zoo:动物园|monkey:猴子|big:大的',
            'I see ...',
            'I like ...',
          ),
          unit(
            3,
            'A rainy day',
            'rainy:下雨的|boots:雨靴|dog:狗|water:水|milk:牛奶|home:家',
            'I put on ...',
            'We drink ...',
          ),
        ],
      },
      {
        id: 'pep2',
        publisher: '人教版',
        gradeLevel: '三年级',
        term: '下册',
        units: [
          unit(
            1,
            'Look around',
            'carrot:胡萝卜|rabbit:兔子|hat:帽子|chair:椅子|orange:橙色的',
            'Where is ...?',
            'I find ...',
          ),
          unit(
            2,
            'Let’s play',
            'toys:玩具|ball:球|car:汽车|share:分享|play:玩',
            'We share ...',
            'I have ...',
          ),
        ],
      },
      {
        id: 'fltrp',
        publisher: '外研版',
        gradeLevel: '三年级',
        term: '上册',
        units: [
          unit(1, 'Hello', 'hello:你好|friend:朋友|name:名字', 'Hello, ...!', 'My name is ...'),
          unit(2, 'Colours', 'yellow:黄色的|green:绿色的|red:红色的', 'It is ...', 'I see ...'),
          unit(3, 'Fruit time', 'banana:香蕉|fruit:水果|sweet:甜的', 'I like ...', 'Do you like ...?'),
        ],
      },
    ],
    stories: [
      {
        id: 'brush-your-teeth',
        title: manifest.story.title,
        bookId: 'pep1',
        position: 1,
        published: true,
        pages: manifest.pages.map((p) => p.text),
        translations: passageTranslations(manifest.pages.map((p) => p.text), [
          '汤姆有一把蓝色的牙刷。',
          '每天晚上，汤姆都会刷牙。',
          '牙刷旧了。汤姆想要一把新的。',
          '妈妈买了一把红色的牙刷。',
          '这是给汤姆的新牙刷。',
          '汤姆用这把红色的牙刷刷牙。',
          '他每天晚上都用牙膏。',
          '晚安，汤姆。',
        ]),
        words: manifest.words.map((w) => ({ ...w, meaningZh: w.meaning_zh, hintZh: w.hint_zh ?? null })),
      },
      ...fixtureStories.map((s) => ({
        id: s.id,
        title: s.title,
        position: s.unitPosition,
        bookId: s.course.sequence === 5 ? 'pep1' : 'pep2',
        published: true,
        pages: s.pages.map((p) => p.text),
        translations: s.pages.flatMap((p) => p.translationZh ? [{ text: p.text, zh: p.translationZh }] : []),
        words: [],
      })),
      {
        id: 'banana',
        title: 'A Banana for Two',
        bookId: 'fltrp',
        position: 3,
        published: true,
        pages: [
          'Hello, my friend!',
          'I see a yellow banana.',
          'Do you like fruit?',
          'I like bananas and apples.',
          'We share a sweet banana.',
        ],
        translations: [
          { text: 'Hello, my friend!', zh: '你好，我的朋友！' },
          { text: 'I see a yellow banana.', zh: '我看到一根黄色的香蕉。' },
          { text: 'Do you like fruit?', zh: '你喜欢水果吗？' },
          { text: 'I like bananas and apples.', zh: '我喜欢香蕉和苹果。' },
          { text: 'We share a sweet banana.', zh: '我们一起吃一根甜甜的香蕉。' },
        ],
        words: [
          {
            word: 'apples',
            meaningZh: '苹果（复数）',
            phonetic: '/ˈæpəlz/',
            kind: 'extension',
            hintZh: 'banana 是香蕉，apple 是苹果，都是水果。',
          },
        ],
      },
    ],
  }),
)
