# Kids' English Reading & Listening App — Requirements

## 1. Product Vision
* **Core Goal:** Help children (such as a child learning English in China) review the vocabulary in their school textbook and gently meet a small number of new words.
* **Zero-Burden Rule:** No extra homework pressure, no forced quizzes, no negative error states.
* **Two surfaces, and they never mix:**
  * **Kid page** — bookshelf, read, listen, tap a word, see how many stories have been read.
  * **Developer management page** — word lists, story generation, review, publish.
* **Parents have no role in the product.** They do not supply word lists, generate stories, choose extension words, or review content. All content is produced and curated by whoever runs the project.
* **Dual Value:** Useful for a child's daily reading, and a practical end-to-end open-source full-stack project on GitHub.

---

## 2. Content Model
* A **course** is one volume of a school textbook, identified by **publishing house + grade level + term** (for example, 人教版 · 三年级 · 上册). A course owns its units, its word list, and its stories. Courses exist for the developer: they decide which vocabulary a story is built from.
* **Word lists are cumulative.** A story written for a course may use every word from that publisher's earlier courses as well as its own — a 五年级 story is built on 一年级 through 五年级 vocabulary, not 五年级 alone. Each course therefore carries a `sequence` within its publisher, and "lower grade" means a smaller sequence.
* **The bookshelf is neither filtered nor gated.** A child may open and read any published story, in any order, out of interest. There is no level, no unlock, and no moving a child from one course to the next.
* **Content is a shared library.** Stories and word lists belong to a course, not to a child. Only progress is per child.
* **One child per device.** No profile selection. A learner row is created automatically on first launch and its id is kept on the device, so progress survives reloads without asking the child anything.
* **Consequence, accepted deliberately:** because nothing is gated, a younger child may still open a higher-grade story and meet words from grades they have not reached. Cumulative word lists make that rare rather than impossible. Each cover shows its grade and volume, and the shelf is ordered by course and unit, so choosing something at the right level is easy without being enforced.

---

## 3. Vocabulary Rules
* **Allowed words for a story:** every word in the word lists of the story's course *and all earlier courses from the same publisher*, plus the glue-word list, plus the extension words chosen for that story.
* **Extension words are proposed by the AI**, one step beyond the course's current vocabulary, drawn from two families:
  * *Thematic neighbours* — knows `apple`, `banana` → extension `pear`.
  * *Collocations and word families* — knows `brush` and `teeth` → extension `toothpaste`.
  * Preference goes to words that share a concept or collocation with something already in the list, so the hint acts as a bridge rather than a bare definition ("you know `brush` and `teeth`; `toothpaste` is what cleans them").
* **Extension words are written into the course's word list when the story is published**, so abandoned drafts leave nothing behind.

---

## 4. Child Safety
The developer is the only reviewer, so the automated layers carry the full weight. A story is invisible to the child until it is published, and publishing is the developer's gate.

**Text**
* The story prompt carries a fixed child-safety block: no violence, no fear, no romance or sexual content, no death, no weapons, no adult themes, no real people or brands, no scary creatures, no profanity.
* A deterministic blocklist check runs on the generated text.

**Pictures**
* The picture prompt carries the same safety block, plus a fixed style string that forbids any text or letters in the image.
* The image provider's own content filters apply — use a provider that has them.
* **Every generated image is checked by a vision model** before the story can be marked ready. This is not optional: with no parent review, it is the only automated picture gate.
* Regenerating a picture runs the same checks again.

**Pictures must match the story**
* One simple moment per page — few attributes, one thing happening. This constrains the story text as much as the picture, and suits a beginning reader.
* A fixed character description is injected into every page prompt of a story, so the same child appears throughout.
* `image_prompt` is editable in the management page, so a wrong picture is one edit away from right rather than a slot machine.
* The picture is never load-bearing: a page must never depend on the illustration to be understood.

---

## 5. PostgreSQL Schema

