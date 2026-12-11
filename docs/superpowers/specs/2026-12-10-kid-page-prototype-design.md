# Kid Page Prototype — Design

## Intent and why

The repository has a written spec (`requirement.md`) and a backend plan, but no screens. The plan's API shapes were written before anything was drawn, so they encode guesses about what the bookshelf and the reader need.

The decision: build the kid page first, as the real frontend scaffold, driven by sample content, and draw the API contracts from the screens afterwards. This settles the reading experience — an open question in section 8 of the spec — and makes sure the contracts describe what the screens actually use.

## Goals

- A working kid page in a browser: bookshelf, reader, word tap, finish screen.
- Real content behind it: generated pictures and audio for one sample story.
- Screens shaped around the data they need, so the API can be designed from them later.
- Decisions visible and easy to reverse.

## Non-goals

- No backend, no HTTP calls, no database. Data comes from a fixture module.
- No management page.
- No authentication, no profile picker, no onboarding.
- No API contract fields. This document deliberately names no endpoints, field names or JSON shapes.
- No story generation pipeline.

## Anti-goals

Things that would make this a failure even if it works:

- Anything resembling a quiz, a score, or a state the child can lose.
- Locked, gated or levelled content.
- A page that cannot be understood without its illustration.
- Endpoint or field names baked in before the screens are settled.

## Constraints

- React web app, runs in Chrome. Phone-shaped reading column, centred on desktop.
- Chinese for buttons and headings; English for the stories.
- One child per device. Progress is kept on the device; the prototype uses local storage.
- Sample content lives in `sample-content/`: `story.json`, `manifest.json`, `images/`, `audio/`.

## Approaches considered

1. **In-app fixture module (chosen).** The app imports sample content as plain data. One thing to build; a fetch layer is added later without reshaping the screens.
2. **Mock API server.** Rejected: it would mean designing endpoints now, which is the thing being postponed.
3. **Throwaway static screens.** Rejected: the prototype is meant to be kept and grown into the real frontend.

## The screens

**Bookshelf.** A "keep reading" card for the story in progress sits at the top. Below it, covers are grouped under a heading per textbook volume, two to a row, ordered by course and then unit. The header carries the count of stories read. Every published story is present; nothing is filtered or locked.

**Reader.** The picture is on top, one or two short sentences sit below it in large type, and the controls are at the bottom. Pages turn by swiping. Audio starts from the play button, and the word being read is highlighted as it plays.

**Word tap.** A sheet slides up from the bottom with the word, its phonetic spelling, its Chinese meaning, and a button to hear it again. For a word the story is teaching, the sheet also carries one line tying it to words the child already knows. The word is spoken the moment it is tapped; tapping outside closes the sheet.

**Finish.** When the last page is turned, a finish screen shows the new words from that story with their meanings and a speaker each, the read count going up by one, and a button back to the bookshelf.

**Whole story.** A button on the finish screen opens a whole-story screen: every sentence from every page stacked on one screen, with no pictures, and a single play button that plays the story from the first page to the last without stopping. The highlight follows the individual word, as in the reader, and the view follows the sentence being read. Tapping a word still opens its meaning sheet. The point is continuous reading — reading along with the whole story rather than page by page.

## What the screens need from data

Named in plain terms, not as a contract.

**Bookshelf**
- For each published story: its title, cover image, the course it belongs to (publisher, grade level, term), its unit title, how many pages it has, whether this child has finished it, and the page they reached.
- The number of stories this child has finished.
- Which story is currently in progress.

**Reader**
- For each page: the text, the picture, the audio.
- For each word on the page: the word as written, when it is spoken within the page's audio, and whether it is a word the story is teaching.
- For a tapped word: its phonetic spelling, its Chinese meaning, and — when it is a new word — the line tying it to known words.

**Finish**
- The new words from the story, with meaning and bridge line.
- The updated count of finished stories.

**Whole story**
- The story's pages in order, each with its text, audio and word timings. Nothing the reader does not already need.

## Prototype mechanics

- A fixture module reads `sample-content/manifest.json` and the asset files, and exposes the data above to the screens.
- Audio is the real MP3s. Highlighting is driven by the audio's current time against the manifest's word timings.
- Tapping a word plays that word's span from the page's audio clip.
- Progress — last page reached, finished stories, the count — is kept in local storage.
- Pages 5–8 have no picture yet; a neutral placeholder stands in.
- The reader uses one voice: Graceful Lady. There is no voice switch in the interface. The Gentle-voiced man clips stay on disk as a comparison set and are not loaded.
- A story's cover is its first page's picture.
- The shelf is filled out with fabricated fixture stories across two volumes and several units, with placeholder covers and no audio, clearly marked as fixtures. The one real story sits among them. They exist so grouping, ordering and the keep-reading card are exercised.

## Behaviour decided here

These were open after the screens were drawn, and are settled here rather than left to the builder.

- **The keep-reading card shows the most recently opened unfinished story.** A finished story never appears in it. If nothing is in progress, the card is absent and the shelf starts with the first volume.
- **Re-reading a finished story does not raise the count.** The count is the number of distinct stories finished. This matches the completion rule already written into the backend plan.
- **"Most recently opened" needs a timestamp on the child's progress record.** The backend plan's progress table has the last page reached and the completion time, but nothing recording when the story was last opened. That column has to be added when the backend is built.
- **The whole-story screen is reached only from the finish screen**, not from the reader part-way through.
- **Playing the whole story does not change the read count.** It is the same story, read again.
- **The whole-story screen needs every page's audio.** A story whose audio is not complete cannot offer it.

## Relationship to the existing backend plan

`docs/superpowers/plans/2026-12-09-backend-foundation.md` is deferred, not cancelled. Its request and response shapes will be revised once these screens settle what the data is actually used for. The parts of it that are independent of the screens — schema, migrations, word normalisation — stand as written.

## Known gaps

- **Word timings are derived, not measured.** The speech API reports one timing block per request, so word boundaries are spread by word length. Short pages look fine; longer sentences may drift.
- **Character consistency drifts between pictures.** The fixed character description does not hold skin tone steady across pages, and the mother on page 4 does not match her son. This needs a tighter description, a reference image, or both.
- **Four of eight pictures exist.** The image quota ran out on the fifth.
- **Only one story has real content.** The rest of the shelf is fabricated fixtures, so the prototype proves the layout, not the content.

## What's left to the builder

- Navigation between bookshelf and reader.
- The swipe gesture and its edge cases, including swiping past the first and last page.
- Typography, colour and spacing.
- How the fixture module is divided.
- Behaviour when a page has no audio yet.
- Which voice the prototype defaults to.
