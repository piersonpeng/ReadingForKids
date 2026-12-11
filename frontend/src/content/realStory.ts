/**
 * The sample story, read from `sample-content/manifest.json` and turned into
 * the typed data the screens use.
 *
 * The manifest is read-only for the app: nothing is copied or written there.
 * The pictures and the audio clips are resolved to bundled URLs by `./assets`.
 */

import manifest from '../../../sample-content/manifest.json'
import { audioUrl, imageUrl } from './assets'
import type { Page, PageWord, Story, WordEntry, WordKind } from '../types'

/** The voice the app plays; the other voice in the manifest is never bundled. */
export const VOICE = 'graceful-lady'

interface ManifestWord {
  text: string
  start: number
  end: number
  extension: boolean
}

interface ManifestClip {
  file: string
  duration: number
  words: ManifestWord[]
}

interface ManifestPage {
  text: string
  image: string
  audio: Record<string, ManifestClip>
}

interface ManifestWordEntry {
  word: string
  phonetic: string
  meaning_zh: string
  kind: WordKind
  hint_zh?: string
}

interface Manifest {
  course: {
    publisher: string
    grade_level: string
    term: string
    sequence: number
    title: string
  }
  unit: {
    title: string
    position: number
  }
  story: {
    title: string
  }
  words: ManifestWordEntry[]
  pages: ManifestPage[]
}

const data = manifest as Manifest

function toPageWord(word: ManifestWord): PageWord {
  return {
    text: word.text,
    start: word.start,
    end: word.end,
    extension: word.extension,
  }
}

const pages: Page[] = data.pages.map((page) => {
  const clip = page.audio[VOICE]
  return {
    text: page.text,
    imageUrl: imageUrl(page.image),
    audioUrl: clip ? audioUrl(clip.file) : null,
    duration: clip?.duration ?? null,
    words: clip ? clip.words.map(toPageWord) : [],
  }
})

const words: WordEntry[] = data.words.map((entry) => ({
  word: entry.word,
  phonetic: entry.phonetic,
  meaningZh: entry.meaning_zh,
  kind: entry.kind,
  hintZh: entry.hint_zh ?? null,
}))

export const realStory: Story = {
  id: 'brush-your-teeth',
  title: data.story.title,
  coverUrl: pages[0]?.imageUrl ?? null,
  course: {
    publisher: data.course.publisher,
    gradeLevel: data.course.grade_level,
    term: data.course.term,
    sequence: data.course.sequence,
    title: data.course.title,
  },
  unitTitle: data.unit.title,
  unitPosition: data.unit.position,
  pages,
  words,
  fixture: false,
}
