// @vitest-environment node
import { afterEach, expect, test, vi } from 'vitest'
import { generate, plan, storyQualityIssues, validateDraft } from './generate'
import { defaults, stagePrompts, measure } from '../src/storySettings'
import { missingWords, readingWords } from '../src/content/dictionary'
import { checkCatalog, refreshStoryReferences, seed } from '../src/catalog'
import { analyzeStory } from '../src/storyQuality'
import { prepareDialogue } from '../src/dialogue'
import { outlineSchema } from '../src/storyWorkflow'

const book = seed.books[2]
const { target, review } = plan(book, 3)
const outline = {
  storyIdea: 'A runaway banana turns into a shared snack.',
  setting: 'The classroom at lunch.',
  characters: [
    { name: 'Mia', wants: 'to catch the rolling banana' },
    { name: 'Ben', wants: 'to help Mia' },
  ],
  opening: 'A banana rolls away from Mia.',
  beats: ['The banana rolls under the desk.', 'Mia and Ben block its path.'],
  keyDialogue: [
    { speaker: 'Mia', line: 'Run with me!', effect: 'Ben runs after the banana.' },
    { speaker: 'Ben', line: 'I can block the desk!', effect: 'Mia changes direction.' },
  ],
  ending: 'Mia and Ben share the banana.',
  targetWords: ['banana'],
  reviewWords: [],
  newWords: [],
}
const selected = { targetWords: ['banana'], reviewWords: [], newWords: [] as string[] }
const pages = [
  '“Mia, the banana rolls!” Ben called.',
  'Mia ran to the desk.',
  '“Look out!” she cried.',
  'The banana rolled on.',
  'Ben put his bag down.',
  '“I have it!” Mia said.',
  'They laughed.',
  '“Let’s share it.”',
]
const pagesZh = ['米娅，香蕉滚走了！', '米娅跑向桌子。', '小心！她喊道。', '香蕉继续滚。', '本放下了书包。', '我抓到它了！米娅说。', '他们笑了。', '我们分着吃吧。']
const sample = { title: 'The Rolling Banana', pages, pagesZh, words: [] }
const settings = structuredClone(defaults)
settings.levels[2] = {
  minWords: 20,
  maxWords: 55,
  minSentences: 8,
  maxSentences: 11,
  guidance: '用简短动作和自然对白推进一个小故事。',
}
const materials = {
  pagesZh,
  speakers: ['Ben', '', 'Mia', '', '', 'Mia', '', 'Ben'],
  words: readingWords(pages).map((word) => ({
    word,
    meaningZh: '测试释义',
    phonetic: '',
    hintZh: null,
  })),
}
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function response(data: unknown) {
  return Response.json({ choices: [{ message: { content: JSON.stringify(data) } }] })
}
function doubaoResponse(data: unknown) {
  return Response.json({
    output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(data) }] }],
  })
}
function providerWith(results: unknown[]) {
  const calls = vi.fn()
  for (const result of results) calls.mockResolvedValueOnce(response(result))
  vi.stubGlobal('fetch', calls)
  return calls
}
function completeResults(story = sample, reviewResult: unknown = { issues: [], revision: null }, materialResult: unknown = materials) {
  return [outline, story, reviewResult, materialResult]
}

test('chooses uncovered unit words and tracks previously used review words across later stories', () => {
  const { review: firstReview } = plan(book, 3)
  expect(firstReview.map((row) => row.word)).toEqual(['yellow', 'green', 'red', 'hello'])
  const prior = {
    id: 'prior_story',
    bookId: book.id,
    position: 3,
    title: 'A Yellow Bag',
    pages: ['A yellow bag is here.'],
    words: [],
    published: false,
    wordRefs: [{ position: 2, word: 'yellow', role: 'review' as const }],
  }
  expect(plan(book, 3, [prior]).review.some((row) => row.position === 2 && row.word === 'yellow')).toBe(false)
  const catalog = checkCatalog({ ...seed, stories: [prior] })
  expect(catalog.stories[0].wordRefs).toEqual(prior.wordRefs)
  const invalid = { ...prior, wordRefs: [{ position: 2, word: 'not-a-unit-word', role: 'target' as const }] }
  expect(() => checkCatalog({ ...seed, stories: [invalid] })).toThrow(/故事关联的单词/)
})

