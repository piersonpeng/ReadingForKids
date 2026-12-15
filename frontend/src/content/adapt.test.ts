import { expect, test } from 'vitest'
import { seed } from '../catalog'
import { publishedStories } from './adapt'
import { findWordEntry } from './words'
test('every word in the reading samples has a definition', () => {
  const missing = []
  for (const s of publishedStories(seed)) {
    for (const p of s.pages)
      for (const w of p.text.split(/\s+/)) if (!findWordEntry(s.words, w)) missing.push(w)
  }
  expect(missing).toEqual([])
})
test('a text edit cannot leave a stale recording attached', () => {
  const data = structuredClone(seed)
  data.stories[0].pages[0] = 'A new story.'
  expect(publishedStories(data)[0].pages[0].audioUrl).toBeNull()
  expect(publishedStories(seed)[0].pages[0].audioUrl).toBeTruthy()
})
