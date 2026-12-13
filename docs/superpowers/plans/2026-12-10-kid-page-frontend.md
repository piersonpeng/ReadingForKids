# Kid Page Frontend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the kid page as a running React web app — bookshelf, reader, word sheet, finish screen and whole-story screen — driven by the sample content in `sample-content/`, with no backend and no HTTP.

**Architecture:** A Vite + React + TypeScript app in `frontend/`. A content module turns `sample-content/manifest.json` and the asset files into typed story data and adds fabricated fixture stories. Screens are prop-driven components; one small audio layer wraps a single app-owned `HTMLAudioElement` that the mounted screen and its word sheet share; progress lives in local storage. No router, no state library, no network.

**Tech Stack:** React 19.3, Vite 8.4, TypeScript 7.0, Vitest 5.1 with Testing Library 16 and jsdom 31, plain CSS.

**Spec:** `docs/superpowers/specs/2026-12-10-kid-page-prototype-design.md`

**Status:** implemented on the branch `kid-page-frontend` (2026-12-13). The step checkboxes below were not ticked as the work went; the branch's commits are the record.

## Global Constraints

- React web app that runs in Chrome. A phone-shaped reading column, centred on desktop, maximum width 420px.
- Chinese for buttons and headings; English for the stories.
- One child per device. Progress is kept in local storage under the key `readingforkids.progress.v1`.
- Sample content lives in `sample-content/` at the repository root and is read-only for the app. The app imports it; it never copies, moves or writes it.
- No backend, no HTTP calls, no fetch layer, no API contract field names anywhere in the code.
- One voice only: `graceful-lady`. The `gentle-voiced-man` clips stay on disk and are never loaded. There is no voice switch in the interface.
- Every published story is on the shelf. Nothing is filtered, locked, gated or levelled. No quiz, no score, no state the child can lose.
- The whole-story screen is reached only from the finish screen, needs every page's audio, and does not change the read count.
- The read count is the number of distinct stories finished. Re-reading a finished story does not raise it.
- The keep-reading card shows the most recently opened unfinished story, and is absent when nothing is in progress.
- Dependencies are exactly the set pinned in Task 1. Nothing else is added.
- Run every command from `frontend/` unless the step says otherwise. Commit after every task. Never commit `.env`.

**Copy.** Every user-visible string, so the screens agree:

| Where | String |
|---|---|
| Shelf title | `我的书架` |
| Shelf read count | `已读 {n} 本` |
| Keep-reading button | `继续读` |
| Keep-reading progress | `读到第 {page} 页，共 {total} 页` |
| Fixture badge | `示例` |
| Picture placeholder | `暂无图片` |
| Reader back (aria-label) | `返回书架` |
| Reader previous / next (aria-label) | `上一页` / `下一页` |
| Reader play / pause (aria-label) | `播放` / `暂停` |
| Reader page indicator | `{n} / {total}` |
| Word sheet replay | `再听一遍` |
| Finish heading | `读完啦！` |
| Finish new-words heading | `新单词` |
| Finish word speaker | `听 {word}` |
| Finish read count | `已读 {n} 本` |
| Finish whole-story button | `全文跟读` |
| Finish back button | `回书架` |
| Whole-story header | `{title} · 全文` |
| Whole-story close (aria-label) | `关闭` |
| Whole-story play / pause (aria-label) | `播放全文` / `暂停` |

## Review Focus

Inputs and conditions the spec implies that no task's happy path covers, most likely to bite a child first:

1. **A story whose audio is incomplete** — some pages have a clip, some do not. The reader must offer play only where a clip exists, and the finish screen must not offer the whole story. Pinned in Task 4 (`hasCompleteAudio`), Task 10 and Task 11.
2. **Local storage that is corrupt, or holds a story id no longer in the library** — the shelf must still render, and the count must not count a story that is gone. Pinned in Task 5.
3. **Going back a page and forward again, and re-reading a finished story** — progress must keep the furthest page reached, and the count must not rise twice. Pinned in Task 5.
4. **The browser refusing to play audio** (`play()` rejects) — the play button must return to its resting state rather than stay stuck on "playing". Pinned in Task 6.
5. **A short or diagonal drag** — must not turn the page. Pinned in Task 10.

---

### Task 1: Scaffold, version control, asset access

**Files:**
- Create: `frontend/package.json`, `frontend/tsconfig.json`, `frontend/vite.config.ts`, `frontend/index.html`, `frontend/src/vite-env.d.ts`, `frontend/src/main.tsx`, `frontend/src/App.tsx`, `frontend/src/test/setup.ts`, `frontend/src/content/assets.ts`, `frontend/src/content/assets.test.ts`
- Modify: `.gitignore` (append `.idea/` and `.DS_Store`)

**Interfaces:**
- Consumes: `sample-content/manifest.json` and the asset files, read only.
- Produces:

```ts
// frontend/src/content/assets.ts
export function imageUrl(manifestPath: string): string | null
export function audioUrl(manifestPath: string): string | null
```

Both take a path exactly as the manifest writes it (`"images/page-01.jpg"`, `"audio/graceful-lady/page-01.mp3"`) and return a bundled URL, or `null` when the file is not on disk. `audioUrl` resolves only files under `audio/graceful-lady/`.

- [ ] **Step 1: Start version control**

The repository has no git history yet. From the repository root: `git init`, append `.idea/` and `.DS_Store` to `.gitignore`, then commit everything already present (`requirement.md`, `docs/`, `sample-content/`, `scripts/`, `.gitignore`) as `chore: import spec, plans, sample content and generator`.

Run `git status --short` afterwards: `.env` and `.superpowers/` must not appear. If `git commit` fails because no git identity is configured, stop and report it — do not set git config.

- [ ] **Step 2: Create `frontend/package.json` and install**

```json
{
  "name": "reading-for-kids-frontend",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "react": "^19.3.1",
    "react-dom": "^19.3.1"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "^8.0.0",
    "@testing-library/react": "^16.3.3",
    "@testing-library/user-event": "^14.6.15",
    "@types/react": "^19.3.3",
    "@types/react-dom": "^19.3.0",
    "@vitejs/plugin-react": "^6.3.1",
    "jsdom": "^31.1.0",
    "typescript": "^7.0.2",
    "vite": "^8.4.2",
    "vitest": "^5.1.2"
  }
}
```

Run `npm install` in `frontend/`.

- [ ] **Step 3: Write the configuration and the shell**

- `frontend/vite.config.ts`: `defineConfig` imported from `vitest/config`; `plugins: [react()]`; `server: { fs: { allow: ['..'] } }` so the app may import from `sample-content/` above the Vite root; `test: { environment: 'jsdom', setupFiles: ['./src/test/setup.ts'] }`.
- `frontend/tsconfig.json`: `strict`, `jsx: "react-jsx"`, `moduleResolution: "bundler"`, `resolveJsonModule`, `noEmit`, `include: ["src", "vite.config.ts"]`.
- `frontend/src/vite-env.d.ts`: `/// <reference types="vite/client" />`.
- `frontend/src/test/setup.ts`: `import '@testing-library/jest-dom/vitest'`.
- `frontend/index.html`: a root `<div id="root">` and `<script type="module" src="/src/main.tsx">`, `lang="zh"`.
- `frontend/src/main.tsx`: renders `<App />` into `#root`.
- `frontend/src/App.tsx`: for now, a component that renders `<h1>我的书架</h1>`.

- [ ] **Step 4: Write the failing asset test**

`frontend/src/content/assets.test.ts`:

```ts
import { expect, test } from 'vitest'
import { audioUrl, imageUrl } from './assets'

test('resolves pictures that are on disk', () => {
  expect(imageUrl('images/page-01.jpg')).toEqual(expect.any(String))
  expect(imageUrl('images/page-04.jpg')).toEqual(expect.any(String))
})

test('returns null for a picture that is not on disk', () => {
  expect(imageUrl('images/not-a-page.jpg')).toBeNull()
})

test('resolves the graceful lady clips and nothing else', () => {
  expect(audioUrl('audio/graceful-lady/page-01.mp3')).toEqual(expect.any(String))
  expect(audioUrl('audio/gentle-voiced-man/page-01.mp3')).toBeNull()
})
```

- [ ] **Step 5: Run the test and see it fail**