test('validates selected words, references, extensions, translations, and dictionary completeness', () => {
  const entries = [
    ...readingWords(pages).map((word) => ({ word, meaningZh: '测试释义' })),
  ]
  const result = validateDraft(
    { ...sample, words: entries },
    book,
    target,
    review,
    selected,
  )
  expect(result.published).toBe(false)
  expect(result.translations).toEqual(pages.map((text, i) => ({ text, zh: pagesZh[i] })))
  expect(result.wordRefs).toEqual([{ position: target.position, word: 'banana', role: 'target' }])
  expect(missingWords(result.pages, result.words)).toEqual([])
  expect(() => validateDraft(
    { ...sample, pages: ['Mia smiles.'] },
    book,
    target,
    review,
    selected,
  )).toThrow(/大纲选定的单词/)
  const optionalPattern = stagePrompts(book.gradeLevel, settings)
  expect(optionalPattern.prompt).toContain('句式只作参考，可以全部不用')
})

test('runs four bounded generation stages and only gives the writing stage selected vocabulary', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0)
  const provider = providerWith(completeResults())
  const { draft, outline: savedOutline, signals } = await generate(
    book, 3, '教室里一根香蕉滚走了', { LLM_API_KEY: 'test' }, settings, [], 'minimax',
  )
  expect(draft).toMatchObject({
    title: sample.title,
    published: false,
    bookId: book.id,
    position: 3,
    generation: { status: 'passed', outline },
  })
  expect(draft.wordRefs).toEqual([{ position: 3, word: 'banana', role: 'target' }])
  expect(draft.translations?.map((row) => row.zh)).toEqual(pagesZh)
  expect(provider).toHaveBeenCalledTimes(4)
  expect(savedOutline).toMatchObject(outline)
  expect(signals).toMatchObject({ lines: 8, quotedLines: 4 })
  const calls = provider.mock.calls.map((call) => JSON.parse(call[1].body).messages)
  const writeInput = JSON.parse(calls[1][1].content)
  expect(Object.keys(writeInput)).toEqual(['grade', 'theme', 'outline', 'selectedWords', 'allowedNewWords'])
  expect(writeInput.selectedWords.targetWords).toEqual([{ word: 'banana', meaningZh: expect.any(String) }])
  expect(writeInput).not.toHaveProperty('review')
  expect(writeInput).not.toHaveProperty('target')
  expect(JSON.parse(calls[2][1].content).signals).toHaveProperty('longestNarrationRun')
  expect(JSON.parse(calls[3][1].content)).toHaveProperty('pages')
  expect(draft.generation?.speakers).toEqual(materials.speakers)
})

test('accepts a full revision only when it fixes diagnostics and retains all selected words', async () => {
  const longNarration = [
    '“Mia, the banana rolls!” Ben called.',
    'Mia ran to the desk.',
    'She looked under the desk.',
    'The banana rolled behind a bag.',
    'Ben moved the bag.',
    'Mia tried to catch the fruit.',
    'It rolled away again.',
    'Ben put his book down.',
    'Mia ran after it.',
    'The banana stopped by the door.',
    'Ben picked it up.',
    'They smiled at each other.',
  ]
  const revised = [...pages, 'Mia and Ben shared the banana.']
  const revisedMaterials = {
    pagesZh: [...pagesZh, '米娅和本分着吃了香蕉。'],
    speakers: [...materials.speakers, ''],
    words: readingWords(revised).map((word) => ({ word, meaningZh: '测试释义', phonetic: '', hintZh: null })),
  }
  const report = {
    issues: [{ line: 4, message: '连续旁白过长，人物互动在中途消失。' }],
    revision: { title: 'The Rolling Banana', pages: revised },
  }
  const provider = providerWith([
    outline,
    { title: sample.title, pages: longNarration },
    report,
    revisedMaterials,
  ])
  const { draft } = await generate(book, 3, '', { LLM_API_KEY: 'test' }, settings)
  expect(provider).toHaveBeenCalledTimes(4)
  expect(draft.generation?.status).toBe('edited')
  expect(draft.pages).toEqual(revised)
  expect(draft.generation?.original?.pages).toEqual(longNarration)
  expect(draft.generation?.issues).toEqual(report.issues)
})

test('rejects a one-line editorial rewrite and keeps the complete source story', async () => {
  const tooShort = { title: 'A Short Story', pages: ['Seven o’clock again.'] }
  const provider = providerWith([
    outline,
    { ...sample, pagesZh: undefined },
    { issues: [{ line: 1, message: '需要重写。' }], revision: tooShort },
    materials,
  ])
  const { draft } = await generate(book, 3, '', { LLM_API_KEY: 'test' }, settings)
  expect(provider).toHaveBeenCalledTimes(4)
  expect(draft.pages).toEqual(sample.pages)
  expect(draft.generation?.status).toBe('retained')
  expect(draft.generation?.original?.pages).toEqual(sample.pages)
  expect(draft.generation?.warnings).toContain('审核改稿未通过篇幅、选词或质量回退检查，已保留原稿')
})

