import { expect, test } from 'vitest'
import { realStory } from './realStory'
import { findSpokenWord, findWordEntry, layoutWords, normaliseWord, wordIndexAt } from './words'

test('normalises a word for lookup', () => {
  expect(normaliseWord('night,')).toBe('night')
  expect(normaliseWord('Tom')).toBe('tom')
  expect(normaliseWord("Tom's")).toBe("tom's")
})

test('keeps punctuation on the page and attaches the timing', () => {
  const page = realStory.pages[2]
  const display = layoutWords(page.text, page.words)
  expect(display.map((word) => word.text))
    .toEqual(['The', 'toothbrush', 'is', 'old.', 'Tom', 'wants', 'a', 'new', 'one.'])
  expect(display[3]).toEqual({ text: 'old.', start: page.words[3].start, end: page.words[3].end, extension: false })
})

test('every word on every page of the sample story has a timing', () => {
  for (const page of realStory.pages) {
    expect(layoutWords(page.text, page.words).every((word) => word.start !== null)).toBe(true)
  }
})

test('a token with no timing is left unhighlighted', () => {
  expect(layoutWords('Hello there.', [])).toEqual([
    { text: 'Hello', start: null, end: null, extension: false },
    { text: 'there.', start: null, end: null, extension: false },
  ])
})

test('finds the word list entry however the word is written', () => {
  expect(findWordEntry(realStory.words, 'Toothbrush.')?.word).toBe('toothbrush')
  expect(findWordEntry(realStory.words, 'zzz')).toBeNull()
})

test('reports which word is being spoken, and none in a pause', () => {
  const words = layoutWords(realStory.pages[0].text, realStory.pages[0].words)
  expect(wordIndexAt(words, 0)).toBe(0)
  expect(wordIndexAt(words, realStory.pages[0].words[4].start + 0.1)).toBe(4)
  expect(wordIndexAt(words, realStory.pages[0].words[4].end + 0.1)).toBe(-1)
})

test('finds where a word is spoken in the story', () => {
  const page = realStory.pages[6]
  expect(findSpokenWord(realStory, 'toothpaste')).toEqual({
    pageIndex: 6,
    audioUrl: page.audioUrl,
    start: page.words[2].start,
    end: page.words[2].end,
  })
  expect(findSpokenWord(realStory, 'white')).toBeNull()
})
