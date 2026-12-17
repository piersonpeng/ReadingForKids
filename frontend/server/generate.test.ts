// @vitest-environment node
import { afterEach, expect, test, vi } from 'vitest'
import { generate, plan, storyQualityIssues, validateDraft } from './generate'
import { storyPrompt, defaults } from '../src/storySettings'
import { missingWords } from '../src/content/dictionary'
import { checkCatalog, seed } from '../src/catalog'
const book = seed.books[2]
const { target, review } = plan(book, 3, () => 0)
const pages = ['Hello, friend!', 'It is yellow.', 'I like a banana.', 'I like an apple.']
const sample = {
  title: 'Fruit',
  pages,
  words: [
    ...new Set(
      pages
        .join(' ')
        .toLowerCase()
        .match(/[a-z]+/g),
    ),
  ].map((word) =>
    word === 'apple'
      ? { word, kind: 'extension', meaningZh: '苹果', hintZh: '和香蕉一样都是水果' }
      : { word, meaningZh: '测试' },
  ),
}
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
test('draws from each earlier unit within this book, including unsorted units', () => {
  expect(plan(book, 1).review).toEqual([])
  expect(plan({ ...book, units: [...book.units].reverse() }, 2, () => 0).review).toEqual([review[0]])
  expect(review.map((v) => v.word)).toEqual(['hello', 'yellow'])
  expect(plan(book, 3, () => 0.99).review.map((v) => v.word)).toEqual(['name', 'red'])
  expect(plan(book, 3, () => 0.99).review.map((v) => v.pattern)).toEqual(['My name is ...', 'I see ...'])
})
test('requires target and review words and extension coverage, while sentence patterns stay optional', () => {
  expect(validateDraft(sample, book, target, review).published).toBe(false)
  for (const pages of [
    ['Hello, friend!', 'I like a banana and an apple.'],
    ['It is yellow.', 'A banana and an apple.'],
  ]) {
    expect(() => validateDraft({ ...sample, pages }, book, target, review)).toThrow(/Unit/)
  }
  expect(() =>
    validateDraft(
      { ...sample, words: sample.words.filter((w) => w.word !== 'apple') },
      book,
      target,
      review,
    ),
  ).toThrow(/扩展词/)
  const filled = validateDraft({ ...sample, words: sample.words.slice(1) }, book, target, review)
  expect(filled.words.find((w) => w.word === 'hello')).toMatchObject({
    meaningZh: '你好',
    kind: 'studied',
  })
  const optionalPatternDraft = validateDraft(
    {
      ...sample,
      pages: ['Hello, friend!', 'The yellow banana is sweet.', 'I share an apple.'],
    },
    book,
    { ...target, patterns: ['I have ...'] },
    review,
  )
  expect(optionalPatternDraft.published).toBe(false)
})
test('checks the provider response before returning an unpublished draft', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0)
  const provider = vi.fn().mockResolvedValue(
    Response.json({
      choices: [
        {
          message: {
            content: '<think>internal</think>' + JSON.stringify({ ...sample, published: true }),
          },
        },
      ],
    }),
  )
  vi.stubGlobal('fetch', provider)
  try {
    const result = await generate(book, 3, '水果', { LLM_API_KEY: 'test' })
    expect(result.draft).toMatchObject({
      title: 'Fruit',
      published: false,
      bookId: book.id,
      position: 3,
    })
    expect(provider).toHaveBeenCalledTimes(1)
    const { messages } = JSON.parse(provider.mock.calls[0][1].body)
    expect(messages[0]).toEqual({ role: 'system', content: storyPrompt(target, book.gradeLevel) })
    const prompt = JSON.parse(messages[1].content)
    expect(prompt.review).toEqual(review)
    expect(prompt.target).toEqual(target)
  } finally {
    vi.restoreAllMocks()
  }
})
test('attaches aligned Chinese translations without requiring them for a valid draft', () => {
  const pagesZh = ['你好，朋友！', '它是黄色的。', '我喜欢香蕉。', '我喜欢苹果。']
  const translated = validateDraft({ ...sample, pagesZh }, book, target, review)
  expect(translated.translations).toEqual(pages.map((text, i) => ({ text, zh: pagesZh[i] })))
  const mismatched = validateDraft({ ...sample, pagesZh: pagesZh.slice(1) }, book, target, review)
  expect(mismatched.translations).toBeUndefined()
})
test('rejects duplicate units and orphaned stories', () => {
  expect(() =>
    checkCatalog({
      ...seed,
      books: [...seed.books, { ...book, id: 'extra', publisher: 'test', units: [target, target] }],
    }),
  ).toThrow(/重复/)
  expect(() => checkCatalog({ ...seed, books: seed.books.slice(0, 2) })).toThrow(/关联/)
})