test('review failure preserves the draft and does not trigger retries or a fifth request', async () => {
  const provider = vi.fn()
    .mockResolvedValueOnce(response(outline))
    .mockResolvedValueOnce(response(sample))
    .mockRejectedValueOnce(new Error('review timeout'))
    .mockResolvedValueOnce(response(materials))
  vi.stubGlobal('fetch', provider)
  const { draft } = await generate(book, 3, '', { LLM_API_KEY: 'test' }, settings)
  expect(provider).toHaveBeenCalledTimes(4)
  expect(draft.pages).toEqual(sample.pages)
  expect(draft.generation?.status).toBe('unavailable')
  expect(draft.generation?.warnings).toContain('故事审核暂不可用，请人工检查')
})

test('missing learning materials do not cause an extra model request', async () => {
  const provider = providerWith([outline, sample, { issues: [], revision: null }, { pagesZh: [], speakers: [], words: [] }])
  const { draft } = await generate(book, 3, '', { LLM_API_KEY: 'test' }, settings)
  expect(provider).toHaveBeenCalledTimes(4)
  expect(draft.translations).toBeUndefined()
  expect(draft.generation?.warnings).toContain('未能生成完整逐句翻译')
  expect(missingWords(draft.pages, draft.words).length).toBeGreaterThan(0)
})

test('flags narration-only and long narration but does not flag two separated natural questions', () => {
  const narration = [
    'Lily wants to get up on time.',
    'Last evening, she finished her homework.',
    'This morning, the alarm rang at seven o’clock.',
    'She looked under the bed.',
    'She found a small clock.',
    'Her dad made breakfast.',
    'Lily ran to the kitchen.',
    'They ate pancakes together.',
  ]
  const checks = storyQualityIssues(narration)
  expect(checks).toContain('没有引号对白')
  expect(checks).toContain('连续旁白过长')
  expect(storyQualityIssues([
    '“Where is my shoe?”',
    'Sam looked under the bed.',
    'He found a sock.',
    '“Max, what is in your mouth?”',
    'The dog dropped a red shoe.',
    'Sam put it on.',
    '“Find the other one!”',
    'Max ran away.',
  ])).not.toContain('连续问答过多')
  expect(storyQualityIssues([
    '“What is it?”',
    '“A ball.”',
    '“Where did it go?”',
    '“Under the bed.”',
    '“Who will get it?”',
    '“I will.”',
    'They all laughed.',
    'The game began.',
  ])).toContain('连续问答过多')
})

test('flags the routine montage and narration-heavy kite sample without judging their plot', () => {
  const routine = [
    'Lily wants to finish her daily routine smoothly to feel happy.',
    'Last evening, she tried to do her homework at 7 p.m. but forgot to check it, so she had to do it again.',
    'Before bed, she tried to wash her face but skipped it at first, so she had to wash it again.',
    "This morning, she tried to set her alarm for 7 o'clock a.m. but set it for 8 o'clock by mistake.",
    'She had to reset the alarm quickly.',
    'The next day, Lily followed her daily routine carefully step by step.',
    'She checked her homework twice before finishing it.',
    'She washed her face right before bed without skipping.',
    "She set her alarm for 7 o'clock a.m. correctly.",
    'When the alarm rang, she got up happily and started her day.',
    'Lily felt proud of her smooth daily routine.',
  ]
  const kite = [
    'Mina wanted to raise her new kite outside.',
    'On Saturday, she carried the kite beside the door.',
    'When she opened her IT tablet, the weather app showed strong wind.',
    '“Today is perfect!” she said, and slipped on a bright coat.',
    'At the field, however, the wind was weak.',
    'Her first try ended with the kite lying in the grass.',
    'Mina began to worry.',
    'At Grandma’s gate, an old wheel was spinning fast.',
    '“Strong wind is coming after the rain,” Grandma said.',
    'Mina had time to get a round spool from the shelf.',
    'Grandma handed the spool to Mina, who closed her hand around it.',
    'They ran back, and a grey cloud opened above them.',
    'Rain fell, and then the sun appeared.',
    'With the spool in her hand, Mina ran into the wet field.',
    'A sudden gust lifted the kite like a colourful bird.',
    'The string pulled tight, so Mina held on with both hands.',
    'Her second try worked, and the kite danced high in the colourful sky.',
    'Grandma waved, and Mina’s worry disappeared.',
    '“When spring comes, we plan to visit the hill with a basket,” Mina said.',
  ]
  expect(storyQualityIssues(routine)).toEqual(expect.arrayContaining(['没有引号对白', '连续旁白过长', '时间多次跳转']))
  expect(storyQualityIssues(kite)).toEqual(expect.arrayContaining(['对白偏少', '连续旁白过长']))
})

