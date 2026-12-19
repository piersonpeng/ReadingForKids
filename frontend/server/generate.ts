import { z } from 'zod'
import { defaults, limitsFor, settingsSchema, stagePrompts, type StorySettings } from '../src/storySettings.ts'
import {
  coversTarget,
  passageTranslations,
  storySchema,
  translationText,
  type Book,
  type Item,
  type Unit,
} from '../src/catalog.ts'
import { glossary, readingWords, missingWords } from '../src/content/dictionary.ts'
import { normaliseWord } from '../src/content/words.ts'
import type { WordEntry } from '../src/types'
import { analyzeStory } from '../src/storyQuality.ts'
import {
  editorialIssues,
  englishSchema,
  generationSchema,
  hasWord,
  outlineSchema,
  type Generation,
  type Outline,
} from '../src/storyWorkflow.ts'
import { randomUUID } from 'node:crypto'

export type StoryModelProvider = 'minimax' | 'doubao'

export function storyModelProviders(env: Record<string, string>) {
  return {
    minimax: {
      configured: !!(env.LLM_API_KEY || env.minimax || env.MINIMAX_API_KEY),
      model: env.LLM_MODEL || 'MiniMax-M2.5',
    },
    doubao: {
      configured: !!(env.DOUBAO_LLM_API_KEY || env.ARK_API_KEY),
      model: env.DOUBAO_LLM_MODEL || env.DOU_BAO_MODEL || 'doubao-seed-2-2-turbo-261215',
    },
  }
}

export function plan(book: Book, position: number, existingStories: Item[] = []) {
  const target = book.units.find((unit) => unit.position === position)
  if (!target) throw new Error('请选择已有单元')
  const sameBook = existingStories.filter((story) => story.bookId === book.id)
  const stories = sameBook.filter((story) => story.position === position)
  const targetCoverage = target.words
    .map((row, index) => ({
      word: row.word,
      meaningZh: row.meaningZh,
      uses: stories.filter((story) => coversTarget(story, row.word)).length,
      index,
    }))
    .sort((a, b) => a.uses - b.uses || a.index - b.index)
  const priorUnits = book.units.filter((unit) => unit.position < position)
  const priorStories = sameBook.filter((story) => story.position <= position)
  const reviewCandidates = priorUnits
    .flatMap((unit) => unit.words.map((row, index) => {
      const uses = priorStories.reduce((count, story) => {
        if (story.wordRefs) {
          return count + (story.wordRefs.some((ref) =>
            ref.position === unit.position &&
            ref.word.toLowerCase() === row.word.toLowerCase() &&
            hasWord(story.pages, row.word),
          ) ? 1 : 0)
        }
        return count + (story.position === unit.position && hasWord(story.pages, row.word) ? 1 : 0)
      }, 0)
      return { position: unit.position, word: row.word, meaningZh: row.meaningZh, uses, index }
    }))
    .sort((a, b) => a.uses - b.uses || b.position - a.position || a.index - b.index)
  const review = reviewCandidates.slice(0, 4).map(({ index: _index, ...row }) => row)
  return { target, review, targetCoverage: targetCoverage.map(({ index: _index, ...row }) => row) }
}

export { storyQualityIssues } from '../src/storyQuality.ts'