Run: `npx vitest run src/content/assets.test.ts`
Expected: FAIL — it cannot resolve `./assets`.

- [ ] **Step 6: Implement `frontend/src/content/assets.ts`**

Two eager globs, `import.meta.glob('../../../sample-content/images/*.jpg', { eager: true, import: 'default' })` and the same for `'../../../sample-content/audio/graceful-lady/*.mp3'`. Each function looks for the glob entry whose key ends with `'/' + manifestPath` and returns its URL, otherwise `null`.

- [ ] **Step 7: Verify test, types and build**

Run: `npx vitest run src/content/assets.test.ts` — PASS.
Run: `npx tsc --noEmit` — no output.
Run: `npx vite build` — succeeds; `dist/assets` holds the sample pictures and all eight clips.

- [ ] **Step 8: Check it in a browser**

Run `npm run dev`, open the printed URL in Chrome, confirm the page shows 我的书架, then stop the server.

- [ ] **Step 9: Commit**

```bash
git add .gitignore frontend
git commit -m "feat: scaffold the frontend and read sample assets"
```

---

### Task 2: The real story as typed data

**Files:**
- Create: `frontend/src/types.ts`, `frontend/src/content/realStory.ts`, `frontend/src/content/realStory.test.ts`

**Interfaces:**
- Consumes: `imageUrl`, `audioUrl` from `./assets`.
- Produces:

```ts
// frontend/src/types.ts
export type WordKind = 'name' | 'glue' | 'studied' | 'extension'

export interface WordEntry {
  word: string        // lower case, as the manifest writes it
  phonetic: string
  meaningZh: string
  kind: WordKind
  hintZh: string | null   // the bridge line; extension words only
}

export interface PageWord {
  text: string
  start: number       // seconds into the page clip
  end: number
  extension: boolean
}

export interface Page {
  number: number      // 1-based, as printed in the manifest
  text: string
  imageUrl: string | null
  audioUrl: string | null
  duration: number | null
  words: PageWord[]   // empty when the page has no audio
}

export interface Course {
  publisher: string
  gradeLevel: string
  term: string
  sequence: number
  title: string
}

export interface Story {
  id: string
  title: string
  coverUrl: string | null
  course: Course
  unitTitle: string
  unitPosition: number
  pages: Page[]
  words: WordEntry[]
  fixture: boolean
}

// frontend/src/content/realStory.ts
export const VOICE = 'graceful-lady'
export const realStory: Story   // id 'brush-your-teeth'
```

- [ ] **Step 1: Write the failing test**

`frontend/src/content/realStory.test.ts`:

```ts
import { expect, test } from 'vitest'
import { realStory, VOICE } from './realStory'

test('is the sample story, not a fixture', () => {
  expect(realStory.id).toBe('brush-your-teeth')
  expect(realStory.title).toBe('Brush Your Teeth')
  expect(realStory.fixture).toBe(false)
  expect(VOICE).toBe('graceful-lady')
})

test('has eight pages and the first one has a picture', () => {
  expect(realStory.pages).toHaveLength(8)
  expect(realStory.pages[0].imageUrl).toEqual(expect.any(String))
})

test('the cover is the first page picture', () => {
  expect(realStory.coverUrl).toBe(realStory.pages[0].imageUrl)
})

test('every page carries a clip and word timings', () => {
  for (const page of realStory.pages) {
    expect(page.audioUrl).toEqual(expect.any(String))
    expect(page.duration).toBeGreaterThan(0)
    expect(page.words.length).toBeGreaterThan(0)
    expect(page.words.every((word) => word.end > word.start)).toBe(true)
  }
})

test('the words a page marks as taught are the extension words', () => {
  expect(realStory.pages[0].words.filter((word) => word.extension).map((word) => word.text))
    .toEqual(['toothbrush'])
})

test('course and unit come from the manifest', () => {
  expect(realStory.course).toEqual({
    publisher: '人教版',
    gradeLevel: '三年级',
    term: '上册',
    sequence: 5,
    title: '人教版 三年级 上册',
  })
  expect(realStory.unitTitle).toBe('Unit 1')
  expect(realStory.unitPosition).toBe(1)
})

test('extension words carry a bridge line, other words do not', () => {
  const toothbrush = realStory.words.find((entry) => entry.word === 'toothbrush')
  expect(toothbrush).toMatchObject({ kind: 'extension', meaningZh: '牙刷' })
  expect(toothbrush?.hintZh).toEqual(expect.any(String))
  expect(realStory.words.find((entry) => entry.word === 'blue')?.hintZh).toBeNull()
})
```

- [ ] **Step 2: Run the test and see it fail**

Run: `npx vitest run src/content/realStory.test.ts`
Expected: FAIL — it cannot resolve `./realStory`.

- [ ] **Step 3: Implement `frontend/src/types.ts`**

Exactly the interfaces in this task's Interfaces block.

- [ ] **Step 4: Implement `frontend/src/content/realStory.ts`**

Import the manifest with `import manifest from '../../../sample-content/manifest.json'`. For each manifest page: `imageUrl(page.image)`, and from `page.audio[VOICE]` take `audioUrl(file)`, `duration` and `words`. `coverUrl` is the first page's `imageUrl`. Map the manifest's `words` to `WordEntry`, with `hintZh` defaulting to `null` when the manifest omits it.

- [ ] **Step 5: Run the tests**

Run: `npx vitest run src/content/realStory.test.ts` — PASS.
Run: `npx tsc --noEmit` — no output.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/types.ts frontend/src/content/realStory.ts frontend/src/content/realStory.test.ts
git commit -m "feat: read the sample story as typed data"
```

---

### Task 3: Words on the page

The manifest's word timings carry bare words (`old`), while the page text carries punctuation (`old.`). The reader has to show the punctuation and still highlight and tap whole words, so the two are aligned here.

**Files:**
- Create: `frontend/src/content/words.ts`, `frontend/src/content/words.test.ts`

**Interfaces:**
- Consumes: `Page`, `PageWord`, `Story`, `WordEntry` from `../types`; `realStory` from `./realStory`.
- Produces:

```ts
// frontend/src/content/words.ts
export interface DisplayWord {
  text: string         // as written on the page, punctuation attached: "old."
  start: number | null // null when this token has no timing
  end: number | null
  extension: boolean
}

export function normaliseWord(text: string): string
export function layoutWords(text: string, words: PageWord[]): DisplayWord[]
export function findWordEntry(entries: WordEntry[], text: string): WordEntry | null
export function wordIndexAt(words: DisplayWord[], time: number): number   // -1 when no word is being spoken

export interface SpokenWord { pageIndex: number; audioUrl: string; start: number; end: number }
export function findSpokenWord(story: Story, word: string): SpokenWord | null
```

`normaliseWord` lower-cases and keeps only letters and apostrophes. `layoutWords` splits the text on whitespace and walks the timings in order: a token whose normalised form equals the next timing's normalised form takes that timing and advances; any other token gets `null` timings and does not advance. `findSpokenWord` returns the first page whose text contains the word, with that occurrence's timing.

- [ ] **Step 1: Write the failing test**

`frontend/src/content/words.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the test and see it fail**

Run: `npx vitest run src/content/words.test.ts`
Expected: FAIL — it cannot resolve `./words`.

- [ ] **Step 3: Implement `frontend/src/content/words.ts`**

Per the Interfaces block. `wordIndexAt` returns the index of the word whose `start` is not null and `start <= time < end`, otherwise `-1`.

- [ ] **Step 4: Run the tests**

Run: `npx vitest run src/content/words.test.ts` — PASS.
Run: `npx tsc --noEmit` — no output.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/content/words.ts frontend/src/content/words.test.ts
git commit -m "feat: align page words with their timings"
```

---

### Task 4: The library

**Files:**
- Create: `frontend/src/content/fixtureStories.ts`, `frontend/src/content/library.ts`, `frontend/src/content/library.test.ts`

**Interfaces:**
- Consumes: `Course`, `Story` from `../types`; `realStory` from `./realStory`.
- Produces:

```ts
// frontend/src/content/fixtureStories.ts
export const fixtureStories: Story[]