test('requires the outline to plan a consequential exchange between two characters', () => {
  expect(outlineSchema.safeParse({
    ...outline,
    keyDialogue: [outline.keyDialogue[0]],
  }).success).toBe(false)
  expect(stagePrompts(book.gradeLevel, settings).outlinePrompt).toContain('至少由两名角色分别开口')
  expect(stagePrompts(book.gradeLevel, settings).prompt).toContain('双向交流')
})

test('counts abbreviations and quotes without turning clock times into extra sentences', () => {
  expect(measure('Lily set the alarm for 7 o’clock a.m. It rang.')).toEqual({ words: 10, sentences: 2 })
  const quality = analyzeStory([
    'Lily set the alarm for 7 o’clock a.m.',
    'It rang.',
    'She got up.',
    'Her dad smiled.',
  ], book, 3, settings, outline)
  expect(quality.sentences).toBe(4)
})

test('uses generated page speakers to suggest ensemble voice assignments', () => {
  const prepared = prepareDialogue(['“Run with me!”', 'The banana rolled away.'], [], ['Mia', ''])
  expect(prepared.passages[0][0]).toMatchObject({ dialogue: true })
  expect(prepared.speakers.find((speaker) => speaker.id === prepared.assignments[0][0])?.name).toBe('Mia')
  expect(prepared.assignments[1]).toEqual(['narrator'])
})

test('keeps each settings stage independently editable', async () => {
  const settingsCopy = structuredClone(settings)
  settingsCopy.prompt = '英文创作自定义内容'
  settingsCopy.reviewPrompt = '审核自定义内容'
  const prompts = stagePrompts('四年级', settingsCopy)
  expect(prompts.prompt).toContain('英文创作自定义内容')
  expect(prompts.reviewPrompt).toContain('审核自定义内容')
})

test('excludes administrator-only generation notes from the public story projection', async () => {
  const { publishedItems } = await import('../src/catalog')
  const story = { ...seed.stories[0], generation: { outline, status: 'passed' as const, issues: [], warnings: [] } }
  expect(publishedItems([{ ...story, published: false }, { ...story, published: true }])).toHaveLength(1)
  expect(publishedItems([{ ...story, published: true }])[0]).not.toHaveProperty('generation')
})

test('marks edited generated stories as stale and removes vocabulary links no longer present', () => {
  const story = {
    ...seed.stories[0],
    wordRefs: [{ position: 1, word: 'hello', role: 'target' as const }],
    generation: { outline, status: 'passed' as const, issues: [], warnings: [], speakers: ['Mia'] },
  }
  const previous = { ...seed, stories: [story] }
  const updated = structuredClone(previous)
  updated.stories[0].pages = ['Mia smiles.']
  refreshStoryReferences(previous, updated)
  expect(updated.stories[0].generation?.status).toBe('stale')
  expect(updated.stories[0].generation?.speakers).toBeUndefined()
  expect(updated.stories[0].wordRefs).toEqual([])
})

test('Doubao generation uses its Ark response format for every stage', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0)
  const provider = vi.fn()
    .mockResolvedValueOnce(doubaoResponse(outline))
    .mockResolvedValueOnce(doubaoResponse(sample))
    .mockResolvedValueOnce(doubaoResponse({ issues: [], revision: null }))
    .mockResolvedValueOnce(doubaoResponse(materials))
  vi.stubGlobal('fetch', provider)
  await generate(book, 3, '水果', { ARK_API_KEY: 'ark-test-key', DOU_BAO_MODEL: 'doubao-test' }, settings, [], 'doubao')
  expect(provider).toHaveBeenCalledTimes(4)
  for (const [, init] of provider.mock.calls) {
    expect(JSON.parse(init.body)).toMatchObject({
      model: 'doubao-test',
      instructions: expect.any(String),
      input: expect.any(String),
      text: { format: { type: 'json_object' } },
      store: false,
    })
  }
})