test('merges repeated tokens, prefers the extension and uses the reader dictionary for compounds', () => {
  const raw = {
    ...sample,
    pages: [...pages, '‘I’m’ here. An English book.'],
    words: [
      { word: 'Apple!', meaningZh: '苹果', phonetic: '/ˈæpəl/' },
      ...sample.words.filter((w) => !['i', 'banana', 'yellow'].includes(w.word)),
      { word: 'apple', meaningZh: '苹果', kind: 'extension', hintZh: null },
      { word: 'English book', meaningZh: '英语书' },
      { word: 'I’m', meaningZh: '我是' },
      { word: "I'm", meaningZh: '我是' },
      { word: 'banana', meaningZh: '' },
      { word: 'other', meaningZh: '其他' },
    ],
  }
  const result = validateDraft(raw, book, target, review)
  const keys = result.words.map((w) => w.word)
  expect(new Set(keys).size).toBe(keys.length)
  expect(keys).not.toContain('other')
  expect(keys).toEqual(expect.arrayContaining(["i'm", 'english', 'book', 'banana', 'yellow', 'i']))
  expect(result.words.find((w) => w.word === 'apple')).toMatchObject({
    kind: 'extension',
    hintZh: '和香蕉一样都是水果',
    phonetic: '/ˈæpəl/',
  })
  expect(missingWords(result.pages, result.words)).toEqual([])
})
function response(data: unknown) {
  return Response.json({ choices: [{ message: { content: JSON.stringify(data) } }] })
}
const incomplete = { ...sample, pages: [...pages, 'Mia smiles.'] }
test('only requests unknown words once and ignores edits to the story or existing definitions', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0)
  const provider = vi
    .fn()
    .mockResolvedValueOnce(response(incomplete))
    .mockResolvedValueOnce(
      response({
        title: 'Changed',
        pages: [],
        published: true,
        words: [
          { word: 'apple', meaningZh: '不要覆盖' },
          { word: 'Mia', meaningZh: '米娅' },
          { word: 'smiles', meaningZh: '微笑' },
          { word: 'smiles', meaningZh: '重复' },
          { word: 'extra', meaningZh: '无关词' },
        ],
      }),
    )
  vi.stubGlobal('fetch', provider)
  const { draft } = await generate(book, 3, '水果', { LLM_API_KEY: 'test' })
  expect(provider).toHaveBeenCalledTimes(2)
  const repair = JSON.parse(JSON.parse(provider.mock.calls[1][1].body).messages[1].content)
  expect(repair).toEqual({ missing: ['mia', 'smiles'], pages: incomplete.pages })
  expect(draft).toMatchObject({ title: sample.title, pages: incomplete.pages, published: false })
  expect(draft.words.find((w) => w.word === 'apple')?.meaningZh).toBe('苹果')
  expect(draft.words.length).toBe(sample.words.length + 2)
  expect(missingWords(draft.pages, draft.words)).toEqual([])
})
test('an unavailable dictionary repair preserves the draft for review', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0)
  const provider = vi
    .fn()
    .mockResolvedValueOnce(response(incomplete))
    .mockRejectedValueOnce(new Error('timeout'))
  vi.stubGlobal('fetch', provider)
  const { draft } = await generate(book, 3, '水果', { LLM_API_KEY: 'test' })
  expect(provider).toHaveBeenCalledTimes(2)
  expect(draft.published).toBe(false)
  expect(missingWords(draft.pages, draft.words)).toEqual(['mia', 'smiles'])
})