// frontend/src/content/library.ts
export const stories: Story[]                      // the real story among the fixtures, in shelf order
export function storyById(id: string): Story | null
export interface Volume { course: Course; stories: Story[] }
export function volumes(all: Story[]): Volume[]     // one per textbook volume, ordered by course.sequence
export function hasCompleteAudio(story: Story): boolean
```

**The fixtures.** Six fabricated stories, `fixture: true`, id `fixture-<slug>`, no cover, no words, and pages with `imageUrl`, `audioUrl` and `duration` all `null` and `words: []`. Each page is one short sentence in everyday words a third-year child would meet. They fill two volumes:

| Volume | Unit | Story |
|---|---|---|
| 人教版 三年级 上册 (sequence 5) | Unit 1 | the real story, `brush-your-teeth` |
| | Unit 2 | `fixture-my-red-bag`, `fixture-at-the-zoo` |
| | Unit 3 | `fixture-a-rainy-day` |
| 人教版 三年级 下册 (sequence 6) | Unit 1 | `fixture-the-big-carrot`, `fixture-where-is-my-hat` |
| | Unit 2 | `fixture-sharing-toys` |

Each fixture has three or four pages. `unitPosition` is the unit's position within its volume. The second volume's course is `{ publisher: '人教版', gradeLevel: '三年级', term: '下册', sequence: 6, title: '人教版 三年级 下册' }`.

- [ ] **Step 1: Write the failing test**

`frontend/src/content/library.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the test and see it fail**

Run: `npx vitest run src/content/library.test.ts`
Expected: FAIL — it cannot resolve `./library`.

- [ ] **Step 3: Implement `frontend/src/content/fixtureStories.ts`**

Six stories per the table above, with the page texts written out.

- [ ] **Step 4: Implement `frontend/src/content/library.ts`**

`stories` is `[realStory, ...fixtureStories]`. `volumes` sorts by `course.sequence` and then `unitPosition`, keeping the given order within a unit, and groups by course. `hasCompleteAudio` is true when `pages.length > 0` and every page has an `audioUrl`.

- [ ] **Step 5: Run the tests**

Run: `npx vitest run src/content/library.test.ts` — PASS.
Run: `npx tsc --noEmit` — no output.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/content
git commit -m "feat: fill out the shelf with fixture stories"
```

---

### Task 5: Progress

**Files:**
- Create: `frontend/src/progress/progress.ts`, `frontend/src/progress/progress.test.ts`

**Interfaces:**
- Consumes: `Story` from `../types`; `stories` from `../content/library`.
- Produces:

```ts
// frontend/src/progress/progress.ts
export interface StoryProgress { lastPage: number; finished: boolean; lastOpenedAt: number }
export interface Progress { stories: Record<string, StoryProgress> }

export const STORAGE_KEY = 'readingforkids.progress.v1'

export function loadProgress(storage?: Storage): Progress
export function saveProgress(progress: Progress, storage?: Storage): void

export function openStory(progress: Progress, storyId: string, now: number): Progress
export function reachPage(progress: Progress, storyId: string, pageIndex: number): Progress
export function finishStory(progress: Progress, storyId: string): Progress

export function pageReached(progress: Progress, storyId: string): number   // 0 when the story was never opened, or is already finished
export function finishedCount(progress: Progress, library: Story[]): number
export function storyInProgress(progress: Progress, library: Story[]): Story | null
```

Every function except `loadProgress` and `saveProgress` returns a new object and leaves its argument untouched. `storage` defaults to `window.localStorage`. `reachPage` keeps the furthest page reached, never a lower one. `pageReached` returns 0 for a finished story, because a story read again starts from its first page. `finishedCount` and `storyInProgress` ignore records whose id is not in `library`.

- [ ] **Step 1: Write the failing test**

`frontend/src/progress/progress.test.ts`:

```ts
import { beforeEach, expect, test } from 'vitest'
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
```

- [ ] **Step 2: Run the test and see it fail**

Run: `npx vitest run src/progress/progress.test.ts`
Expected: FAIL — it cannot resolve `./progress`.

- [ ] **Step 3: Implement `frontend/src/progress/progress.ts`**

Per the Interfaces block. `loadProgress` returns `{ stories: {} }` when the key is missing, the JSON does not parse, or any record is not `{ lastPage: number, finished: boolean, lastOpenedAt: number }`.

- [ ] **Step 4: Run the tests**

Run: `npx vitest run src/progress/progress.test.ts` — PASS.
Run: `npx tsc --noEmit` — no output.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/progress
git commit -m "feat: keep reading progress on the device"
```

---

### Task 6: The audio player

One hook owns one `HTMLAudioElement` and covers every use in the app: a whole page clip, a single word's span, and the whole story played page after page.

**Files:**
- Create: `frontend/src/audio/audioLike.ts`, `frontend/src/audio/usePlayer.ts`, `frontend/src/audio/usePlayer.test.ts`, `frontend/src/test/fakeAudio.ts`

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces:

```ts
// frontend/src/audio/audioLike.ts
export interface AudioLike {
  src: string
  currentTime: number
  paused: boolean
  play(): Promise<void>
  pause(): void
  addEventListener(type: 'ended', listener: () => void): void
  removeEventListener(type: 'ended', listener: () => void): void
}
export function createAudio(): AudioLike   // wraps new Audio()

// frontend/src/audio/usePlayer.ts
export interface Clip { url: string; from?: number; to?: number }
export interface Player {
  playing: boolean
  clipIndex: number     // which clip of the last playAll is loaded; 0 for a single clip
  currentTime: number
  play(clip: Clip): void
  playAll(clips: Clip[]): void
  pause(): void
}
export function usePlayer(audio?: AudioLike): Player

// frontend/src/test/fakeAudio.ts
export interface FakeAudio extends AudioLike {
  setTime(seconds: number): void   // move the playhead
  finish(): void                   // fire 'ended'
}
export function createFakeAudio(options?: { failPlay?: boolean }): FakeAudio
```

**Behaviour.** `play` sets `src` when it differs, seeks to `from ?? 0`, calls `play()`, and marks the player playing. While playing, the hook reads `currentTime` on every animation frame; when `to` is given and the playhead reaches it, it pauses. A rejected `play()` leaves the player not playing. `ended` stops the player; during `playAll` it loads and plays the next clip instead, and stops after the last. `playAll([])` does nothing. `pause` stops playback and keeps `clipIndex`. Unmounting pauses the element and removes the listener.

- [ ] **Step 1: Write the fake audio**

`frontend/src/test/fakeAudio.ts`: an object with `src`, `currentTime`, `paused`, a `play()` that resolves and sets `paused = false` (or rejects when `failPlay` is set), a `pause()` that sets `paused = true`, listener bookkeeping for `'ended'`, `setTime` assigning `currentTime`, and `finish()` setting `paused = true` and calling the `'ended'` listeners.

- [ ] **Step 2: Write the failing test**

`frontend/src/audio/usePlayer.test.ts`:

