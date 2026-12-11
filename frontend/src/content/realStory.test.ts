import { expect, test } from 'vitest'
import { realStory, VOICE } from './realStory'

test('is the sample story, not a fixture', () => {
  expect(realStory.id).toBe('brush-your-teeth')
  expect(realStory.title).toBe('Brush Your Teeth')
  expect(realStory.fixture).toBe(false)
  expect(VOICE).toBe('graceful-lady')
})

test('has eight pages and the first one has a picture', () => {
  expect(realStory.pages).toHaveLength(8)
  expect(realStory.pages[0].imageUrl).toEqual(expect.any(String))
})

test('the cover is the first page picture', () => {
  expect(realStory.coverUrl).toBe(realStory.pages[0].imageUrl)
})

test('every page carries a clip and word timings', () => {
  for (const page of realStory.pages) {
    expect(page.audioUrl).toEqual(expect.any(String))
    expect(page.duration).toBeGreaterThan(0)
    expect(page.words.length).toBeGreaterThan(0)
    expect(page.words.every((word) => word.end > word.start)).toBe(true)
  }
})

test('the words a page marks as taught are the extension words', () => {
  expect(realStory.pages[0].words.filter((word) => word.extension).map((word) => word.text))
    .toEqual(['toothbrush'])
})

test('course and unit come from the manifest', () => {
  expect(realStory.course).toEqual({
    publisher: '人教版',
    gradeLevel: '三年级',
    term: '上册',
    sequence: 5,
    title: '人教版 三年级 上册',
  })
  expect(realStory.unitTitle).toBe('Unit 1')
  expect(realStory.unitPosition).toBe(1)
})

test('extension words carry a bridge line, other words do not', () => {
  const toothbrush = realStory.words.find((entry) => entry.word === 'toothbrush')
  expect(toothbrush).toMatchObject({ kind: 'extension', meaningZh: '牙刷' })
  expect(toothbrush?.hintZh).toEqual(expect.any(String))
  expect(realStory.words.find((entry) => entry.word === 'blue')?.hintZh).toBeNull()
})
