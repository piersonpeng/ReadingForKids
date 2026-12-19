import type { Book } from './catalog.ts'
import { readingWords } from './content/dictionary.ts'
import { splitDialogue } from './dialogue.ts'
import { levelFor, limitsFor, measure, type StorySettings } from './storySettings.ts'
import type { Outline } from './storyWorkflow.ts'

// A small, deliberately transparent baseline for suggestions, not a test of what a child knows.
const vocabulary = [
  `a an the this that these those i me my mine we us our you your he him his she her it its they them their
  and or but in on of at by to for with from up down out here there yes no not too so what where who how
  be am is are was were do does did have has had can go come get see look want like love play help run sit
  eat drink make take give say read sing jump put open close stop let big small little good bad old new red blue
  green yellow black white one two three four five six seven eight nine ten mom mum dad mother father baby
  sister brother friend boy girl cat dog fish bird apple banana cake milk water bag book pen ball hand head eye
  foot ear nose mouth happy sad hello hi bye please thank thanks oh wow ah ha hey again now day name`,
  `some any all every each other more another much many first last next over under into behind near back away
  as only very then when why which whose if well just really could will would must may should must right left
  find ask tell call hear listen watch walk turn stand start try need bring keep know think feel laugh smile cry
  pull push hold pick shout wait drop sleep wake wash fly dance move draw write use give catch hide share
  fast slow funny nice long short tall warm cold hot wet hungry tired pretty best fine easy ready late lost time
  morning night today tomorrow yesterday minute hour clock o'clock am pm school home house room bed door
  box table desk chair window tree sun rain wind sky grass park shop toy car shoe hat coat sock food lunch breakfast
  grandma grandpa family face hair tail leg arm birthday paper colour color football rabbit mouse bear panda`,
  `still every even always never once before after around outside inside above through without about together
  something nothing everyone anything someone nobody both same enough because until than again already way
  answer reply whisper point forget remember understand leave change show begin finish fall happen roll carry
  climb ring throw pass check touch follow worry clean cover ride meet send bring choose try plan visit work
  enjoy cook wear buy cut lose smile nod reach smile sound mean kind quiet busy strong careful wrong straight
  beautiful loud bright high low small soft hard sure safe different perfect far afternoon evening week weekend
  game people story class teacher student homework yard garden field kitchen bedroom breakfast dinner party
  blanket kite bike light raincoat cloud music gift picture photo song animal basket bell toy coat water`,
  'behind suddenly nearly maybe quickly slowly carefully slowly really sometimes early twice soon second later surprised idea laugh basket present practice ask decide learn guess miss break weather rain ground sky flower hill lake town paper letter pocket please together matter',
  'perhaps instead finally however although probably whenever enough suddenly already tomorrow across between almost moment nobody everything somewhere question place reason family mistake surprised welcome promise notice return explain discover possible important excited proud nervous',
  'imagine decide agree explain suggest invite collect appear disappear remember surprise ordinary moment suddenly different excited unusual interesting idea problem carefully quietly reason worried curious special continue practice wonderful important surprise already',
].map((list) => list.split(/\s+/))

const irregular = new Map(Object.entries({
  said: 'say', told: 'tell', took: 'take', seen: 'see', saw: 'see', came: 'come', went: 'go',
  gone: 'go', got: 'get', ran: 'run', ate: 'eat', woke: 'wake', made: 'make', gave: 'give',
  put: 'put', sat: 'sit', stood: 'stand', heard: 'hear', slept: 'sleep', found: 'find', hid: 'hide',
  sang: 'sing', began: 'begin', flew: 'fly', thought: 'think', fell: 'fall', felt: 'feel', caught: 'catch',
  held: 'hold', feet: 'foot', children: 'child', brought: 'bring', rang: 'ring', left: 'leave',
}))