```ts
import { renderHook, waitFor } from '@testing-library/react'
import { expect, test } from 'vitest'
import { createFakeAudio } from '../test/fakeAudio'
import { usePlayer } from './usePlayer'

test('plays a clip from the start', () => {
  const audio = createFakeAudio()
  const { result } = renderHook(() => usePlayer(audio))
  result.current.play({ url: 'page-1.mp3' })
  expect(audio.src).toBe('page-1.mp3')
  expect(audio.currentTime).toBe(0)
  expect(result.current.playing).toBe(true)
})

test('plays a span and stops at its end', async () => {
  const audio = createFakeAudio()
  const { result } = renderHook(() => usePlayer(audio))
  result.current.play({ url: 'page-1.mp3', from: 1.2, to: 2 })
  expect(audio.currentTime).toBe(1.2)
  audio.setTime(2.05)
  await waitFor(() => expect(result.current.playing).toBe(false))
})

test('follows the playhead while playing', async () => {
  const audio = createFakeAudio()
  const { result } = renderHook(() => usePlayer(audio))
  result.current.play({ url: 'page-1.mp3' })
  audio.setTime(1.4)
  await waitFor(() => expect(result.current.currentTime).toBe(1.4))
})

test('pausing stops playback', () => {
  const audio = createFakeAudio()
  const { result } = renderHook(() => usePlayer(audio))
  result.current.play({ url: 'page-1.mp3' })
  result.current.pause()
  expect(audio.paused).toBe(true)
  expect(result.current.playing).toBe(false)
})

test('a finished clip stops the player', async () => {
  const audio = createFakeAudio()
  const { result } = renderHook(() => usePlayer(audio))
  result.current.play({ url: 'page-1.mp3' })
  audio.finish()
  await waitFor(() => expect(result.current.playing).toBe(false))
})

test('playAll carries on to the next clip and stops at the end', async () => {
  const audio = createFakeAudio()
  const { result } = renderHook(() => usePlayer(audio))
  result.current.playAll([{ url: 'page-1.mp3' }, { url: 'page-2.mp3' }])
  expect(result.current.clipIndex).toBe(0)
  audio.finish()
  await waitFor(() => expect(audio.src).toBe('page-2.mp3'))
  expect(result.current).toMatchObject({ clipIndex: 1, playing: true })
  audio.finish()
  await waitFor(() => expect(result.current.playing).toBe(false))
  expect(result.current.clipIndex).toBe(1)
})

test('playAll with nothing to play does nothing', () => {
  const audio = createFakeAudio()
  const { result } = renderHook(() => usePlayer(audio))
  result.current.playAll([])
  expect(result.current.playing).toBe(false)
})

test('a refused play leaves the player at rest', async () => {
  const audio = createFakeAudio({ failPlay: true })
  const { result } = renderHook(() => usePlayer(audio))
  result.current.play({ url: 'page-1.mp3' })
  await waitFor(() => expect(result.current.playing).toBe(false))
})

test('unmounting pauses the element', () => {
  const audio = createFakeAudio()
  const { result, unmount } = renderHook(() => usePlayer(audio))
  result.current.play({ url: 'page-1.mp3' })
  unmount()
  expect(audio.paused).toBe(true)
})
```

- [ ] **Step 3: Run the test and see it fail**

Run: `npx vitest run src/audio/usePlayer.test.ts`
Expected: FAIL — it cannot resolve `./usePlayer`.

- [ ] **Step 4: Implement `frontend/src/audio/audioLike.ts` and `frontend/src/audio/usePlayer.ts`**

Per the Interfaces and Behaviour blocks. `usePlayer` creates its own element with `createAudio()` on first render when none is passed.

- [ ] **Step 5: Run the tests**

Run: `npx vitest run src/audio/usePlayer.test.ts` — PASS.
Run: `npx tsc --noEmit` — no output.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/audio frontend/src/test
git commit -m "feat: play page clips, word spans and whole stories"
```

---

### Task 7: The story text and the picture

**Files:**
- Create: `frontend/src/components/StoryText.tsx`, `frontend/src/components/StoryText.test.tsx`, `frontend/src/components/Picture.tsx`, `frontend/src/components/Picture.test.tsx`, `frontend/src/styles.css`
- Modify: `frontend/src/main.tsx` (import `./styles.css`)

**Interfaces:**
- Consumes: `DisplayWord` from `../content/words`.
- Produces:

```tsx
// frontend/src/components/StoryText.tsx
export interface StoryTextProps {
  text: string
  words: DisplayWord[]
  activeIndex: number                    // -1 when nothing is being read
  onWordTap?: (word: DisplayWord, index: number) => void
}

// frontend/src/components/Picture.tsx
export interface PictureProps { url: string | null; alt: string }
```

**Behaviour.** With `onWordTap` given and `words` non-empty, each display word is a `<button type="button">` whose accessible name is the word as written; the word at `activeIndex` carries `aria-current="true"`; a word with `extension` true also carries the class `extension`. Without `onWordTap`, or with no words, the text renders as one plain paragraph with no buttons. `Picture` renders an `<img>` when it has a URL, otherwise a `<div role="img">` carrying the alt text and the words `暂无图片`.

`frontend/src/styles.css` starts here: custom properties for the paper background, ink colour and the highlight colour; the centred 420px column; large story type (22px, line-height 1.6, weight 600); the highlight and the dotted underline under extension words; the picture's 4:3 frame and its placeholder. Each later screen task appends its own block under a heading comment.

- [ ] **Step 1: Write the failing tests**

`frontend/src/components/StoryText.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { layoutWords } from '../content/words'
import { realStory } from '../content/realStory'
import { StoryText } from './StoryText'

const page = realStory.pages[7]                       // "Good night, Tom."
const words = layoutWords(page.text, page.words)

