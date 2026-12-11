/**
 * The shelf: every story the app knows about, and how they are grouped.
 *
 * The real story sits first, the hand-written fixtures follow, and the
 * volumes are the textbooks the stories come from.
 */

import type { Course, Story } from '../types'
import { fixtureStories } from './fixtureStories'
import { realStory } from './realStory'

/** The real story among the fixtures, in shelf order. */
export const stories: Story[] = [realStory, ...fixtureStories]

/** The story with this id, or null when the shelf has no such story. */
export function storyById(id: string): Story | null {
  return stories.find((story) => story.id === id) ?? null
}

export interface Volume {
  course: Course
  stories: Story[]
}

/**
 * The stories grouped into textbooks, ordered by the book's sequence and
 * then by the unit's position, the order the shelf shows them in.
 */
export function volumes(all: Story[]): Volume[] {
  const ordered = all
    .map((story, index) => ({ story, index }))
    .sort((a, b) =>
      a.story.course.sequence - b.story.course.sequence ||
      a.story.unitPosition - b.story.unitPosition ||
      a.index - b.index,
    )
    .map((entry) => entry.story)

  const grouped: Volume[] = []

  for (const story of ordered) {
    const last = grouped[grouped.length - 1]
    if (last && last.course.sequence === story.course.sequence) {
      last.stories.push(story)
    } else {
      grouped.push({ course: story.course, stories: [story] })
    }
  }

  return grouped
}

/** True when every page of the story has an audio clip to play. */
export function hasCompleteAudio(story: Story): boolean {
  return story.pages.length > 0 && story.pages.every((page) => page.audioUrl !== null)
}