function familiar(word: string, known: Set<string>) {
  if (known.has(word) || known.has(irregular.get(word) ?? '')) return true
  const base = word.replace(/(?:'s|'re|'ve|'m|'ll|'d|n't)$/, '')
  if (known.has(base) || ["can't", "won't", "let's"].includes(word)) return true
  if (known.has(word.replace(/(?:ies|ied)$/, 'y'))) return true
  if (known.has(word.replace(/(?:es|s)$/, ''))) return true
  const stem = word.replace(/(?:ed|ing)$/, '')
  return stem !== word && (known.has(stem) || known.has(stem + 'e') || known.has(stem.replace(/(.)\1$/, '$1')))
}

function suspectWords(pages: string[], book: Book, position: number, outline?: Outline) {
  const known = new Set(vocabulary.slice(0, limitsFor(book.gradeLevel).rank + 1).flat())
  const details = [
    ...book.units.filter((unit) => unit.position <= position).flatMap((u) => u.words.map((row) => row.word)),
    ...(outline?.characters.map((c) => c.name) ?? []),
    ...(outline?.newWords ?? []),
  ]
  for (const word of readingWords(details)) known.add(word)
  return readingWords(pages).filter((word) => !familiar(word, known))
}

const reportingVerb = /\b(?:said|says|asks?|asked|replied|answered|added|told|called|shouted|whispered)\b/i
function readingSignals(pages: string[]) {
  const parts = pages.map(splitDialogue)
  const dialogue = parts.map((line) => line.some((p) => p.dialogue))
  const quotedLines = dialogue.filter(Boolean).length
  let longestRun = 0
  let run = 0
  for (const spoken of dialogue) {
    run = spoken ? 0 : run + 1
    longestRun = Math.max(longestRun, run)
  }
  const issues: string[] = []
  if (pages.length && !quotedLines) issues.push('没有引号对白')
  else if (quotedLines < pages.length * 0.25) issues.push('对白偏少')
  if (longestRun >= 5) issues.push('连续旁白过长')
  if (pages.some((page) => (page.match(/"/g)?.length ?? 0) % 2 || (page.match(/“/g)?.length ?? 0) !== (page.match(/”/g)?.length ?? 0))) {
    issues.push('引号不配对')
  }
  const reporting = parts.filter((line) => line.some((p) => !p.dialogue && reportingVerb.test(p.text))).length
  if (reporting >= Math.max(5, Math.ceil(pages.length * 0.32))) issues.push('转述动词过密')

  // Two adjacent exchanges, not two questions anywhere in the story.
  const question = pages.map((p) => /[?？]/.test(p))
  const exchange = (i: number) => question[i] && !question[i + 1] && i + 1 < pages.length &&
    ((dialogue[i] && dialogue[i + 1]) || (!dialogue[i] && !dialogue[i + 1]))
  if (question.some((_, i) => exchange(i) && exchange(i + 2))) issues.push('连续问答过多')
  if (/^(?:one|two|three|four|five|several|many)\s+(?:[a-z]+\s+){0,3}(?:waited|stood|sat|were|was|went|came)\b/i.test(pages[0]?.trim() ?? '')) {
    issues.push('开头先列人物和背景')
  }
  const shifts = pages.filter((p) => /\b(?:last (?:night|evening)|this morning|yesterday|the next (?:day|morning)|tomorrow)\b/i.test(p))
  if (shifts.length >= 3) issues.push('时间多次跳转')
  return { quotedLines, longestRun, issues }
}

export function storyQualityIssues(pages: string[]) {
  return readingSignals(pages).issues
}

export function analyzeStory(pages: string[], book: Book, position: number, settings?: StorySettings, outline?: Outline) {
  const { words, sentences } = measure(pages.join('\n'))
  const { quotedLines, longestRun, issues } = readingSignals(pages)
  const level = levelFor(book.gradeLevel, settings)
  const { lineWords } = limitsFor(book.gradeLevel)
  const longLines = pages.flatMap((page, i) => measure(page).words > lineWords ? [i + 1] : [])
  const unknown = suspectWords(pages, book, position, outline)
  if (words < level.minWords || words > level.maxWords) issues.push('词数超出目标范围')
  if (pages.length < level.minSentences || pages.length > level.maxSentences) issues.push('行数超出目标范围')
  if (sentences !== pages.length) issues.push('部分行可能包含多句')
  if (longLines.length) issues.push('有偏长的句子')
  return { words, sentences, lines: pages.length, quotedLines, longestRun, longLines, unknown, issues }
}