test('shows the sentence with its punctuation', () => {
  render(<StoryText text={page.text} words={words} activeIndex={-1} onWordTap={() => {}} />)
  expect(screen.getByRole('button', { name: 'Good' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'night,' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Tom.' })).toBeInTheDocument()
})

test('marks the word being read', () => {
  render(<StoryText text={page.text} words={words} activeIndex={1} onWordTap={() => {}} />)
  expect(screen.getByRole('button', { name: 'night,' })).toHaveAttribute('aria-current', 'true')
  expect(screen.getByRole('button', { name: 'Good' })).not.toHaveAttribute('aria-current')
})

test('marks the words the story is teaching', () => {
  const first = realStory.pages[0]
  render(<StoryText text={first.text} words={layoutWords(first.text, first.words)} activeIndex={-1} onWordTap={() => {}} />)
  expect(screen.getByRole('button', { name: 'toothbrush' })).toHaveClass('extension')
})

test('reports a tapped word and its position', async () => {
  const onWordTap = vi.fn()
  render(<StoryText text={page.text} words={words} activeIndex={-1} onWordTap={onWordTap} />)
  await userEvent.click(screen.getByRole('button', { name: 'night,' }))
  expect(onWordTap).toHaveBeenCalledWith(words[1], 1)
})

test('is plain text when words cannot be tapped', () => {
  render(<StoryText text="Hello there." words={[]} activeIndex={-1} />)
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
  expect(screen.getByText('Hello there.')).toBeInTheDocument()
})
```

`frontend/src/components/Picture.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { Picture } from './Picture'

test('shows the picture', () => {
  render(<Picture url="/page-01.jpg" alt="Tom holds a blue toothbrush" />)
  expect(screen.getByRole('img', { name: 'Tom holds a blue toothbrush' })).toHaveAttribute('src', '/page-01.jpg')
})

test('stands in for a picture that is missing', () => {
  render(<Picture url={null} alt="Tom uses the red toothbrush" />)
  const placeholder = screen.getByRole('img', { name: 'Tom uses the red toothbrush' })
  expect(placeholder).toHaveTextContent('暂无图片')
})
```

- [ ] **Step 2: Run the tests and see them fail**

Run: `npx vitest run src/components`
Expected: FAIL — it cannot resolve `./StoryText` and `./Picture`.

- [ ] **Step 3: Implement the components and the stylesheet**

Per the Interfaces and Behaviour blocks. Import `./styles.css` in `main.tsx`.

- [ ] **Step 4: Run the tests**

Run: `npx vitest run src/components` — PASS.
Run: `npx tsc --noEmit` — no output.

- [ ] **Step 5: Commit**

```bash
git add frontend/src
git commit -m "feat: render story text and pictures"
```

---

### Task 8: The bookshelf

**Files:**
- Create: `frontend/src/screens/Bookshelf.tsx`, `frontend/src/screens/Bookshelf.test.tsx`
- Modify: `frontend/src/styles.css` (append a `/* Bookshelf */` block)

**Interfaces:**
- Consumes: `Story` from `../types`; `volumes` from `../content/library`; `Progress`, `finishedCount`, `storyInProgress` from `../progress/progress`; `Picture` from `../components/Picture`.
- Produces:

```tsx
export interface BookshelfProps {
  stories: Story[]
  progress: Progress
  onOpen(storyId: string): void
}
```

**Behaviour.** A header with `我的书架` and `已读 {n} 本`. When `storyInProgress` returns a story, a keep-reading card above the shelf: its cover, its title, `读到第 {page} 页，共 {total} 页` where `page` is the furthest page reached plus one, and a `继续读` button. Then one heading per volume, and under each a two-column grid of covers; every cover is a button showing the picture (or its placeholder), the title, and `示例` on fixtures. Every story in `stories` appears.

- [ ] **Step 1: Write the failing test**

`frontend/src/screens/Bookshelf.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { stories } from '../content/library'
import { realStory } from '../content/realStory'
import { finishStory, openStory, reachPage, type Progress } from '../progress/progress'
import { Bookshelf } from './Bookshelf'

const empty: Progress = { stories: {} }

test('shows how many stories have been read', () => {
  const { rerender } = render(<Bookshelf stories={stories} progress={empty} onOpen={() => {}} />)
  expect(screen.getByText('已读 0 本')).toBeInTheDocument()
  const progress = finishStory(openStory(empty, realStory.id, 1), realStory.id)
  rerender(<Bookshelf stories={stories} progress={progress} onOpen={() => {}} />)
  expect(screen.getByText('已读 1 本')).toBeInTheDocument()
})

test('lists every story under its volume', () => {
  render(<Bookshelf stories={stories} progress={empty} onOpen={() => {}} />)
  expect(screen.getByRole('heading', { name: '人教版 三年级 上册' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '人教版 三年级 下册' })).toBeInTheDocument()
  for (const story of stories) {
    expect(screen.getByRole('button', { name: new RegExp(story.title) })).toBeInTheDocument()
  }
})

test('marks the fixtures and leaves the real story unmarked', () => {
  render(<Bookshelf stories={stories} progress={empty} onOpen={() => {}} />)
  expect(screen.getAllByText('示例')).toHaveLength(6)
  expect(screen.getByRole('button', { name: /Brush Your Teeth/ })).not.toHaveTextContent('示例')
})

test('opens the story whose cover was tapped', async () => {
  const onOpen = vi.fn()
  render(<Bookshelf stories={stories} progress={empty} onOpen={onOpen} />)
  await userEvent.click(screen.getByRole('button', { name: /Brush Your Teeth/ }))
  expect(onOpen).toHaveBeenCalledWith(realStory.id)
})

test('has no keep-reading card before anything is opened', () => {
  render(<Bookshelf stories={stories} progress={empty} onOpen={() => {}} />)
  expect(screen.queryByRole('button', { name: '继续读' })).not.toBeInTheDocument()
})

test('the keep-reading card resumes the most recent unfinished story', async () => {
  const onOpen = vi.fn()
  let progress = openStory(empty, realStory.id, 1)
  progress = reachPage(progress, realStory.id, 3)
  render(<Bookshelf stories={stories} progress={progress} onOpen={onOpen} />)
  expect(screen.getByText('读到第 4 页，共 8 页')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '继续读' }))
  expect(onOpen).toHaveBeenCalledWith(realStory.id)
})

test('a finished story leaves the keep-reading card', () => {
  const progress = finishStory(openStory(empty, realStory.id, 1), realStory.id)
  render(<Bookshelf stories={stories} progress={progress} onOpen={() => {}} />)
  expect(screen.queryByRole('button', { name: '继续读' })).not.toBeInTheDocument()
})
```

- [ ] **Step 2: Run the test and see it fail**

Run: `npx vitest run src/screens/Bookshelf.test.tsx`
Expected: FAIL — it cannot resolve `./Bookshelf`.

- [ ] **Step 3: Implement `frontend/src/screens/Bookshelf.tsx` and its styles**

Per the Behaviour block. The cover picture's alt text is the story title.

- [ ] **Step 4: Run the tests**

Run: `npx vitest run src/screens/Bookshelf.test.tsx` — PASS.
Run: `npx tsc --noEmit` — no output.

- [ ] **Step 5: Commit**

```bash
git add frontend/src
git commit -m "feat: add the bookshelf"
```

---

### Task 9: The word sheet

**Files:**
- Create: `frontend/src/components/WordSheet.tsx`, `frontend/src/components/WordSheet.test.tsx`
- Modify: `frontend/src/styles.css` (append a `/* Word sheet */` block)

**Interfaces:**
- Consumes: `WordEntry` from `../types`; `Clip`, `usePlayer` from `../audio/usePlayer`; `AudioLike` from `../audio/audioLike`.
- Produces:

```tsx
export interface WordSheetProps {
  word: string          // as written on the page
  entry: WordEntry | null
  clip: Clip | null     // where the word is spoken; null when there is no audio
  onClose(): void
  audio?: AudioLike
}
```

**Behaviour.** A backdrop covering the screen and, above it, a sheet with `role="dialog"` labelled by the word. The sheet shows the word, then the phonetic spelling, the Chinese meaning and the bridge line when the entry has them, and a `再听一遍` button when there is a clip. The word is spoken the moment the sheet opens, and again on every press of the button. Tapping the backdrop calls `onClose`. Stopping playback on unmount is the player's job.

- [ ] **Step 1: Write the failing test**

`frontend/src/components/WordSheet.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { realStory } from '../content/realStory'
import { createFakeAudio } from '../test/fakeAudio'
import { WordSheet } from './WordSheet'

const toothbrush = realStory.words.find((entry) => entry.word === 'toothbrush')!
const clip = { url: 'page-01.mp3', from: 1.2, to: 2.2 }

test('shows the word, its sound, its meaning and the bridge line', () => {
  render(<WordSheet word="toothbrush" entry={toothbrush} clip={clip} onClose={() => {}} audio={createFakeAudio()} />)
  expect(screen.getByRole('dialog', { name: 'toothbrush' })).toBeInTheDocument()
  expect(screen.getByText(toothbrush.phonetic)).toBeInTheDocument()
  expect(screen.getByText('牙刷')).toBeInTheDocument()
  expect(screen.getByText(toothbrush.hintZh!)).toBeInTheDocument()
})

test('speaks the word as it opens, and again on request', async () => {
  const audio = createFakeAudio()
  render(<WordSheet word="toothbrush" entry={toothbrush} clip={clip} onClose={() => {}} audio={audio} />)
  expect(audio.src).toBe('page-01.mp3')
  expect(audio.currentTime).toBe(1.2)
  await userEvent.click(screen.getByRole('button', { name: '再听一遍' }))
  expect(audio.playCount).toBe(2)
})

test('tapping outside closes it', async () => {
  const onClose = vi.fn()
  render(<WordSheet word="toothbrush" entry={toothbrush} clip={clip} onClose={onClose} audio={createFakeAudio()} />)
  await userEvent.click(screen.getByTestId('sheet-backdrop'))
  expect(onClose).toHaveBeenCalledOnce()
})

test('a word with no entry shows only itself', () => {
  render(<WordSheet word="zzz" entry={null} clip={clip} onClose={() => {}} audio={createFakeAudio()} />)
  expect(screen.getByRole('dialog', { name: 'zzz' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '再听一遍' })).toBeInTheDocument()
})

test('a word with no audio has no speaker', () => {
  render(<WordSheet word="toothbrush" entry={toothbrush} clip={null} onClose={() => {}} audio={createFakeAudio()} />)
  expect(screen.queryByRole('button', { name: '再听一遍' })).not.toBeInTheDocument()
})
```

- [ ] **Step 2: Run the test and see it fail**

Run: `npx vitest run src/components/WordSheet.test.tsx`
Expected: FAIL — it cannot resolve `./WordSheet`.

- [ ] **Step 3: Implement `frontend/src/components/WordSheet.tsx` and its styles**

Per the Behaviour block. The backdrop carries `data-testid="sheet-backdrop"`.

- [ ] **Step 4: Run the tests**

Run: `npx vitest run src/components/WordSheet.test.tsx` — PASS.
Run: `npx tsc --noEmit` — no output.

- [ ] **Step 5: Commit**

```bash
git add frontend/src
git commit -m "feat: add the word sheet"
```

---

### Task 10: The reader

**Files:**
- Create: `frontend/src/screens/Reader.tsx`, `frontend/src/screens/Reader.test.tsx`
- Modify: `frontend/src/styles.css` (append a `/* Reader */` block)

**Interfaces:**
- Consumes: `Story`, `Page` from `../types`; `findWordEntry`, `layoutWords`, `wordIndexAt`, `DisplayWord` from `../content/words`; `usePlayer` from `../audio/usePlayer`; `AudioLike` from `../audio/audioLike`; `Picture`, `StoryText`, `WordSheet`.
- Produces:

```tsx
export interface ReaderProps {
  story: Story
  initialPage: number
  onPageChange(pageIndex: number): void
  onFinish(): void
  onExit(): void
  audio?: AudioLike
}
```

**Behaviour.**
- Top bar: a back button (`返回书架`), the story title, and `{n} / {total}`.
- The picture, with the page's text as its alt text.
- The sentence or two below it, with the word being read marked.
- A bottom bar with previous and next buttons (`上一页`, `下一页`) and, when the page has audio, a play button (`播放` / `暂停`). Pressing play starts the page's clip from the beginning.
- Turning to another page stops playback. Previous on the first page does nothing. Next on the last page calls `onFinish()` and stays put.
- Swiping turns the page too: a drag whose horizontal distance is more than 60px and greater than its vertical distance. Right-to-left goes forward, left-to-right goes back, with the same rules at the ends.
- Tapping a word stops playback and opens the word sheet for it, with the clip of that word's span. The reader hands its audio element to the sheet, so the sheet speaks from the same clip. Closing the sheet returns to the page, and the play button starts the page again from the beginning.
- The reader opens on the page it was given, clamped to the pages the story has: a starting index past the end opens the last page, and one below zero opens the first.

- [ ] **Step 1: Write the failing test**

`frontend/src/screens/Reader.test.tsx`:

```tsx
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { realStory } from '../content/realStory'
import type { Story } from '../types'
import { createFakeAudio } from '../test/fakeAudio'
import { Reader } from './Reader'

const noop = () => {}

function swipe(distanceX: number, distanceY = 0) {
  const area = screen.getByTestId('reader-page')
  fireEvent.pointerDown(area, { clientX: 200, clientY: 200 })
  fireEvent.pointerUp(area, { clientX: 200 - distanceX, clientY: 200 - distanceY })
}

test('opens on the page it was given', () => {
  render(<Reader story={realStory} initialPage={3} onPageChange={noop} onFinish={noop} onExit={noop} audio={createFakeAudio()} />)
  expect(screen.getByText('4 / 8')).toBeInTheDocument()
  expect(screen.getByTestId('reader-page')).toHaveTextContent('Mom buys a red toothbrush.')
})

test('plays the page and marks the word being read', async () => {
  const audio = createFakeAudio()
  render(<Reader story={realStory} initialPage={0} onPageChange={noop} onFinish={noop} onExit={noop} audio={audio} />)
  await userEvent.click(screen.getByRole('button', { name: '播放' }))
  expect(audio.src).toBe(realStory.pages[0].audioUrl)
  audio.setTime(realStory.pages[0].words[2].start + 0.05)
  await waitFor(() => expect(screen.getByRole('button', { name: 'a' })).toHaveAttribute('aria-current', 'true'))
})

test('turns the page and reports it', async () => {
  const onPageChange = vi.fn()
  render(<Reader story={realStory} initialPage={0} onPageChange={onPageChange} onFinish={noop} onExit={noop} audio={createFakeAudio()} />)
  await userEvent.click(screen.getByRole('button', { name: '下一页' }))
  expect(screen.getByText('2 / 8')).toBeInTheDocument()
  expect(onPageChange).toHaveBeenCalledWith(1)
})

test('does not turn back past the first page', async () => {
  const onPageChange = vi.fn()
  render(<Reader story={realStory} initialPage={0} onPageChange={onPageChange} onFinish={noop} onExit={noop} audio={createFakeAudio()} />)
  await userEvent.click(screen.getByRole('button', { name: '上一页' }))
  swipe(-120)
  expect(screen.getByText('1 / 8')).toBeInTheDocument()
  expect(onPageChange).not.toHaveBeenCalled()
})

test('finishes after the last page', async () => {
  const onFinish = vi.fn()
  render(<Reader story={realStory} initialPage={7} onPageChange={noop} onFinish={onFinish} onExit={noop} audio={createFakeAudio()} />)
  await userEvent.click(screen.getByRole('button', { name: '下一页' }))
  expect(onFinish).toHaveBeenCalledOnce()
  expect(screen.getByText('8 / 8')).toBeInTheDocument()
})

test('a swipe turns the page, a short or diagonal drag does not', () => {
  const onPageChange = vi.fn()
  render(<Reader story={realStory} initialPage={0} onPageChange={onPageChange} onFinish={noop} onExit={noop} audio={createFakeAudio()} />)
  swipe(30)
  swipe(120, 200)
  expect(onPageChange).not.toHaveBeenCalled()
  swipe(120)
  expect(onPageChange).toHaveBeenCalledWith(1)
})

test('a page without audio has no play button and plain text', () => {
  const partial: Story = {
    ...realStory,
    pages: realStory.pages.map((page, index) => (index === 1 ? { ...page, audioUrl: null, words: [] } : page)),
  }
  render(<Reader story={partial} initialPage={1} onPageChange={noop} onFinish={noop} onExit={noop} audio={createFakeAudio()} />)
  expect(screen.queryByRole('button', { name: '播放' })).not.toBeInTheDocument()
  expect(screen.getByText('Every night, Tom brushes his teeth.')).toBeInTheDocument()
})

test('tapping a word stops the page and opens its meaning', async () => {
  const audio = createFakeAudio()
  render(<Reader story={realStory} initialPage={0} onPageChange={noop} onFinish={noop} onExit={noop} audio={audio} />)
  await userEvent.click(screen.getByRole('button', { name: '播放' }))
  await userEvent.click(screen.getByRole('button', { name: 'toothbrush' }))
  expect(screen.getByRole('button', { name: '播放' })).toBeInTheDocument()
  expect(screen.getByRole('dialog', { name: 'toothbrush' })).toBeInTheDocument()
  expect(screen.getByText('牙刷')).toBeInTheDocument()
})

test('closing the sheet returns to the page', async () => {
  render(<Reader story={realStory} initialPage={0} onPageChange={noop} onFinish={noop} onExit={noop} audio={createFakeAudio()} />)
  await userEvent.click(screen.getByRole('button', { name: 'toothbrush' }))
  await userEvent.click(screen.getByTestId('sheet-backdrop'))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('the back button leaves the reader', async () => {
  const onExit = vi.fn()
  render(<Reader story={realStory} initialPage={0} onPageChange={noop} onFinish={noop} onExit={onExit} audio={createFakeAudio()} />)
  await userEvent.click(screen.getByRole('button', { name: '返回书架' }))
  expect(onExit).toHaveBeenCalledOnce()
})

test('opens on the last page when the page it was given is past the end', () => {
  render(<Reader story={realStory} initialPage={99} onPageChange={noop} onFinish={noop} onExit={noop} audio={createFakeAudio()} />)
  expect(screen.getByText('8 / 8')).toBeInTheDocument()
})
```

If jsdom does not build a `PointerEvent` with `clientX`, dispatch `new MouseEvent('pointerdown', { clientX: 200, clientY: 200, bubbles: true })` instead — the handler only reads those two coordinates.

- [ ] **Step 2: Run the test and see it fail**

Run: `npx vitest run src/screens/Reader.test.tsx`
Expected: FAIL — it cannot resolve `./Reader`.

- [ ] **Step 3: Implement `frontend/src/screens/Reader.tsx` and its styles**

Per the Behaviour block. The swipe handlers sit on an element carrying `data-testid="reader-page"` that wraps the picture and the text.

- [ ] **Step 4: Run the tests**

Run: `npx vitest run src/screens/Reader.test.tsx` — PASS.
Run: `npx tsc --noEmit` — no output.

- [ ] **Step 5: Commit**

```bash
git add frontend/src
git commit -m "feat: add the reader"
```

---

### Task 11: The finish screen

**Files:**
- Create: `frontend/src/screens/Finish.tsx`, `frontend/src/screens/Finish.test.tsx`
- Modify: `frontend/src/styles.css` (append a `/* Finish */` block)

**Interfaces:**
- Consumes: `Story` from `../types`; `findSpokenWord` from `../content/words`; `hasCompleteAudio` from `../content/library`; `usePlayer` from `../audio/usePlayer`; `AudioLike` from `../audio/audioLike`.
- Produces:

```tsx
export interface FinishProps {
  story: Story
  finishedCount: number
  onBackToShelf(): void
  onWholeStory(): void
  audio?: AudioLike
}
```

**Behaviour.** `读完啦！` and the story title; `已读 {n} 本`; under `新单词`, one row per word in `story.words` whose `kind` is `extension` — the word, its phonetic spelling, its Chinese meaning, its bridge line, and a speaker button labelled `听 {word}` that plays that word's span from the page where it is spoken. A story with no extension words shows no list. `全文跟读` appears only when `hasCompleteAudio(story)`; `回书架` always does.

- [ ] **Step 1: Write the failing test**

`frontend/src/screens/Finish.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { stories } from '../content/library'
import { realStory } from '../content/realStory'
import { findSpokenWord } from '../content/words'
import { createFakeAudio } from '../test/fakeAudio'
import { Finish } from './Finish'

const fixture = stories.find((story) => story.fixture)!

test('celebrates and counts the story', () => {
  render(<Finish story={realStory} finishedCount={1} onBackToShelf={() => {}} onWholeStory={() => {}} audio={createFakeAudio()} />)
  expect(screen.getByRole('heading', { name: '读完啦！' })).toBeInTheDocument()
  expect(screen.getByText('已读 1 本')).toBeInTheDocument()
})

test('lists the new words with their meanings', () => {
  render(<Finish story={realStory} finishedCount={1} onBackToShelf={() => {}} onWholeStory={() => {}} audio={createFakeAudio()} />)
  expect(screen.getByRole('heading', { name: '新单词' })).toBeInTheDocument()
  expect(screen.getByText('toothbrush')).toBeInTheDocument()
  expect(screen.getByText('牙膏')).toBeInTheDocument()
  expect(screen.getAllByRole('button', { name: /^听 / })).toHaveLength(2)
})

test('a speaker plays the word from the page it is spoken on', async () => {
  const audio = createFakeAudio()
  render(<Finish story={realStory} finishedCount={1} onBackToShelf={() => {}} onWholeStory={() => {}} audio={audio} />)
  await userEvent.click(screen.getByRole('button', { name: '听 toothpaste' }))
  const spoken = findSpokenWord(realStory, 'toothpaste')!
  expect(audio.src).toBe(spoken.audioUrl)
  expect(audio.currentTime).toBe(spoken.start)
})

test('offers the whole story only when every page has audio', () => {
  const { rerender } = render(<Finish story={realStory} finishedCount={1} onBackToShelf={() => {}} onWholeStory={() => {}} audio={createFakeAudio()} />)
  expect(screen.getByRole('button', { name: '全文跟读' })).toBeInTheDocument()
  rerender(<Finish story={fixture} finishedCount={1} onBackToShelf={() => {}} onWholeStory={() => {}} audio={createFakeAudio()} />)
  expect(screen.queryByRole('button', { name: '全文跟读' })).not.toBeInTheDocument()
})

test('a story with no new words shows no list', () => {
  render(<Finish story={fixture} finishedCount={1} onBackToShelf={() => {}} onWholeStory={() => {}} audio={createFakeAudio()} />)
  expect(screen.queryByRole('heading', { name: '新单词' })).not.toBeInTheDocument()
})

test('the buttons lead on', async () => {
  const onBackToShelf = vi.fn()
  const onWholeStory = vi.fn()
  render(<Finish story={realStory} finishedCount={1} onBackToShelf={onBackToShelf} onWholeStory={onWholeStory} audio={createFakeAudio()} />)
  await userEvent.click(screen.getByRole('button', { name: '全文跟读' }))
  expect(onWholeStory).toHaveBeenCalledOnce()
  await userEvent.click(screen.getByRole('button', { name: '回书架' }))
  expect(onBackToShelf).toHaveBeenCalledOnce()
})
```

- [ ] **Step 2: Run the test and see it fail**

Run: `npx vitest run src/screens/Finish.test.tsx`
Expected: FAIL — it cannot resolve `./Finish`.

- [ ] **Step 3: Implement `frontend/src/screens/Finish.tsx` and its styles**

Per the Behaviour block.

- [ ] **Step 4: Run the tests**

Run: `npx vitest run src/screens/Finish.test.tsx` — PASS.
Run: `npx tsc --noEmit` — no output.

- [ ] **Step 5: Commit**

```bash
git add frontend/src
git commit -m "feat: add the finish screen"
```

---

### Task 12: The whole story

**Files:**
- Create: `frontend/src/screens/WholeStory.tsx`, `frontend/src/screens/WholeStory.test.tsx`
- Modify: `frontend/src/styles.css` (append a `/* Whole story */` block); `frontend/src/audio/usePlayer.ts` and `frontend/src/audio/usePlayer.test.ts` (the loaded clip is remembered per audio element, not per hook)

**Interfaces:**
- Consumes: `Story` from `../types`; `findWordEntry`, `layoutWords`, `wordIndexAt`, `DisplayWord` from `../content/words`; `usePlayer` from `../audio/usePlayer`; `AudioLike` from `../audio/audioLike`; `StoryText`, `WordSheet`.
- Produces:

```tsx
export interface WholeStoryProps {
  story: Story
  onClose(): void
  audio?: AudioLike
}
```

**Behaviour.** A header with `{title} · 全文` and a close button (`关闭`). Every page's text stacked in order, no pictures: each page sits in a wrapper carrying `data-testid="whole-page-{index}"`, and the wrapper of the page being read carries `aria-current="true"` and is scrolled into view. A bottom bar with `{n} / {total}` and one button (`播放全文` / `暂停`) that plays every page's clip in turn without stopping, from the first page to the last, marking the word being read. Tapping a word stops playback and opens its sheet, speaking from the same audio element; closing the sheet does not resume. Two players share one element, so the player keeps its record of an element per element, not per hook: which clip the element has loaded, and which player started it. After the sheet has spoken a word from another page, pressing play again loads the clip the screen asks for; and only the player that started the clip an element has loaded moves on when that element ends, so a screen's queue cannot start again while its sheet is speaking.

- [ ] **Step 1: Write the failing test**

`frontend/src/screens/WholeStory.test.tsx`:

```tsx
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import { realStory } from '../content/realStory'
import { createFakeAudio } from '../test/fakeAudio'
import { WholeStory } from './WholeStory'

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn()
})

test('stacks every sentence and no pictures', () => {
  render(<WholeStory story={realStory} onClose={() => {}} audio={createFakeAudio()} />)
  for (const [index, page] of realStory.pages.entries()) {
    expect(screen.getByTestId(`whole-page-${index}`)).toHaveTextContent(page.text)
  }
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
})

test('plays from the first page and carries on without stopping', async () => {
  const audio = createFakeAudio()
  render(<WholeStory story={realStory} onClose={() => {}} audio={audio} />)
  await userEvent.click(screen.getByRole('button', { name: '播放全文' }))
  expect(audio.src).toBe(realStory.pages[0].audioUrl)
  expect(screen.getByText('1 / 8')).toBeInTheDocument()
  audio.finish()
  await waitFor(() => expect(audio.src).toBe(realStory.pages[1].audioUrl))
  expect(screen.getByText('2 / 8')).toBeInTheDocument()
  expect(audio.paused).toBe(false)
})

test('marks the sentence and the word being read', async () => {
  const audio = createFakeAudio()
  render(<WholeStory story={realStory} onClose={() => {}} audio={audio} />)
  await userEvent.click(screen.getByRole('button', { name: '播放全文' }))
  audio.setTime(realStory.pages[0].words[4].start + 0.05)
  const first = screen.getByTestId('whole-page-0')
  await waitFor(() => expect(within(first).getByRole('button', { name: 'toothbrush' })).toHaveAttribute('aria-current', 'true'))
  expect(first).toHaveAttribute('aria-current', 'true')
})

test('stops at the end of the last page', async () => {
  const audio = createFakeAudio()
  render(<WholeStory story={realStory} onClose={() => {}} audio={audio} />)
  await userEvent.click(screen.getByRole('button', { name: '播放全文' }))
  for (let index = 1; index < realStory.pages.length; index += 1) {
    audio.finish()
    await waitFor(() => expect(audio.src).toBe(realStory.pages[index].audioUrl))
  }
  audio.finish()
  await waitFor(() => expect(screen.getByRole('button', { name: '播放全文' })).toBeInTheDocument())
})

test('tapping a word stops the story and opens its meaning', async () => {
  const audio = createFakeAudio()
  render(<WholeStory story={realStory} onClose={() => {}} audio={audio} />)
  await userEvent.click(screen.getByRole('button', { name: '播放全文' }))
  await userEvent.click(within(screen.getByTestId('whole-page-6')).getByRole('button', { name: 'toothpaste' }))
  expect(screen.getByRole('button', { name: '播放全文' })).toBeInTheDocument()
  expect(screen.getByRole('dialog', { name: 'toothpaste' })).toBeInTheDocument()
})

test('closing leaves the screen', async () => {
  const onClose = vi.fn()
  render(<WholeStory story={realStory} onClose={onClose} audio={createFakeAudio()} />)
  await userEvent.click(screen.getByRole('button', { name: '关闭' }))
  expect(onClose).toHaveBeenCalledOnce()
})

test('the story stays stopped when the tapped word ends', async () => {
  const audio = createFakeAudio()
  render(<WholeStory story={realStory} onClose={() => {}} audio={audio} />)
  await userEvent.click(screen.getByRole('button', { name: '播放全文' }))
  await userEvent.click(within(screen.getByTestId('whole-page-6')).getByRole('button', { name: 'toothpaste' }))
  expect(audio.src).toBe(realStory.pages[6].audioUrl)
  await act(async () => {
    audio.finish()
  })
  expect(audio.src).toBe(realStory.pages[6].audioUrl)
  expect(screen.getByRole('button', { name: '播放全文' })).toBeInTheDocument()
})

test('playing again after a word starts from the first page', async () => {
  const audio = createFakeAudio()
  render(<WholeStory story={realStory} onClose={() => {}} audio={audio} />)
  await userEvent.click(screen.getByRole('button', { name: '播放全文' }))
  await userEvent.click(within(screen.getByTestId('whole-page-6')).getByRole('button', { name: 'toothpaste' }))
  await userEvent.click(screen.getByTestId('sheet-backdrop'))
  await userEvent.click(screen.getByRole('button', { name: '播放全文' }))
  expect(audio.src).toBe(realStory.pages[0].audioUrl)
})
```

Several words appear on more than one page, so a word is always looked up inside its own page wrapper.

- [ ] **Step 2: Run the test and see it fail**

Run: `npx vitest run src/screens/WholeStory.test.tsx`
Expected: FAIL — it cannot resolve `./WholeStory`.

- [ ] **Step 3: Implement `frontend/src/screens/WholeStory.tsx` and its styles**

Per the Behaviour block. Scroll the active page wrapper into view with `scrollIntoView?.({ block: 'center' })` — jsdom has no such method, which is why the test installs one.

- [ ] **Step 4: Run the tests**

Run: `npx vitest run src/screens/WholeStory.test.tsx` — PASS.
Run: `npx tsc --noEmit` — no output.

- [ ] **Step 5: Commit**

```bash
git add frontend/src
git commit -m "feat: add the whole-story screen"
```

---

### Task 13: Wire the screens together and walk through in Chrome

**Files:**
- Modify: `frontend/src/App.tsx`
- Create: `frontend/src/App.test.tsx`
- Modify: `frontend/src/styles.css` (the shared shell: the centred column, the top bar, the bottom bar)

**Interfaces:**
- Consumes: `stories`, `storyById` from `./content/library`; `loadProgress`, `saveProgress`, `openStory`, `reachPage`, `finishStory`, `pageReached`, `finishedCount` from `./progress/progress`; `Bookshelf`, `Reader`, `Finish`, `WholeStory`.
- Produces: `App`, which holds the current screen and the progress, and saves progress on every change.

**Behaviour.** The app starts on the shelf. Opening a story stamps it as opened and shows the reader at the page the child reached — or at the first page when the story is already finished, because a story read again starts from the beginning. Every page turn is recorded. Turning past the last page marks the story finished and shows the finish screen with the new count. From there `回书架` goes to the shelf, `全文跟读` goes to the whole story, and closing the whole story returns to the finish screen. The reader's back button returns to the shelf. No screen is reachable except through these moves.

- [ ] **Step 1: Write the failing test**

`frontend/src/App.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test } from 'vitest'
import { App } from './App'
import { realStory } from './content/realStory'

