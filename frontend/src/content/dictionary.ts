import type { Book } from '../catalog'
import type { WordEntry } from '../types'
import manifest from '../../../sample-content/manifest.json' with { type: 'json' }
import { normaliseWord } from './words.ts'

const basic: Record<string, string> = {
  i: '我',
  "i'm": '我是',
  "it's": '它是',
  "isn't": '不是',
  "don't": '不',
  "let's": '让我们',
  "what's": '是什么',
  "that's": '那是',
  your: '你的；你们的',
  you: '你；你们',
  our: '我们的',
  they: '他们；她们；它们',
  english: '英语',
  chinese: '中文',
  books: '书（复数）',
  how: '怎样',
  many: '许多',
  read: '读',
  please: '请',
  these: '这些',
  those: '那些',
  from: '来自',
  so: '这么',
  too: '也',
  but: '但是',
  now: '现在',
  out: '出去',
  up: '向上',
  look: '看',
  here: '这里',
  there: '那里',
  see: '看见',
  dog: '狗',
  red: '红色的',
  big: '大的',
  have: '有',
  my: '我的',
  on: '在……上面',
  desk: '书桌',
  put: '放',
  book: '书',
  in: '在……里面',
  take: '带上',
  to: '去；到',
  school: '学校',
  we: '我们',
  go: '去',
  today: '今天',
  elephant: '大象',
  very: '很',
  funny: '有趣的',
  like: '喜欢',
  pandas: '熊猫',
  day: '天',
  runs: '跑',
  drink: '喝',
  hot: '热的',
  at: '在',
  find: '找到',
  share: '分享',
  where: '哪里',
  not: '不',
  bed: '床',
  head: '头',
  toy: '玩具',
  together: '一起',
  do: '助动词，表示提问',
  bananas: '香蕉（复数）',
  and: '和',
  hello: '你好',
  friend: '朋友',
  yellow: '黄色的',
  play: '玩',
  apple: '苹果',
  an: '一个',
  am: '是',
  are: '是',
  can: '可以',
  this: '这个',
  that: '那个',
  she: '她',
  me: '我',
  with: '和……一起',
  what: '什么',
  yes: '是的',
  no: '不',
}

// Resolve each tappable word exactly as the reader does. Multi-word textbook
// phrases cannot serve as individual definitions for each of their parts.
export function readingWords(pages: string[]) {
  return [...new Set(pages.flatMap((p) => p.split(/\s+/).map(normaliseWord)).filter(Boolean))]
}

export function glossary(book: Book, position: number, entries: WordEntry[]) {
  const dictionary = new Map<string, WordEntry>()
  function add(entry: WordEntry) {
    if (/\s/.test(entry.word.trim())) return
    const word = normaliseWord(entry.word)
    if (!word || !entry.meaningZh.trim()) return
    dictionary.set(word, {
      ...entry,
      word,
      phonetic: entry.phonetic || dictionary.get(word)?.phonetic || '',
    })
  }
  for (const [word, meaningZh] of Object.entries(basic))
    add({ word, meaningZh, kind: 'glue', phonetic: '', hintZh: null })
  for (const w of manifest.words)
    add({ word: w.word, meaningZh: w.meaning_zh, kind: 'glue', phonetic: w.phonetic, hintZh: null })
  for (const u of book.units
    .filter((u) => u.position <= position)
    .sort((a, b) => a.position - b.position)) {
    for (const w of u.words) add({ ...w, kind: 'studied', phonetic: '', hintZh: null })
  }
  for (const entry of entries) add(entry)
  return dictionary
}

export function missingWords(pages: string[], entries: { word: string; meaningZh: string }[]) {
  const present = new Set(
    entries
      .filter((w) => w.meaningZh.trim() && !/\s/.test(w.word.trim()))
      .map((w) => normaliseWord(w.word)),
  )
  return readingWords(pages).filter((w) => !present.has(w))
}