function tokens(text: string) {
  return text.toLowerCase().replaceAll('’', "'").match(/[a-z]+(?:'[a-z]+)*|\d+/g) ?? []
}

function deduplicate(words: WordEntry[]) {
  const rows = new Map<string, WordEntry>()
  for (const entry of words) {
    const word = normaliseWord(entry.word)
    if (!word || /\s/.test(entry.word)) {
      if (entry.kind === 'extension') throw new Error('扩展词请使用单个英文单词')
      continue
    }
    const prior = rows.get(word)
    const preferNew = !prior || (entry.kind === 'extension' && (prior.kind !== 'extension' || !prior.hintZh))
    const chosen = preferNew ? entry : prior
    rows.set(word, {
      ...chosen,
      word,
      phonetic: chosen.phonetic || entry.phonetic || prior?.phonetic || '',
    })
  }
  return [...rows.values()]
}

export function validateDraft(
  raw: unknown,
  book: Book,
  target: Unit,
  review: ReturnType<typeof plan>['review'],
  selected: { targetWords?: string[]; reviewWords?: { position: number; word: string }[]; newWords?: string[] } = {},
) {
  const source = z.record(z.string(), z.unknown()).parse(raw)
  const rows = Array.isArray(source.words)
    ? source.words.filter((row) =>
        row?.kind === 'extension' || (typeof row?.meaningZh === 'string' && row.meaningZh.trim()),
      )
    : source.words
  const parsed = storySchema.safeParse({
    title: source.title,
    pages: source.pages,
    wordRefs: [
      ...(selected.targetWords ?? [target.words[0]?.word].filter((word): word is string => Boolean(word)))
        .map((word) => ({ position: target.position, word, role: 'target' as const })),
      ...(selected.reviewWords ?? []).map((ref) => ({ ...ref, role: 'review' as const })),
    ],
    words: rows,
    id: randomUUID(),
    bookId: book.id,
    position: target.position,
    published: false,
  })
  if (!parsed.success) throw new Error('模型返回的故事格式不完整')
  const story = parsed.data
  const translations = z.array(translationText.regex(/\p{Script=Han}/u)).max(100).safeParse(source.pagesZh)
  if (translations.success && translations.data.length === story.pages.length) {
    story.translations = passageTranslations(story.pages, translations.data)
  }
  const text = story.pages.join(' ')
  const seen = new Set(readingWords(story.pages))
  story.words = deduplicate(story.words)
  if (!seen.size || /\b(kill|gun|death|blood|weapon|sex|dead|murder|knife|hate|fight)\b/i.test(story.title + ' ' + text)) {
    throw new Error('故事未通过儿童内容检查')
  }
  const selectedTargetWords = selected.targetWords ?? [target.words[0]?.word].filter((word): word is string => Boolean(word))
  const selectedReviewWords = selected.reviewWords ?? []
  if (!selectedTargetWords.length || selectedTargetWords.some((word) => !target.words.some((row) => row.word === word))) {
    throw new Error('故事大纲必须选择本单元的至少一个目标词')
  }
  if (selectedReviewWords.some((ref) => !review.some((row) => row.position === ref.position && row.word === ref.word))) {
    throw new Error('故事大纲选择了候选范围之外的复习词')
  }
  for (const word of [...selectedTargetWords, ...selectedReviewWords.map((ref) => ref.word)]) {
    if (!hasWord(story.pages, word)) throw new Error('故事缺少大纲选定的单词：' + word + '，请重新生成')
  }
  const known = new Set(book.units
    .filter((unit) => unit.position <= target.position)
    .flatMap((unit) => unit.words.map((row) => normaliseWord(row.word))))
  const extensions = story.words.filter((word) => word.kind === 'extension')
  if (
    extensions.length > limitsFor(book.gradeLevel).extensions ||
    extensions.some((entry) => selected.newWords && !selected.newWords.some((planned) => normaliseWord(planned) === normaliseWord(entry.word))) ||
    extensions.some((entry) => !entry.hintZh || known.has(entry.word.toLowerCase()) || !seen.has(entry.word.toLowerCase()))
  ) throw new Error('扩展词必须来自故事大纲、在正文中出现且附带中文联想提示')
  const dictionary = glossary(book, target.position, story.words)
  story.words = [...seen].flatMap((word) => dictionary.get(word) ?? [])
  return story
}

const reviewResultSchema = z.object({
  issues: editorialIssues,
  revision: englishSchema.nullable().optional(),
})
const materialsSchema = z.object({
  pagesZh: z.array(z.string().trim().min(1).max(800)).max(100),
  speakers: z.array(z.string().trim().max(40)).max(100),
  words: z.array(z.object({
    word: z.string().trim().min(1).max(80),
    meaningZh: z.string().trim().min(1).max(240),
    phonetic: z.string().max(80).default(''),
    hintZh: z.string().trim().max(240).nullable().optional(),
  })).max(1500),
})

function normaliseOutline(raw: unknown, book: Book, target: Unit, review: ReturnType<typeof plan>['review']) {
  const outline = outlineSchema.parse(raw)
  const grade = limitsFor(book.gradeLevel)
  const targetByWord = new Map(target.words.map((row) => [row.word.toLowerCase(), row.word]))
  const reviewByKey = new Map(review.map((row) => [row.position + ':' + row.word.toLowerCase(), row]))
  const targetWords = outline.targetWords.map((word) => targetByWord.get(word.toLowerCase()))
  const reviewWords = outline.reviewWords.map((ref) => reviewByKey.get(ref.position + ':' + ref.word.toLowerCase()))
  const keySet = new Set([
    ...outline.targetWords.map((word) => word.toLowerCase()),
    ...outline.reviewWords.map((word) => word.position + ':' + word.word.toLowerCase()),
  ])
  const characterNames = outline.characters.map((character) => character.name.toLowerCase())
  const newWordKeys = outline.newWords.map((word) => word.toLowerCase())
  if (
    targetWords.some((word) => !word) ||
    reviewWords.some((ref) => !ref) ||
    !targetWords.length ||
    targetWords.length > grade.targets ||
    outline.newWords.length > grade.extensions ||
    outline.characters.length > grade.characters ||
    new Set(targetWords.map((word) => word!.toLowerCase())).size !== targetWords.length ||
    new Set(characterNames).size !== characterNames.length ||
    outline.keyDialogue.some((line) => !characterNames.includes(line.speaker.toLowerCase())) ||
    new Set(newWordKeys).size !== newWordKeys.length ||
    keySet.size !== outline.targetWords.length + outline.reviewWords.length ||
    outline.newWords.some((word) =>
      book.units.some((unit) => unit.words.some((row) => row.word.toLowerCase() === word.toLowerCase())),
    )
  ) throw new Error('故事大纲选择了候选范围之外或重复的单词')
  return {
    ...outline,
    targetWords: targetWords as string[],
    reviewWords: reviewWords.map((ref) => ({ position: ref!.position, word: ref!.word })),
  }
}

function safeEditedStory(
  original: z.infer<typeof englishSchema>,
  candidate: unknown,
  outline: Outline,
  book: Book,
  position: number,
  settings: StorySettings,
) {
  const edited = englishSchema.parse(candidate)
  const originalMetrics = analyzeStory(original.pages, book, position, settings, outline)
  const nextMetrics = analyzeStory(edited.pages, book, position, settings, outline)
  const targetComplete = outline.targetWords.every((word) => hasWord(edited.pages, word))
  const reviewComplete = outline.reviewWords.every((ref) => hasWord(edited.pages, ref.word))
  const newWordsPresent = outline.newWords.every((word) =>
    edited.pages.some((page) => tokens(page).some((token) => normaliseWord(token) === normaliseWord(word))),
  )
  const level = settings.levels[limitsFor(book.gradeLevel).rank]
  const expectedWords = Math.min(Math.max(originalMetrics.words, level.minWords), level.maxWords)
  const expectedLines = Math.min(Math.max(originalMetrics.lines, level.minSentences), level.maxSentences)
  const fitsLength = nextMetrics.words >= level.minWords &&
    nextMetrics.words <= level.maxWords &&
    nextMetrics.lines >= level.minSentences &&
    nextMetrics.lines <= level.maxSentences
  const notCollapsed = nextMetrics.words >= Math.ceil(expectedWords * 0.7) &&
    nextMetrics.lines >= Math.max(3, Math.ceil(expectedLines * 0.7))
  const noWorse = nextMetrics.issues.length <= originalMetrics.issues.length &&
    nextMetrics.quotedLines >= originalMetrics.quotedLines &&
    nextMetrics.longestRun <= originalMetrics.longestRun
  if (!targetComplete || !reviewComplete || !newWordsPresent || !fitsLength || !notCollapsed || !noWorse) return undefined
  return edited
}
export async function generate(
  book: Book,
  position: number,
  theme: string,
  env: Record<string, string>,
  settingsInput: StorySettings = defaults,
  existingStories: Item[] = [],
  provider: StoryModelProvider = 'minimax',
) {
  const settings = settingsSchema.parse(settingsInput)
  const { target, review, targetCoverage } = plan(book, position, existingStories)
  const config = storyModelProviders(env)[provider]
  const key = provider === 'doubao'
    ? env.DOUBAO_LLM_API_KEY || env.ARK_API_KEY
    : env.LLM_API_KEY || env.minimax || env.MINIMAX_API_KEY
  if (!key) throw new Error(provider === 'doubao'
    ? '请在根目录 .env 配置 DOUBAO_LLM_API_KEY 或 ARK_API_KEY 并重启服务'
    : '请在根目录 .env 配置 LLM_API_KEY 或 minimax 并重启服务')
  const url = provider === 'doubao'
    ? env.DOUBAO_LLM_URL || env.DOU_BAO_URL || 'https://ark.cn-beijing.volces.com/api/v3/responses'
    : env.LLM_URL || 'https://api.minimaxi.com/v1/chat/completions'

  async function ask(system: string, input: unknown, timeout: number) {
    const body = provider === 'doubao'
      ? {
          model: config.model,
          instructions: system,
          input: JSON.stringify(input),
          thinking: { type: 'disabled' },
          text: { format: { type: 'json_object' } },
          store: false,
        }
      : {
          model: config.model,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: JSON.stringify(input) },
          ],
        }
    const response = await fetch(url, {
      method: 'POST',
      signal: AbortSignal.timeout(timeout),
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!response.ok) throw new Error('模型服务请求失败，状态码 ' + response.status)
    const result = await response.json()
    const content = provider === 'doubao'
      ? typeof result.output_text === 'string'
        ? result.output_text
        : Array.isArray(result.output)
          ? result.output
              .flatMap((item: { content?: unknown[] }) => Array.isArray(item.content) ? item.content : [])
              .find((item: { type?: string }) => item.type === 'output_text')?.text
          : undefined
      : result.choices?.[0]?.message?.content
    if (typeof content !== 'string') throw new Error('模型未返回正文，请检查模型配置和额度')
    const clean = content.replace(/<think>[\s\S]*?<\/think>/gi, '').trim().replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi, '')
    return JSON.parse(clean)
  }

  const recentStories = existingStories
    .filter((story) => story.bookId === book.id && story.position === position)
    .slice(0, 5)
    .map((story) => ({
      title: story.title,
      idea: story.generation?.outline.storyIdea ?? '',
      setting: story.generation?.outline.setting ?? '',
      beats: story.generation?.outline.beats ?? [],
      targetWords: story.wordRefs?.filter((ref) => ref.role === 'target').map((ref) => ref.word) ?? [],
    }))
  const prompts = stagePrompts(book.gradeLevel, settings)

  // Stage one plans the event and its people before it selects vocabulary.
  const outlineRaw = await ask(prompts.outlinePrompt, {
    grade: book.gradeLevel,
    theme,
    target: { position: target.position, title: target.title, words: targetCoverage },
    review,
    recentStories,
  }, 60000)
  const outline = normaliseOutline(outlineRaw, book, target, review)
  const selectedRows = {
    targetWords: outline.targetWords.map((word) => target.words.find((row) => row.word === word)!),
    reviewWords: outline.reviewWords.map((ref) => ({
      ...ref,
      meaningZh: review.find((row) => row.position === ref.position && row.word === ref.word)!.meaningZh,
    })),
  }

  // Stage two only sees selected words. Patterns and the full unit word bank do not leak into the draft prompt.
  const englishRaw = await ask(prompts.prompt, {
    grade: book.gradeLevel,
    theme,
    outline,
    selectedWords: selectedRows,
    allowedNewWords: outline.newWords,
  }, 120000)
  const original = englishSchema.parse(englishRaw)
  let finalEnglish = original
  let status: Generation['status'] = 'passed'
  let reviewIssues: Generation['issues'] = []
  let reviewWasAvailable = false
  const warnings: string[] = []
  const originalMetrics = analyzeStory(original.pages, book, position, settings, outline)
  warnings.push(...originalMetrics.issues)
  if (originalMetrics.unknown.length) warnings.push('疑似超出年级常用词：' + originalMetrics.unknown.join('、'))

  // Stage three is bounded. An unavailable editor must never discard a valid draft.
  try {
    const editorialRaw = await ask(prompts.reviewPrompt, {
      grade: book.gradeLevel,
      theme,
      outline,
      story: original,
      selectedWords: selectedRows,
      signals: {
        words: originalMetrics.words,
        lines: originalMetrics.lines,
        quotedLines: originalMetrics.quotedLines,
        longestNarrationRun: originalMetrics.longestRun,
        longLines: originalMetrics.longLines,
        suspectedDifficultWords: originalMetrics.unknown,
        checks: originalMetrics.issues,
      },
    }, 90000)
    const editorial = reviewResultSchema.safeParse(editorialRaw)
    if (!editorial.success) {
      status = 'unavailable'
      warnings.push('故事审核结果格式不正确，请人工检查')
    } else {
      reviewWasAvailable = true
      reviewIssues = editorial.data.issues
      if (editorial.data.revision) {
        try {
          const accepted = safeEditedStory(original, editorial.data.revision, outline, book, position, settings)
          if (accepted) {
            finalEnglish = accepted
            status = 'edited'
          } else {
            status = 'retained'
            warnings.push('审核改稿未通过篇幅、选词或质量回退检查，已保留原稿')
          }
        } catch {
          status = 'retained'
          warnings.push('审核改稿格式无效，已保留原稿')
        }
      } else if (reviewIssues.length) {
        status = 'retained'
      }
    }
  } catch {
    status = 'unavailable'
    warnings.push('故事审核暂不可用，请人工检查')
  }

  const finalMetrics = analyzeStory(finalEnglish.pages, book, position, settings, outline)
  const signals = {
    words: finalMetrics.words,
    sentences: finalMetrics.sentences,
    lines: finalMetrics.lines,
    quotedLines: finalMetrics.quotedLines,
    dialoguePercent: Math.round(finalMetrics.quotedLines / Math.max(1, finalMetrics.lines) * 100),
    longestNarrationRun: finalMetrics.longestRun,
    longLines: finalMetrics.longLines,
    suspectedDifficultWords: finalMetrics.unknown,
    checks: finalMetrics.issues,
  }
  if (status === 'edited') {
    warnings.splice(0, warnings.length, ...finalMetrics.issues)
    if (finalMetrics.unknown.length) warnings.push('疑似超出年级常用词：' + finalMetrics.unknown.join('、'))
  }
  if (reviewWasAvailable && status === 'passed' && finalMetrics.issues.length) status = 'retained'
  if (status === 'passed' && reviewIssues.length) status = 'retained'

  const names = new Set(outline.characters.map((character) => character.name.toLowerCase()))
  const speakerFallback = finalEnglish.pages.map((page) => {
    if (!/["“][^"”]+["”]/.test(page)) return ''
    const cue = page.match(/\b([A-Z][a-z]+)\s+(?:said|asked|replied|answered|called|shouted|whispered|laughed)\b/)?.[1] ??
      page.match(/\b(?:said|asked|replied|answered|called|shouted|whispered|laughed)\s+([A-Z][a-z]+)\b/)?.[1]
    return cue && names.has(cue.toLowerCase()) ? cue : ''
  })
  let materials: z.infer<typeof materialsSchema> = { pagesZh: [], speakers: speakerFallback, words: [] }
  let materialsAvailable = false

  // Stage four cannot alter the final English. Invalid or partial materials are left for the editor.
  try {
    const raw = materialsSchema.safeParse(await ask(prompts.materialsPrompt, {
      grade: book.gradeLevel,
      outline,
      title: finalEnglish.title,
      pages: finalEnglish.pages,
      selectedWords: selectedRows,
      newWords: outline.newWords,
    }, 60000))
    if (raw.success &&
      raw.data.pagesZh.length === finalEnglish.pages.length &&
      raw.data.speakers.length === finalEnglish.pages.length) {
      materials = {
        ...raw.data,
        speakers: raw.data.speakers.map((name) =>
          outline.characters.find((candidate) => candidate.name.toLowerCase() === name.toLowerCase())?.name ?? '',
        ),
      }
      materialsAvailable = true
    } else {
      warnings.push('翻译、词典或对白角色资料不完整，请人工补充')
    }
  } catch {
    warnings.push('学习资料暂不可用，请人工补充翻译和词典')
  }

  const known = new Set(book.units
    .filter((unit) => unit.position <= target.position)
    .flatMap((unit) => unit.words.map((row) => normaliseWord(row.word))))
  const characterKeys = new Set(outline.characters.map((character) => normaliseWord(character.name)))
  const allowedNew = new Set(outline.newWords.map(normaliseWord))
  const dictionaryRows: WordEntry[] = materials.words.map((row) => {
    const word = normaliseWord(row.word)
    const extension = allowedNew.has(word) && !known.has(word)
    const name = characterKeys.has(word)
    return {
      word,
      meaningZh: row.meaningZh,
      phonetic: row.phonetic,
      kind: extension ? 'extension' : name ? 'name' : known.has(word) ? 'studied' : 'glue',
      hintZh: extension ? row.hintZh?.trim() || null : null,
    }
  })
  const draft = validateDraft({
    title: finalEnglish.title,
    pages: finalEnglish.pages,
    pagesZh: materialsAvailable ? materials.pagesZh : undefined,
    words: dictionaryRows.filter((row) => row.kind !== 'extension' || row.hintZh),
  }, book, target, review, outline)

  if (outline.newWords.some((word) => {
    const row = materials.words.find((entry) => normaliseWord(entry.word) === normaliseWord(word))
    return !row?.hintZh?.trim()
  })) warnings.push('扩展词的联想提示缺失，请人工补充')

  draft.generation = generationSchema.parse({
    outline,
    status,
    issues: reviewIssues,
    warnings,
    ...(status !== 'passed' || finalEnglish.title !== original.title || finalEnglish.pages.join('\n') !== original.pages.join('\n') ? { original } : {}),
    speakers: materials.speakers,
  })
  const missing = missingWords(draft.pages, draft.words)
  if (missing.length) draft.generation.warnings.push(('词典释义待补充：' + missing.join('、')).slice(0, 400))
  if (outline.newWords.some((word) => !hasWord(draft.pages, word))) {
    draft.generation.warnings.push('大纲选定的扩展词未在正文中出现')
  }
  if (!materialsAvailable) draft.generation.warnings.push('未能生成完整逐句翻译')
  draft.generation.warnings = draft.generation.warnings.slice(0, 20).map((warning) => warning.slice(0, 400))
  draft.generation = generationSchema.parse(draft.generation)
  return { draft, review, outline, signals }
}
