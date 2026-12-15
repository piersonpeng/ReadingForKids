/**
 * Puts words on a page.
 *
 * The manifest's timings carry bare words (`old`), while the page text carries
 * punctuation (`old.`). The page shows the punctuation, but tapping and
 * highlighting work on whole words, so the text and the timings are aligned
 * here, once, for every screen that shows a page.
 */

import type { PageWord, Story, WordEntry } from '../types'

export interface DisplayWord {
  /** As written on the page, punctuation attached: "old." */
  text: string
  /** Null when this token has no timing. */
  start: number | null
  end: number | null
  extension: boolean
}

/** Where a word is spoken, so the audio can jump to it. */
export interface SpokenWord {
  pageIndex: number
  audioUrl: string
  start: number
  end: number
}

/** Lower case, letters and apostrophes only. */
export function normaliseWord(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^\p{L}'-]/gu, '')
    .replace(/^['-]+|['-]+$/g, '')
}

/**
 * Splits the page text into words and walks the timings in order: a token
 * that matches the next timing takes it and moves on, any other token is left
 * without a timing.
 */
export function layoutWords(text: string, words: PageWord[], entries: WordEntry[] = []): DisplayWord[] {
  const tokens = text.split(/\s+/).filter((token) => token.length > 0)
  const display: DisplayWord[] = []
  let next = 0

  for (const token of tokens) {
    const timing =
      next < words.length && normaliseWord(token) === normaliseWord(words[next].text)
        ? words[next]
        : null
    if (timing) next += 1

    display.push({
      text: token,
      start: timing ? timing.start : null,
      end: timing ? timing.end : null,
      extension: timing ? timing.extension : findWordEntry(entries, token)?.kind === 'extension',
    })
  }

  return display
}

/** The dictionary entry for a word, however the word is written. */
export function findWordEntry(entries: WordEntry[], text: string): WordEntry | null {
  const wanted = normaliseWord(text)
  return entries.find((entry) => normaliseWord(entry.word) === wanted) ?? null
}

/** The index of the word being spoken at this moment, or -1 in a pause. */
export function wordIndexAt(words: DisplayWord[], time: number): number {
  return words.findIndex(
    (word) => word.start !== null && word.end !== null && word.start <= time && time < word.end,
  )
}

/** The first place in the story where a word is spoken. */
export function findSpokenWord(story: Story, word: string): SpokenWord | null {
  const wanted = normaliseWord(word)

  for (let pageIndex = 0; pageIndex < story.pages.length; pageIndex += 1) {
    const page = story.pages[pageIndex]
    if (!page.audioUrl) continue

    const display = layoutWords(page.text, page.words)
    const found = display.find((candidate) => normaliseWord(candidate.text) === wanted)
    if (!found || found.start === null || found.end === null) continue

    return { pageIndex, audioUrl: page.audioUrl, start: found.start, end: found.end }
  }

  return null
}
