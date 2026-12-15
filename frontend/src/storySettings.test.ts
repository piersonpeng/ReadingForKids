import { expect, test } from 'vitest'
import {
  defaults,
  grades,
  gradeIndex,
  levelFor,
  measure,
  settingsSchema,
  storyPrompt,
} from './storySettings'
import { seed } from './catalog'

test('all six grades have increasing length targets and distinct instructions', () => {
  expect(settingsSchema.safeParse(defaults).success).toBe(true)
  const unit = seed.books[0].units[0]
  for (const [i, grade] of grades.entries()) {
    const row = levelFor(grade)
    expect(row).toBe(defaults.levels[i])
    expect(row.minWords).toBeGreaterThan(defaults.levels[i - 1]?.minWords ?? 0)
    expect(row.maxSentences).toBeGreaterThan(defaults.levels[i - 1]?.maxSentences ?? 0)
    const prompt = storyPrompt(unit, grade)
    expect(prompt).toContain(row.guidance)
    expect(prompt).toContain(row.minWords + ' 至 ' + row.maxWords + ' 个英文单词')
    expect(prompt).toContain(row.minSentences + ' 至 ' + row.maxSentences + ' 句')
  }
})
test('common grade names resolve and unrecognised grades use the third grade defaults', () => {
  for (const name of ['四年级', '小学四年级', 'Grade 4', 'G4', '４年级', '4'])
    expect(gradeIndex(name)).toBe(3)
  expect(gradeIndex('14')).toBe(-1)
  expect(levelFor('初级')).toBe(defaults.levels[2])
})
test('word counts include repetitions, with apostrophes and hyphens inside words', () => {
  expect(measure('It’s red. It’s red!\nA well-known song.')).toEqual({ words: 7, sentences: 3 })
  expect(measure('')).toEqual({ words: 0, sentences: 0 })
})
test('invalid ranges and blank prompts are rejected', () => {
  const settings = structuredClone(defaults)
  settings.levels[2].minWords = 81
  expect(settingsSchema.safeParse(settings).success).toBe(false)
  expect(settingsSchema.safeParse({ ...defaults, prompt: '   ' }).success).toBe(false)
})