beforeEach(() => localStorage.clear())

async function openTheStory() {
  await userEvent.click(screen.getByRole('button', { name: /Brush Your Teeth/ }))
}

async function readToTheEnd() {
  for (let index = 0; index < realStory.pages.length; index += 1) {
    await userEvent.click(screen.getByRole('button', { name: '下一页' }))
  }
}

test('starts on the shelf with nothing read', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: '我的书架' })).toBeInTheDocument()
  expect(screen.getByText('已读 0 本')).toBeInTheDocument()
})

test('opening a story shows the reader, and the shelf then offers to keep reading', async () => {
  render(<App />)
  await openTheStory()
  expect(screen.getByText('1 / 8')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '返回书架' }))
  expect(screen.getByRole('button', { name: '继续读' })).toBeInTheDocument()
})

test('resumes at the page the child reached', async () => {
  render(<App />)
  await openTheStory()
  await userEvent.click(screen.getByRole('button', { name: '下一页' }))
  await userEvent.click(screen.getByRole('button', { name: '下一页' }))
  await userEvent.click(screen.getByRole('button', { name: '返回书架' }))
  await userEvent.click(screen.getByRole('button', { name: '继续读' }))
  expect(screen.getByText('3 / 8')).toBeInTheDocument()
})

test('finishing raises the count once, however often the story is read', async () => {
  render(<App />)
  await openTheStory()
  await readToTheEnd()
  expect(screen.getByRole('heading', { name: '读完啦！' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '回书架' }))
  expect(screen.getByText('已读 1 本')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '继续读' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /Brush Your Teeth/ }))
  await readToTheEnd()
  await userEvent.click(screen.getByRole('button', { name: '回书架' }))
  expect(screen.getByText('已读 1 本')).toBeInTheDocument()
})

