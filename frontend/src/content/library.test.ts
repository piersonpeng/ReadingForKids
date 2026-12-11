import { expect, test } from 'vitest'
import type { Story } from '../types'
import { hasCompleteAudio, stories, storyById, volumes } from './library'
import { realStory } from './realStory'

test('holds the real story and six fixtures', () => {
  expect(stories).toHaveLength(7)
  expect(stories.filter((story) => story.fixture)).toHaveLength(6)
  expect(stories).toContain(realStory)
})

test('fixtures have no pictures, audio or word list', () => {
  for (const story of stories.filter((candidate) => candidate.fixture)) {
    expect(story.coverUrl).toBeNull()
    expect(story.words).toEqual([])
    expect(story.pages.length).toBeGreaterThanOrEqual(3)
    for (const page of story.pages) {
      expect(page).toMatchObject({ imageUrl: null, audioUrl: null, duration: null, words: [] })
    }
  }
})

test('groups into two volumes in course order', () => {
  expect(volumes(stories).map((volume) => volume.course.title))
    .toEqual(['人教版 三年级 上册', '人教版 三年级 下册'])
})

test('orders units within a volume, real story first', () => {
  const [first] = volumes(stories)
  expect(first.stories.map((story) => story.unitTitle))
    .toEqual(['Unit 1', 'Unit 2', 'Unit 2', 'Unit 3'])
  expect(first.stories[0]).toBe(realStory)
})

test('finds a story by id', () => {
  expect(storyById('brush-your-teeth')).toBe(realStory)
  expect(storyById('nope')).toBeNull()
})

test('knows whether every page has audio', () => {
  expect(hasCompleteAudio(realStory)).toBe(true)
  expect(hasCompleteAudio(stories.find((story) => story.fixture)!)).toBe(false)
})

test('a story missing one page of audio is incomplete', () => {
  const partial: Story = {
    ...realStory,
    pages: realStory.pages.map((page, index) => (index === 3 ? { ...page, audioUrl: null } : page)),
  }
  expect(hasCompleteAudio(partial)).toBe(false)
})
