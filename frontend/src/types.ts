/**
 * The shape of the story data the screens read.
 *
 * The sample story in `sample-content/` is the source of truth for the shape;
 * `content/realStory.ts` turns its manifest into a `Story`.
 */

export type WordKind = 'name' | 'glue' | 'studied' | 'extension'

export interface WordEntry {
  /** Lower case, as the manifest writes it. */
  word: string
  phonetic: string
  meaningZh: string
  kind: WordKind
  /** The bridge line; extension words only. */
  hintZh: string | null
}

export interface PageWord {
  text: string
  /** Seconds from the start of the audio file. */
  start: number
  end: number
  extension: boolean
}

export interface Page {
  text: string
  translationZh?: string
  imageUrl: string | null
  audioUrl: string | null
  from?: number
  to?: number
  duration: number | null
  /** Empty when the page has no audio. */
  words: PageWord[]
}

export interface Course {
  publisher: string
  gradeLevel: string
  term: string
  sequence: number
  title: string
}

export interface Story {
  tracks?: import('./narration').Track[]
  recording?: string
  id: string
  title: string
  coverUrl: string | null
  illustrations?: { page: number; url: string }[]
  course: Course
  unitTitle: string
  unitPosition: number
  pages: Page[]
  words: WordEntry[]
  /** True for the hand-written stories, false for the generated sample. */
  fixture: boolean
}