```sql
-- A school textbook volume: publishing house + grade level + term.
-- sequence orders the volumes within a publisher, so "earlier courses" is a
-- plain comparison rather than a sort on grade_level strings.
CREATE TABLE courses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    publisher VARCHAR(64) NOT NULL,
    grade_level VARCHAR(32) NOT NULL,
    term VARCHAR(16) NOT NULL, -- '上册' | '下册'
    sequence INT NOT NULL,
    title VARCHAR(128) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (publisher, grade_level, term),
    UNIQUE (publisher, sequence)
);

CREATE TABLE units (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title VARCHAR(128) NOT NULL,
    position INT NOT NULL,
    UNIQUE (course_id, position)
);

-- Global dictionary. Phonetics and Chinese meanings are enriched once per word.
CREATE TABLE words (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    word VARCHAR(64) NOT NULL UNIQUE,
    phonetic VARCHAR(64),
    meaning_zh VARCHAR(128)
);

-- A course's vocabulary. 'extension' means a story in this course introduced it.
CREATE TABLE course_words (
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    word_id UUID NOT NULL REFERENCES words(id) ON DELETE CASCADE,
    kind VARCHAR(16) NOT NULL DEFAULT 'studied', -- 'studied' | 'extension'
    PRIMARY KEY (course_id, word_id)
);

-- A word may appear in several units of the same course.
CREATE TABLE unit_words (
    unit_id UUID NOT NULL REFERENCES units(id) ON DELETE CASCADE,
    word_id UUID NOT NULL REFERENCES words(id) ON DELETE CASCADE,
    PRIMARY KEY (unit_id, word_id)
);

CREATE TABLE stories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    unit_id UUID REFERENCES units(id) ON DELETE SET NULL,
    title VARCHAR(160) NOT NULL,
    theme VARCHAR(128),
    cover_image_url TEXT,
    status VARCHAR(24) NOT NULL DEFAULT 'generating', -- 'generating' | 'ready' | 'failed'
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE story_pages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    story_id UUID NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
    page_number INT NOT NULL,
    text_content TEXT NOT NULL,
    image_prompt TEXT,
    image_url TEXT,
    audio_url TEXT,
    tokens_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    UNIQUE (story_id, page_number)
);

-- One row per device, created automatically on first launch. No profile picker.
CREATE TABLE learners (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(64) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Per-child word progress. The word list itself belongs to the course.
CREATE TABLE learner_words (
    learner_id UUID NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
    word_id UUID NOT NULL REFERENCES words(id) ON DELETE CASCADE,
    exposure_count INT NOT NULL DEFAULT 0,
    mastered BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (learner_id, word_id)
);

-- Drives the read counter and resume-where-you-left-off.
CREATE TABLE learner_story_progress (
    learner_id UUID NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
    story_id UUID NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
    last_page INT NOT NULL DEFAULT 1,
    completed_at TIMESTAMPTZ,
    PRIMARY KEY (learner_id, story_id)
);

CREATE TABLE reading_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    learner_id UUID NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
    story_id UUID NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
    event_type VARCHAR(32) NOT NULL, -- 'word_tapped' | 'read_aloud'
    word VARCHAR(64),
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

`stories.vocab_coverage_pct` from the first draft is gone. Vocabulary coverage is computed, not stored: it is derivable from `tokens_json` at read time, and the generation gate is an internal check (see section 7).

---

## 6. API

**Developer management**
* `POST /api/v1/courses` — Create a course (publisher + grade level + term).
* `POST /api/v1/courses/{course_id}/units/import` — Import a unit's word list. Normalize words, enrich missing phonetics and Chinese meanings, upsert into `words`, and link to the course and unit.
* `GET /api/v1/courses/{course_id}/words` — List the course vocabulary, filterable by kind or unit.
* `POST /api/v1/stories/generate` — Create a story in `generating` state (202 Accepted) and queue a background job:
  * Build the allowed-word set: the word lists of this course and every earlier course from the same publisher, plus the glue-word list, plus the extension words chosen for this story.
  * Propose extension words per section 3, capped by the requested maximum.
  * Generate a multi-page story and per-page illustration prompts against that set. When a unit is selected, add a soft target ("try to use at least N words from this unit") that the checker does not enforce.
  * Run the vocabulary gate and the rewrite pass (section 7).
  * Verify that every chosen extension word actually appears in the text — a story that promises 4 new words and delivers 2 has failed.
  * Generate illustrations and audio (with word timestamps), run the safety checks in section 4, store assets in object storage, populate `story_pages` and `tokens_json`, and mark the story `ready`.
* `GET /api/v1/stories/{story_id}/status` — Poll generation status.
* `GET /api/v1/stories?course_id=...` — List stories for the management page.
* `PATCH /api/v1/stories/{story_id}/pages/{page_number}` — Update page text and re-run token, audio, and safety processing.
* `POST /api/v1/stories/{story_id}/pages/{page_number}/regenerate-image` — Regenerate one page's illustration from its (editable) prompt.
* `PATCH /api/v1/stories/{story_id}` — Toggle `is_published`. Publishing writes the story's extension words into `course_words`.

**Kid's bookshelf and passive tracking**
* `POST /api/v1/learners` — Create a learner profile.
* `GET /api/v1/learners/{learner_id}/bookshelf` — Every published story, ordered by course and unit, each with the learner's completion state. No filtering by course.
* `GET /api/v1/learners/{learner_id}/progress` — Stories completed, words met, words mastered.
* `POST /api/v1/learners/{learner_id}/stories/{story_id}/progress` — Update `last_page` as the child reads.
* `POST /api/v1/stories/{story_id}/complete` — Record completion, increment `exposure_count` on the story's extension words, and promote qualifying words to `mastered`.
* `POST /api/v1/learners/{learner_id}/events` — Record `word_tapped` and `read_aloud`.

**Authentication:** none. Single-operator deployment. Add auth before this is ever exposed to the public internet.

---

## 7. Builder Decisions
Settled by the builder, not requiring input. Recorded here so they can be reviewed or overridden.

* **Glue-word list:** a versioned file in the repo (`data/glue_words.txt`), roughly 150–250 function words tuned to the grade — articles, pronouns, forms of `be`, common prepositions and conjunctions, question words, numbers, colours, family words. When the gate rejects a reasonable word, it is added to this file.
* **Inflections:** story text is lemmatized before comparison, so `play` covers `played`, `playing`, `plays`. Irregulars come from the lemmatizer's table. Names (capitalized, not in the dictionary) and numbers are always allowed. Contractions are forbidden — the generator writes `do not`. Multi-word entries such as `ice cream` are matched as phrases.
* **Vocabulary gate:** not a percentage. The rule is that the only words in the story that are neither allowed nor chosen extension words may be names and numbers, and only a handful of distinct ones. One unknown word repeated ten times is one new concept; ten different unknown words are ten. On failure, run at most two targeted rewrite passes; if the story still fails, mark it `failed` and record the offending words so the developer can see why.
* **Providers:** `LLMProvider` (story text) and `MediaProvider` (image, audio) abstractions, each with a mock mode, so local development and end-to-end tests run at zero cost before live generation is invoked.

---

## 8. Open Questions
* **Device identity.** The learner id is kept on the device, but nothing authenticates it. Clearing browser storage silently resets the child's progress — is that acceptable, or should the device register once and keep a token?
* **Mastery promotion.** Tapping a word to hear it is the desired behaviour and cannot count against the child, so is promotion purely an exposure rule — the word appears in N completed stories?
* **Word timestamps.** Which TTS provider supplies word-level timing, and what is the exact shape of `tokens_json` (text, start, end, extension flag)?
* **Enrichment source** for phonetics and Chinese meanings. A bundled open-source dictionary such as ECDICT has both; an API is the alternative.
* **Cost caps.** Image and audio calls cost money per story, and regenerate-image can be clicked repeatedly.
* **Import format.** Accepted paste/CSV columns and normalization rules (lowercasing, punctuation, multi-word entries).
* **Reading experience.** Sentences per page, and where themes come from — a preset list or free text.
* **What re-runs on a page edit** — the vocabulary gate, the audio, the safety checks, or all three.
* **Asset delivery** — presigned URLs or a public bucket. Presigned URLs expire and undermine caching for the bookshelf.
* **Job queue and retry behaviour** for background generation.
