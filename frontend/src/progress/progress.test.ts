import { beforeEach, expect, test, vi } from 'vitest'
import { stories } from '../content/library'
import { realStory } from '../content/realStory'
import {
  finishStory, finishedCount, loadProgress, openStory, pageReached, reachPage,
  saveProgress, STORAGE_KEY, storyInProgress,
} from './progress'

const fixture = stories.find((story) => story.fixture)!

beforeEach(() => localStorage.clear())

test('starts empty and survives a save and load', () => {
  expect(loadProgress()).toEqual({ stories: {} })
  const progress = openStory({ stories: {} }, realStory.id, 1000)
  saveProgress(progress)
  expect(loadProgress()).toEqual(progress)
})

test('survives storage that is not ours', () => {
  localStorage.setItem(STORAGE_KEY, 'not json at all')
  expect(loadProgress()).toEqual({ stories: {} })
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ stories: { 'brush-your-teeth': { lastPage: 'x' } } }))
  expect(loadProgress()).toEqual({ stories: {} })
})

test('a device that will not hand over its storage still starts', () => {
  const blocked = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
    throw new DOMException('The operation is insecure.', 'SecurityError')
  })
  try {
    expect(() => loadProgress()).not.toThrow()
    expect(loadProgress()).toEqual({ stories: {} })
  } finally {
    blocked.mockRestore()
  }
})

test('a device that refuses the write does not break the app', () => {
  const full = {
    getItem: () => null,
    setItem: () => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
    },
  } as unknown as Storage
  const progress = openStory({ stories: {} }, realStory.id, 1000)
  expect(() => saveProgress(progress, full)).not.toThrow()
})

test('opening a story stamps it and starts it at page one', () => {
  const progress = openStory({ stories: {} }, realStory.id, 1000)
  expect(progress.stories[realStory.id]).toEqual({ lastPage: 0, finished: false, lastOpenedAt: 1000 })
})

test('opening again keeps the page and moves the stamp', () => {
  let progress = openStory({ stories: {} }, realStory.id, 1000)
  progress = reachPage(progress, realStory.id, 3)
  progress = openStory(progress, realStory.id, 2000)
  expect(progress.stories[realStory.id]).toEqual({ lastPage: 3, finished: false, lastOpenedAt: 2000 })
})

test('keeps the furthest page reached', () => {
  let progress = openStory({ stories: {} }, realStory.id, 1000)
  progress = reachPage(progress, realStory.id, 3)
  progress = reachPage(progress, realStory.id, 1)
  expect(pageReached(progress, realStory.id)).toBe(3)
  expect(pageReached(progress, fixture.id)).toBe(0)
})

test('a finished story is read again from its first page', () => {
  let progress = openStory({ stories: {} }, realStory.id, 1000)
  progress = reachPage(progress, realStory.id, 7)
  progress = finishStory(progress, realStory.id)
  expect(pageReached(progress, realStory.id)).toBe(0)
})

test('counts distinct finished stories, once each', () => {
  let progress = openStory({ stories: {} }, realStory.id, 1000)
  progress = finishStory(progress, realStory.id)
  progress = finishStory(openStory(progress, realStory.id, 2000), realStory.id)
  expect(finishedCount(progress, stories)).toBe(1)
  expect(finishedCount(finishStory(progress, fixture.id), stories)).toBe(2)
})

test('does not count a story that is no longer in the library', () => {
  const progress = finishStory({ stories: {} }, 'a-story-that-was-removed')
  expect(finishedCount(progress, stories)).toBe(0)
})

test('the keep-reading story is the most recently opened unfinished one', () => {
  let progress = openStory({ stories: {} }, realStory.id, 1000)
  progress = openStory(progress, fixture.id, 2000)
  expect(storyInProgress(progress, stories)).toBe(fixture)
  progress = finishStory(progress, fixture.id)
  expect(storyInProgress(progress, stories)).toBe(realStory)
})

test('a finished story never comes back as in progress', () => {
  let progress = finishStory(openStory({ stories: {} }, realStory.id, 1000), realStory.id)
  progress = openStory(progress, realStory.id, 3000)
  expect(storyInProgress(progress, stories)).toBeNull()
})
