/**
 * What the child has opened, how far they got and what they finished.
 *
 * Reading progress is cached locally for guests and authenticated accounts.
 */

import type { Story } from '../types'

export interface StoryProgress {
  /** Index of the furthest page reached. */
  lastPage: number
  /** True once the child has finished the story. */
  finished: boolean
  /** When the story was last opened, in milliseconds. */
  lastOpenedAt: number
}

export interface Progress {
  stories: Record<string, StoryProgress>
}

/** The one key everything is stored under. */
export const STORAGE_KEY = 'readingforkids.progress.v1'
export const userStorageKey = (userId: string) => 'readingforkids.progress.user.' + userId

export function loadUserProgress(userId: string): Progress {
  return loadProgress(undefined, userStorageKey(userId))
}
export function saveUserProgress(userId: string, progress: Progress): void {
  saveProgress(progress, undefined, userStorageKey(userId))
}

function defaultStorage(): Storage {
  return window.localStorage
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isStoryProgress(value: unknown): value is StoryProgress {
  return (
    isRecord(value) &&
    typeof value.lastPage === 'number' &&
    Number.isSafeInteger(value.lastPage) &&
    value.lastPage >= 0 &&
    value.lastPage <= 9999 &&
    typeof value.finished === 'boolean' &&
    typeof value.lastOpenedAt === 'number' &&
    Number.isSafeInteger(value.lastOpenedAt) &&
    value.lastOpenedAt >= 0
  )
}

/**
 * The record for a story, or a fresh one when the story was never opened.
 */
function recordFor(progress: Progress, storyId: string): StoryProgress {
  return progress.stories[storyId] ?? { lastPage: 0, finished: false, lastOpenedAt: 0 }
}

/** A copy of the progress with one story's record replaced. */
function withRecord(progress: Progress, storyId: string, record: StoryProgress): Progress {
  return { ...progress, stories: { ...progress.stories, [storyId]: record } }
}

/**
 * The stored progress. Anything that is not our own shape is ignored, so a
 * broken or half-written entry never stops the app from starting. A device
 * that will not hand over its storage at all is treated the same way: the
 * child gets an empty shelf rather than no app.
 */
export function loadProgress(storage?: Storage, key = STORAGE_KEY): Progress {
  let raw: string | null
  try {
    raw = (storage ?? defaultStorage()).getItem(key)
  } catch {
    return { stories: {} }
  }

  if (raw === null) {
    return { stories: {} }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { stories: {} }
  }

  if (!isRecord(parsed) || !isRecord(parsed.stories)) {
    return { stories: {} }
  }

  const stories: Record<string, StoryProgress> = {}
  for (const [storyId, record] of Object.entries(parsed.stories)) {
    if (!isStoryProgress(record)) {
      return { stories: {} }
    }
    stories[storyId] = record
  }

  return { stories }
}

/**
 * Writes the progress to the device. A device that refuses the write, because
 * its storage is full or blocked, loses this session's progress and nothing
 * else: the app keeps running.
 */
export function saveProgress(progress: Progress, storage?: Storage, key = STORAGE_KEY): void {
  try {
    ;(storage ?? defaultStorage()).setItem(key, JSON.stringify(progress))
  } catch {
    // Nothing to do: there is nowhere to write it, and the app must go on.
  }
}

/**
 * The child starts a story: stamp it, and keep how far they had got.
 */
export function openStory(progress: Progress, storyId: string, now: number): Progress {
  const current = recordFor(progress, storyId)
  return withRecord(progress, storyId, { ...current, lastOpenedAt: now })
}

/**
 * The child turned to a page. The furthest page reached is kept, so turning
 * back never loses their place.
 */
export function reachPage(progress: Progress, storyId: string, pageIndex: number): Progress {
  const current = recordFor(progress, storyId)
  return withRecord(progress, storyId, { ...current, lastPage: Math.max(current.lastPage, pageIndex) })
}

/** The child finished the story. */
export function finishStory(progress: Progress, storyId: string): Progress {
  const current = recordFor(progress, storyId)
  return withRecord(progress, storyId, { ...current, finished: true })
}

/**
 * The page to open the story at: zero for a story never opened, and zero for
 * a finished story, because a story read again starts from its first page.
 */
export function pageReached(progress: Progress, storyId: string): number {
  const record = progress.stories[storyId]
  if (!record || record.finished) {
    return 0
  }
  return record.lastPage
}

/** How many stories the child has finished, counting each story once. */
export function finishedCount(progress: Progress, library: Story[]): number {
  return library.filter((story) => progress.stories[story.id]?.finished).length
}

/**
 * The story to offer the child to keep reading: the one opened most recently
 * that is not finished yet.
 */
export function storyInProgress(progress: Progress, library: Story[]): Story | null {
  let best: Story | null = null
  let bestAt = -Infinity

  for (const story of library) {
    const record = progress.stories[story.id]
    if (!record || record.finished) {
      continue
    }
    if (record.lastOpenedAt > bestAt) {
      best = story
      bestAt = record.lastOpenedAt
    }
  }

  return best
}

export function mergeProgress(current: Progress, incoming: Progress): Progress {
  const stories = { ...current.stories }
  for (const [id, record] of Object.entries(incoming.stories)) {
    if (!/^[a-z0-9_-]{1,80}$/i.test(id) || id in Object.prototype) continue
    const prior = recordFor(current, id)
    stories[id] = {
      lastPage: Math.max(prior.lastPage, record.lastPage),
      finished: prior.finished || record.finished,
      lastOpenedAt: Math.max(prior.lastOpenedAt, record.lastOpenedAt),
    }
  }
  return { stories }
}