test('sentence patterns are passed as suggestions and never block a natural story', () => {
  const prompt = storyPrompt({ ...target, patterns: ['I have ... / We have ...'] }, book.gradeLevel)
  expect(prompt).toContain('最多 2 组参考句式（可不使用）')
  expect(prompt).toContain('review 的 pattern 只作参考')
})

test('flags worksheet-like openings and repetitive dialogue for a bounded polish pass', () => {
  const pages = [
    'Four classmates waited for a welcome show.',
    'Classmate May arrived, and Lina said, “Nice to see you again.”',
    '“What does she look like?” Ben asked, pointing at the scarf.',
    'She had wavy hair and a red scarf.',
    '“Where are you from?” Ben asked.',
    'May replied, “I’m from the UK.”',
    'May added, “I can sing.”',
    'May jumped and said, “I can dance.”',
    'Their dance needed a bell, but Ben dropped it by the washroom.',
    'The bell rolled behind the open door, so everyone hurried after it.',
    'Ben looked at his sticky hand and read, “Wash your hands.”',
    'He washed and spotted the bell shining in the basin.',
    'May rang it, and all four classmates began their dance.',
  ]
  expect(storyQualityIssues(pages)).toEqual(
    expect.arrayContaining(['转述动词过密', '连续问答过多', '开头先列人物和背景']),
  )
})

test('accepts a polish pass only when it retains required words and improves the story signals', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0)
  const mechanicalPages = [
    'I said hello, friend!',
    'I said hello, friend!',
    'I said hello, friend!',
    'I said hello, friend!',
    'I said hello, friend!',
    'It is yellow.',
    'I like a banana.',
    'I like an apple.',
  ]
  const firstDraft = {
    ...sample,
    pages: mechanicalPages,
    words: [...sample.words, { word: 'said', meaningZh: '说', kind: 'glue' as const }],
  }
  const provider = vi
    .fn()
    .mockResolvedValueOnce(response(firstDraft))
    .mockResolvedValueOnce(response({ title: 'A Better Day', pages: sample.pages }))
  vi.stubGlobal('fetch', provider)
  const { draft } = await generate(book, 3, '水果', { LLM_API_KEY: 'test' })
  expect(provider).toHaveBeenCalledTimes(2)
  expect(draft.title).toBe('A Better Day')
  expect(draft.pages).toEqual(sample.pages)
})

test('large candidate lists do not increase the story vocabulary budget, even for counting units', () => {
  const large = {
    ...target,
    words: Array.from({ length: 24 }, (_, i) => ({ word: String(i + 1), meaningZh: '数字' })),
    patterns: Array(11).fill('I have ...'),
  }
  expect(storyPrompt(large, book.gradeLevel)).toContain('1 至 4 个词条')
  expect(
    storyPrompt(
      { ...target, words: target.words.slice(0, 1), patterns: target.patterns.slice(0, 1) },
      book.gradeLevel,
    ),
  ).toContain('1 个词条')
})

test('the selected textbook grade and saved settings reach the model without extra calls', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0)
  const provider = vi.fn().mockResolvedValue(response(sample))
  vi.stubGlobal('fetch', provider)
  const settings = structuredClone(defaults)
  settings.prompt = '写一个温暖的谜题。'
  settings.levels[4].minWords = 123
  settings.levels[4].guidance = '用一场误会引出线索。'
  const result = await generate(
    { ...book, gradeLevel: '五年级' },
    3,
    '水果',
    { LLM_API_KEY: 'mock' },
    settings,
  )
  const system = JSON.parse(provider.mock.calls[0][1].body).messages[0].content
  expect(system).toContain(settings.prompt)
  expect(system).toContain('123 至 160 个英文单词')
  expect(system).toContain(settings.levels[4].guidance)
  expect(system).toContain('禁止暴力')
  expect(system).toContain('只输出一个 JSON 对象')
  expect(result.draft.pages).toEqual(pages)
  expect(provider).toHaveBeenCalledTimes(1)
})