test('the whole story opens from the finish screen and closes back to it', async () => {
  render(<App />)
  await openTheStory()
  await readToTheEnd()
  await userEvent.click(screen.getByRole('button', { name: '全文跟读' }))
  expect(screen.getByText('Brush Your Teeth · 全文')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '关闭' }))
  expect(screen.getByRole('heading', { name: '读完啦！' })).toBeInTheDocument()
})

test('progress is still there after the app is opened again', async () => {
  const { unmount } = render(<App />)
  await openTheStory()
  await userEvent.click(screen.getByRole('button', { name: '下一页' }))
  unmount()
  render(<App />)
  expect(screen.getByText('读到第 2 页，共 8 页')).toBeInTheDocument()
})
```

- [ ] **Step 2: Run the test and see it fail**

Run: `npx vitest run src/App.test.tsx`
Expected: FAIL — the screens are not wired.

- [ ] **Step 3: Implement `frontend/src/App.tsx` and the shell styles**

Per the Behaviour block. The screen is a small union of `{ name: 'shelf' }`, `{ name: 'reader', storyId }`, `{ name: 'finish', storyId }` and `{ name: 'whole', storyId }`.

- [ ] **Step 4: Run the whole suite**

Run: `npm test` — every test passes.
Run: `npx tsc --noEmit` — no output.
Run: `npx vite build` — succeeds.

- [ ] **Step 5: Walk through it in Chrome**

Run `npm run dev` and open the printed URL. Check each of these, and fix anything that is wrong before moving on:

- The shelf shows two volumes, seven stories, `已读 0 本`, and no keep-reading card. Fixtures carry `示例`.
- The real story opens on page 1. Its picture is there; the sentence below reads in large type.
- Play: the word being read lights up. Pause works. A page with no picture shows the placeholder.
- Tapping `toothbrush` speaks it and opens the sheet with its sound, meaning and bridge line. Tapping outside closes it.
- Swiping left and right turns pages; swiping right on page 1 does nothing.
- After the last page the finish screen shows the two new words with speakers, and `已读 1 本`.
- `全文跟读` opens the whole story; `播放全文` plays it without stopping, the view following the sentence; tapping a word still opens the sheet.
- Back on the shelf, the count is 1 and there is no keep-reading card.
- A fixture story opens, reads as plain text with no play button, and offers no whole story on its finish screen.
- On a wide window the reading column stays centred and phone-shaped.
- The browser console shows no errors.

- [ ] **Step 6: Commit**

```bash
git add frontend/src
git commit -m "feat: wire the kid page together"
```
