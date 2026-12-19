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

test('maps generated covers and passage illustrations into reader story data', () => {
  const data = structuredClone(seed)
  data.stories[1].coverUrl = '/api/images/00000000-0000-4000-8000-000000000001.jpeg'
  data.stories[1].illustrations = [{ page: 1, url: '/api/images/00000000-0000-4000-8000-000000000002.jpeg' }]
  const story = publishedStories(data).find((row) => row.id === data.stories[1].id)!
  expect(story.coverUrl).toBe(data.stories[1].coverUrl)
  expect(story.pages[1].imageUrl).toBe(data.stories[1].illustrations[0].url)
})
