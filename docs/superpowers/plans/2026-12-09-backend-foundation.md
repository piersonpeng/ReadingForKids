# Backend Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the FastAPI + PostgreSQL backend that stores courses, word lists, stories, and per-child reading progress, and serves the kid's bookshelf.

**Architecture:** Async FastAPI service over SQLAlchemy 2.0 (asyncpg) with Alembic migrations. Content (courses, units, words, stories) is a shared library owned by courses; only progress is per learner. No LLM or media calls in this plan — story generation is a later plan, and this plan's tests seed stories directly into the database.

**Tech Stack:** Python 3.12, FastAPI, SQLAlchemy 2.0 async + asyncpg, Alembic, pydantic v2 + pydantic-settings, pytest + pytest-asyncio + httpx, PostgreSQL 16 (docker compose).

**Spec:** `requirement.md` at the repository root.

**This is plan 1 of 4.** The spec spans four subsystems, each of which produces working software on its own:

1. **Backend foundation** (this plan) — schema, courses, word import, learners, bookshelf, progress.
2. **Generation pipeline** — LLM and media providers, the vocabulary gate, extension-word selection, safety checks, background jobs, story write APIs, publish.
3. **Kid page** (React) — bookshelf, reader, audio with word highlight, word tap, read counter.
4. **Management page** (React) — courses, word import, story generation, review, publish.

**Deviations from the spec, made here so later plans inherit them:**

- `POST /api/v1/stories/{story_id}/complete` becomes `POST /api/v1/learners/{learner_id}/stories/{story_id}/complete`. Completion is per learner and there is no auth to identify one.
- `tokens_json` shape is pinned now, because completion depends on it:

  ```json
  [{"text": "toothpaste", "lemma": "toothpaste", "start": 1.24, "end": 1.71, "extension": true}]
  ```

  `start`/`end` are seconds and may be null when audio has not been generated. `extension` is true when the token's lemma is an extension word in the story's course.
- The mastery rule is pinned as `exposure_count >= 3` (the spec leaves it open).
- Word enrichment goes through a `DictionaryProvider` protocol with a mock implementation that returns nothing. The real dictionary source is an open question in the spec; this keeps import unblocked.

## Global Constraints

- Python 3.12. All endpoints are mounted under `/api/v1`.
- No authentication anywhere in this plan.
- No LLM, image, or audio provider calls anywhere in this plan. Stories are inserted directly by tests and by later plans.
- Tests run against a real PostgreSQL instance from `docker-compose.yml`, never a mock or an in-memory database.
- Word normalization, applied to every imported word: strip leading/trailing whitespace, collapse internal whitespace to one space, lowercase, strip surrounding punctuation. Drop empty results and duplicates within one payload.
- Re-importing a word that is already in a course must never downgrade its `kind` from `extension` to `studied`.
- Every `story_pages.tokens_json` value is a JSON array of token objects in the shape given above.
- `mastered` flips to true when `exposure_count` reaches 3.

## Review Focus

Inputs and conditions the spec implies but that no task's happy-path test would catch. Each has a test in the task that owns the code.

1. **A word repeated in different spellings inside one import payload** (`"Apple"`, `"apple "`, `"APPLE"`) — must collapse to a single `words` row and a single `unit_words` link, not error or double-link. Task 4.
2. **Re-importing a word that is already an extension word in the course** — `kind` must stay `extension`. Task 4.
3. **Completing the same story twice** — `exposure_count` must not increment a second time and `completed_at` must not be overwritten. Task 7.
4. **Completing a story whose `tokens_json` is an empty array** (audio not yet generated) — must record completion without raising. Task 7.
5. **An unknown `learner_id` or `story_id` in a path** — must return 404, never 500. Tasks 6, 7, 8.

---

### Task 1: Scaffold, configuration, database, health check

**Files:**
- Create: `.gitignore`
- Create: `docker-compose.yml`
- Create: `backend/pyproject.toml`
- Create: `backend/.env.example`
- Create: `backend/app/__init__.py`
- Create: `backend/app/config.py`
- Create: `backend/app/db.py`
- Create: `backend/app/main.py`
- Create: `backend/tests/__init__.py`
- Create: `backend/tests/conftest.py`
- Create: `backend/tests/test_health.py`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `app.config.Settings` with field `database_url: str`, loaded from environment or `backend/.env`.
  - `app.db.Base` — the `DeclarativeBase` every model inherits.
  - `app.db.get_session() -> AsyncGenerator[AsyncSession, None]` — FastAPI dependency.
  - `app.main.app` — the FastAPI instance.
  - `tests.conftest` fixtures: `client` (an `httpx.AsyncClient` bound to `app` with `get_session` overridden to the test session), `db_session` (an `AsyncSession` against the test database).

- [ ] **Step 1: Initialize the repository**

```bash
git init
```

- [ ] **Step 2: Create `.gitignore`**

Ignore `__pycache__/`, `.venv/`, `.env`, `.pytest_cache/`, `node_modules/`, `dist/`.

- [ ] **Step 3: Create `docker-compose.yml`**

One service, `postgres:16-alpine`, database `reading`, user `reading`, password `reading`, port `5432:5432`, a named volume, and a healthcheck using `pg_isready`.

- [ ] **Step 4: Create `backend/pyproject.toml`**

Dependencies: `fastapi>=0.115`, `uvicorn[standard]>=0.32`, `sqlalchemy[asyncio]>=2.0.36`, `asyncpg>=0.30`, `alembic>=1.14`, `pydantic>=2.10`, `pydantic-settings>=2.6`.

Dev dependencies: `pytest>=8.3`, `pytest-asyncio>=0.24`, `httpx>=0.28`.

Pytest config: `asyncio_mode = "auto"`, `testpaths = ["tests"]`.

- [ ] **Step 5: Create `backend/.env.example`**

```
DATABASE_URL=postgresql+asyncpg://reading:reading@localhost:5432/reading
TEST_DATABASE_URL=postgresql+asyncpg://reading:reading@localhost:5432/reading_test
```

- [ ] **Step 6: Implement `app/config.py`, `app/db.py`, `app/main.py`**

`db.py` builds an `AsyncEngine` from `Settings.database_url`, an `async_sessionmaker[AsyncSession]` with `expire_on_commit=False`, and a `get_session` dependency that yields a session and closes it.

`main.py` creates the FastAPI app and mounts `GET /health`, which returns `{"status": "ok"}` after executing `SELECT 1`.

- [ ] **Step 7: Implement `tests/conftest.py`**

A session-scoped fixture runs `alembic upgrade head` against `TEST_DATABASE_URL`. Since Task 1 has no migrations yet, make it a no-op that will start working once Task 2 adds them.

A function-scoped fixture creates a fresh `AsyncEngine` with `NullPool` against `TEST_DATABASE_URL`, disposes it in teardown, and truncates every table in the database after each test with `TRUNCATE ... RESTART IDENTITY CASCADE`.

The `client` fixture overrides `app.dependency_overrides[get_session]` so the app uses the test session.

- [ ] **Step 8: Write the failing test**

```python
# backend/tests/test_health.py
async def test_health_reports_ok(client):
    response = await client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
```

- [ ] **Step 9: Run the test and verify it fails**

```bash
docker compose up -d          # from the repository root
cd backend && uv run pytest tests/test_health.py -v
```

Expected: FAIL — `app.main` or `/health` does not exist yet.

- [ ] **Step 10: Run the test again and verify it passes**

Run: `cd backend && uv run pytest tests/test_health.py -v`
Expected: PASS

- [ ] **Step 11: Commit**

```bash
git add .gitignore docker-compose.yml backend/
git commit -m "feat: scaffold FastAPI backend with Postgres and health check"
```

---

### Task 2: Schema and initial migration

**Files:**
- Create: `backend/alembic.ini`
- Create: `backend/alembic/env.py`
- Create: `backend/alembic/script.py.mako`
- Create: `backend/alembic/versions/0001_initial_schema.py`
- Create: `backend/app/models.py`
- Create: `backend/tests/test_schema.py`

**Interfaces:**
- Consumes: `app.db.Base` from Task 1.
- Produces: SQLAlchemy models `Course`, `Unit`, `Word`, `CourseWord`, `UnitWord`, `Story`, `StoryPage`, `Learner`, `LearnerWord`, `LearnerStoryProgress`, `ReadingEvent` in `app.models`, with the table and column names from the spec's DDL. Later tasks import these by name.

- [ ] **Step 1: Write the failing test**

```python
# backend/tests/test_schema.py
from sqlalchemy import text

EXPECTED_TABLES = {
    "courses", "units", "words", "course_words", "unit_words",
    "stories", "story_pages", "learners", "learner_words",
    "learner_story_progress", "reading_events",
}

async def test_migration_creates_every_table(db_session):
    result = await db_session.execute(
        text("SELECT tablename FROM pg_tables WHERE schemaname = 'public'")
    )
    assert EXPECTED_TABLES <= set(result.scalars().all())

async def test_courses_has_a_sequence_column(db_session):
    result = await db_session.execute(
        text("SELECT column_name FROM information_schema.columns "
             "WHERE table_name = 'courses'")
    )
    assert "sequence" in set(result.scalars().all())
```

- [ ] **Step 2: Run the test and verify it fails**

Run: `cd backend && uv run pytest tests/test_schema.py -v`
Expected: FAIL — no tables exist.

- [ ] **Step 3: Implement `app/models.py`**

One mapped class per table, inheriting `Base`. Column names, types, defaults, foreign keys, and composite primary keys exactly as in the spec's DDL, with two additions already recorded in the spec: `courses.sequence` (INT NOT NULL) and the two unique constraints on `courses`. `tokens_json` uses the PostgreSQL `JSONB` type with a server default of `'[]'::jsonb`.

- [ ] **Step 4: Create the Alembic environment and generate the migration**

```bash
cd backend && uv run alembic init alembic
uv run alembic revision --autogenerate -m "initial schema"
```

Point `alembic/env.py` at `Settings.database_url` and `Base.metadata`. Review the generated file and correct anything that diverges from the spec's DDL — autogenerate does not reliably emit composite primary keys, `ON DELETE SET NULL`, or `gen_random_uuid()` defaults.

- [ ] **Step 5: Rename the migration file to `0001_initial_schema.py`**

- [ ] **Step 6: Run the test and verify it passes**

Run: `cd backend && uv run pytest tests/test_schema.py -v`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add backend/alembic.ini backend/alembic backend/app/models.py backend/tests/test_schema.py
git commit -m "feat: add initial schema and migration"
```

---

### Task 3: Courses API

**Files:**
- Create: `backend/app/schemas/__init__.py`
- Create: `backend/app/schemas/course.py`
- Create: `backend/app/routers/__init__.py`
- Create: `backend/app/routers/courses.py`
- Modify: `backend/app/main.py` (register the router)
- Create: `backend/tests/test_courses.py`

**Interfaces:**
- Consumes: `app.models.Course`, `app.db.get_session`.
- Produces:
  - `app.schemas.course.CourseCreate` — fields `publisher: str`, `grade_level: str`, `term: str`, `sequence: int`, `title: str`.
  - `app.schemas.course.CourseRead` — those fields plus `id: UUID` and `created_at: datetime`.
  - `POST /api/v1/courses` → 201 `CourseRead`; 409 when `(publisher, grade_level, term)` or `(publisher, sequence)` already exists.
  - `GET /api/v1/courses` → 200 `list[CourseRead]`, ordered by `publisher`, then `sequence`.

- [ ] **Step 1: Write the failing tests**

```python
# backend/tests/test_courses.py
COURSE = {
    "publisher": "人教版",
    "grade_level": "三年级",
    "term": "上册",
    "sequence": 5,
    "title": "人教版 三年级 上册",
}

async def test_create_course_echoes_the_request(client):
    response = await client.post("/api/v1/courses", json=COURSE)
    assert response.status_code == 201
    body = response.json()
    assert body["publisher"] == "人教版"
    assert body["sequence"] == 5
    assert "id" in body

async def test_duplicate_volume_is_rejected(client):
    await client.post("/api/v1/courses", json=COURSE)
    response = await client.post("/api/v1/courses", json=COURSE)
    assert response.status_code == 409

async def test_duplicate_sequence_within_a_publisher_is_rejected(client):
    await client.post("/api/v1/courses", json=COURSE)
    other = {**COURSE, "term": "下册", "title": "人教版 三年级 下册"}
    response = await client.post("/api/v1/courses", json=other)
    assert response.status_code == 409

async def test_courses_are_listed_by_publisher_then_sequence(client):
    await client.post("/api/v1/courses", json=COURSE)
    await client.post("/api/v1/courses", json={**COURSE, "sequence": 4,
                                               "grade_level": "二年级",
                                               "title": "人教版 二年级 上册"})
    response = await client.get("/api/v1/courses")
    assert [c["sequence"] for c in response.json()] == [4, 5]
```

- [ ] **Step 2: Run the tests and verify they fail**

Run: `cd backend && uv run pytest tests/test_courses.py -v`
Expected: FAIL — 404 on every route.

- [ ] **Step 3: Implement the schemas and router**

Create the pydantic models and the two endpoints. Catch `IntegrityError` from the insert and translate it to HTTP 409.

- [ ] **Step 4: Register the router in `app/main.py`**

- [ ] **Step 5: Run the tests and verify they pass**

Run: `cd backend && uv run pytest tests/test_courses.py -v`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add backend/app/schemas backend/app/routers backend/app/main.py backend/tests/test_courses.py
git commit -m "feat: add courses API"
```

---

### Task 4: Unit word import with normalization and enrichment

**Files:**
- Create: `backend/app/schemas/word.py`
- Create: `backend/app/providers/__init__.py`
- Create: `backend/app/providers/dictionary.py`
- Create: `backend/app/services/__init__.py`
- Create: `backend/app/services/words.py`
- Create: `backend/app/routers/words.py`
- Modify: `backend/app/main.py` (register the router)
- Create: `backend/tests/helpers.py`
- Create: `backend/tests/test_word_import.py`

**Interfaces:**
- Consumes: `app.models` (Course, Unit, Word, CourseWord, UnitWord), `normalize_word` semantics from Global Constraints.
- Produces:
  - `app.providers.dictionary.DictionaryProvider` — a `Protocol` with `async def lookup(self, word: str) -> WordEntry | None`, where `WordEntry` is a dataclass with `phonetic: str | None` and `meaning_zh: str | None`.
  - `app.providers.dictionary.MockDictionaryProvider` — returns `None` for every word.
  - `app.services.words.normalize_word(raw: str) -> str`
  - `app.services.words.import_unit_words(session, course_id, title, position, raw_words) -> ImportResult`, where `ImportResult` is a dataclass with `unit_id: UUID`, `imported: int`, `created: int`, `skipped: int`.
  - `app.schemas.word.UnitImportRequest` — `title: str`, `position: int`, `words: list[str]`.
  - `app.schemas.word.UnitImportRead` — `unit_id: UUID`, `imported: int`, `created: int`, `skipped: int`.
  - `POST /api/v1/courses/{course_id}/units/import` → 201 `UnitImportRead`; 404 when the course does not exist; 409 when `(course_id, position)` is taken.
  - `tests.helpers.make_course(client, *, sequence=5, grade_level="三年级") -> str` — creates a course and returns its id as a string. Shared by every later test module.

- [ ] **Step 1: Create `backend/tests/helpers.py` with `make_course`**

```python
# backend/tests/helpers.py
async def make_course(client, *, sequence=5, grade_level="三年级"):
    response = await client.post("/api/v1/courses", json={
        "publisher": "人教版", "grade_level": grade_level, "term": "上册",
        "sequence": sequence, "title": f"人教版 {grade_level} 上册"})
    return response.json()["id"]
```

- [ ] **Step 2: Write the failing tests**

```python
# backend/tests/test_word_import.py
from sqlalchemy import text

from tests.helpers import make_course

async def test_import_normalizes_and_deduplicates(client):
    course_id = await make_course(client)
    response = await client.post(
        f"/api/v1/courses/{course_id}/units/import",
        json={"title": "Unit 1", "position": 1,
              "words": ["Apple", "apple ", "APPLE", "  banana  ", "ice cream"]})
    assert response.status_code == 201
    body = response.json()
    assert body["imported"] == 3      # apple, banana, ice cream
    assert body["skipped"] == 2       # the two duplicate spellings

    listing = await client.get(f"/api/v1/courses/{course_id}/words")
    assert sorted(w["word"] for w in listing.json()) == ["apple", "banana", "ice cream"]

async def test_reimport_does_not_downgrade_an_extension_word(client, db_session):
    course_id = await make_course(client)
    await client.post(f"/api/v1/courses/{course_id}/units/import",
                      json={"title": "Unit 1", "position": 1, "words": ["pear"]})
    await db_session.execute(
        text("UPDATE course_words SET kind = 'extension' "
             "WHERE course_id = :c"), {"c": course_id})
    await db_session.commit()

    await client.post(f"/api/v1/courses/{course_id}/units/import",
                      json={"title": "Unit 2", "position": 2, "words": ["pear"]})

    listing = await client.get(f"/api/v1/courses/{course_id}/words")
    assert listing.json()[0]["kind"] == "extension"

async def test_import_into_an_unknown_course_is_404(client):
    response = await client.post(
        "/api/v1/courses/00000000-0000-0000-0000-000000000000/units/import",
        json={"title": "Unit 1", "position": 1, "words": ["apple"]})
    assert response.status_code == 404

async def test_duplicate_unit_position_is_rejected(client):
    course_id = await make_course(client)
    payload = {"title": "Unit 1", "position": 1, "words": ["apple"]}
    await client.post(f"/api/v1/courses/{course_id}/units/import", json=payload)
    response = await client.post(f"/api/v1/courses/{course_id}/units/import", json=payload)
    assert response.status_code == 409
```

- [ ] **Step 3: Run the tests and verify they fail**

Run: `cd backend && uv run pytest tests/test_word_import.py -v`
Expected: FAIL — 404 on every route.

- [ ] **Step 4: Implement `normalize_word` and `import_unit_words`**

`import_unit_words` normalizes the payload, drops empties and duplicates, upserts each word into `words` by its normalized form, links it to the course via `course_words` with `kind='studied'` only when no row exists yet, links it to the unit via `unit_words`, and calls `DictionaryProvider.lookup` for any word whose `phonetic` or `meaning_zh` is null. `created` counts new `words` rows, `imported` counts distinct normalized words accepted, `skipped` counts payload entries dropped as empty or duplicate.

- [ ] **Step 5: Implement the router and register it**

The router depends on `DictionaryProvider` via `Depends`, defaulting to `MockDictionaryProvider`.

- [ ] **Step 6: Run the tests and verify they pass**

Run: `cd backend && uv run pytest tests/test_word_import.py -v`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add backend/app/providers backend/app/services backend/app/schemas/word.py backend/app/routers/words.py backend/app/main.py backend/tests/helpers.py backend/tests/test_word_import.py
git commit -m "feat: add unit word import with normalization and enrichment hook"
```

---

### Task 5: Course word listing

**Files:**
- Modify: `backend/app/schemas/word.py`
- Modify: `backend/app/routers/words.py`
- Create: `backend/tests/test_word_listing.py`

**Interfaces:**
- Consumes: the import route and models from Task 4.
- Produces:
  - `app.schemas.word.CourseWordRead` — `word_id: UUID`, `word: str`, `phonetic: str | None`, `meaning_zh: str | None`, `kind: str`, `unit_ids: list[UUID]`.
  - `GET /api/v1/courses/{course_id}/words` → 200 `list[CourseWordRead]`, ordered by `word`. Optional query parameters `kind` (`studied` or `extension`) and `unit_id`. 404 when the course does not exist.

- [ ] **Step 1: Write the failing tests**

```python
# backend/tests/test_word_listing.py
from sqlalchemy import text

from tests.helpers import make_course

async def test_words_can_be_filtered_by_kind(client, db_session):
    course_id = await make_course(client)
    await client.post(f"/api/v1/courses/{course_id}/units/import",
                      json={"title": "Unit 1", "position": 1, "words": ["apple", "pear"]})
    await db_session.execute(
        text("UPDATE course_words SET kind = 'extension' WHERE word_id IN "
             "(SELECT id FROM words WHERE word = 'pear')"))
    await db_session.commit()

    studied = await client.get(f"/api/v1/courses/{course_id}/words?kind=studied")
    extension = await client.get(f"/api/v1/courses/{course_id}/words?kind=extension")

    assert [w["word"] for w in studied.json()] == ["apple"]
    assert [w["word"] for w in extension.json()] == ["pear"]

async def test_words_can_be_filtered_by_unit(client):
    course_id = await make_course(client)
    first = await client.post(f"/api/v1/courses/{course_id}/units/import",
                              json={"title": "Unit 1", "position": 1, "words": ["apple"]})
    await client.post(f"/api/v1/courses/{course_id}/units/import",
                      json={"title": "Unit 2", "position": 2, "words": ["banana"]})

    response = await client.get(
        f"/api/v1/courses/{course_id}/words?unit_id={first.json()['unit_id']}")
    assert [w["word"] for w in response.json()] == ["apple"]

async def test_a_word_reports_every_unit_it_belongs_to(client):
    course_id = await make_course(client)
    first = await client.post(f"/api/v1/courses/{course_id}/units/import",
                              json={"title": "Unit 1", "position": 1, "words": ["apple"]})
    second = await client.post(f"/api/v1/courses/{course_id}/units/import",
                               json={"title": "Unit 2", "position": 2, "words": ["apple"]})

    response = await client.get(f"/api/v1/courses/{course_id}/words")
    assert sorted(response.json()[0]["unit_ids"]) == sorted(
        [first.json()["unit_id"], second.json()["unit_id"]])

async def test_unknown_course_is_404(client):
    response = await client.get(
        "/api/v1/courses/00000000-0000-0000-0000-000000000000/words")
    assert response.status_code == 404
```

- [ ] **Step 2: Run the tests and verify they fail**

Run: `cd backend && uv run pytest tests/test_word_listing.py -v`
Expected: FAIL — the unfiltered listing has no `kind` or `unit_ids`.

- [ ] **Step 3: Implement `CourseWordRead` and the listing query**

Aggregate `unit_ids` per word in a single query rather than one query per row.

- [ ] **Step 4: Run the tests and verify they pass**

Run: `cd backend && uv run pytest tests/test_word_listing.py -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add backend/app/schemas/word.py backend/app/routers/words.py backend/tests/test_word_listing.py
git commit -m "feat: add course word listing with kind and unit filters"
```

---

### Task 6: Learners and the bookshelf

**Files:**
- Create: `backend/app/schemas/learner.py`
- Create: `backend/app/schemas/story.py`
- Create: `backend/app/routers/learners.py`
- Modify: `backend/tests/helpers.py` (add `make_unit` and `seed_story`)
- Modify: `backend/app/main.py` (register the router)
- Create: `backend/tests/test_bookshelf.py`

**Interfaces:**
- Consumes: `app.models` (Learner, Story, StoryPage, Course, Unit, LearnerStoryProgress), `tests.helpers.make_course` from Task 4.
- Produces:
  - `app.schemas.learner.LearnerCreate` — `name: str`. `app.schemas.learner.LearnerRead` — `id: UUID`, `name: str`, `created_at: datetime`.
  - `POST /api/v1/learners` → 201 `LearnerRead`. `GET /api/v1/learners/{learner_id}` → 200 `LearnerRead`; 404 when unknown.
  - `app.schemas.story.BookshelfItem` — `story_id: UUID`, `title: str`, `cover_image_url: str | None`, `publisher: str`, `grade_level: str`, `term: str`, `unit_title: str | None`, `page_count: int`, `completed: bool`, `last_page: int`.
  - `GET /api/v1/learners/{learner_id}/bookshelf` → 200 `list[BookshelfItem]`, containing only stories with `is_published = true`, ordered by `course.publisher`, `course.sequence`, `unit.position` with nulls last, then `story.created_at`. 404 when the learner is unknown.
  - `tests.helpers.make_unit(client, course_id, *, title, position) -> str` — imports a unit with no words and returns its `unit_id`.
  - `tests.helpers.seed_story(session, *, course_id, unit_id=None, title, published, tokens=None, page_count=3, status="ready") -> str` — inserts a story with pages and returns its id as a string. Every page's `tokens_json` is set to `tokens` (default `[]`).

- [ ] **Step 1: Write the failing tests**

```python
# backend/tests/test_bookshelf.py
from tests.helpers import make_course, make_unit, seed_story

async def test_only_published_stories_appear(client, db_session):
    course_id = await make_course(client)
    await seed_story(db_session, course_id=course_id, title="Published", published=True)
    await seed_story(db_session, course_id=course_id, title="Draft", published=False)
    learner_id = (await client.post("/api/v1/learners", json={"name": "小明"})).json()["id"]

    response = await client.get(f"/api/v1/learners/{learner_id}/bookshelf")
    assert [item["title"] for item in response.json()] == ["Published"]

async def test_shelf_is_ordered_by_course_sequence_then_unit(client, db_session):
    grade_two = await make_course(client, sequence=4, grade_level="二年级")
    grade_three = await make_course(client, sequence=5, grade_level="三年级")
    unit_two = await make_unit(client, grade_three, title="Unit 2", position=2)
    await seed_story(db_session, course_id=grade_three, unit_id=unit_two,
                     title="Grade 3 Unit 2", published=True)
    await seed_story(db_session, course_id=grade_three, title="Grade 3 No Unit",
                     published=True)
    await seed_story(db_session, course_id=grade_two, title="Grade 2", published=True)
    learner_id = (await client.post("/api/v1/learners", json={"name": "小明"})).json()["id"]

    response = await client.get(f"/api/v1/learners/{learner_id}/bookshelf")
    assert [item["title"] for item in response.json()] == [
        "Grade 2", "Grade 3 No Unit", "Grade 3 Unit 2"]

async def test_shelf_reports_completion_state(client, db_session):
    course_id = await make_course(client)
    await seed_story(db_session, course_id=course_id, title="A Story", published=True)
    learner_id = (await client.post("/api/v1/learners", json={"name": "小明"})).json()["id"]

    response = await client.get(f"/api/v1/learners/{learner_id}/bookshelf")
    assert response.json()[0]["completed"] is False
    assert response.json()[0]["last_page"] == 1

async def test_unknown_learner_is_404(client):
    response = await client.get(
        "/api/v1/learners/00000000-0000-0000-0000-000000000000/bookshelf")
    assert response.status_code == 404
```

- [ ] **Step 2: Run the tests and verify they fail**

Run: `cd backend && uv run pytest tests/test_bookshelf.py -v`
Expected: FAIL — 404 on every route.

- [ ] **Step 3: Implement the learner schemas, the story schemas, and the router**

`page_count` comes from a count over `story_pages`. A story with no `learner_story_progress` row reports `completed=False` and `last_page=1`.

- [ ] **Step 4: Implement `make_unit` and `seed_story` in `backend/tests/helpers.py`**

`make_unit` posts an import request with an empty `words` list and returns `unit_id`. `seed_story` inserts one `stories` row plus `page_count` rows in `story_pages`, setting each page's `tokens_json` to the `tokens` argument.

- [ ] **Step 5: Run the tests and verify they pass**

Run: `cd backend && uv run pytest tests/test_bookshelf.py -v`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add backend/app/schemas backend/app/routers/learners.py backend/app/main.py backend/tests
git commit -m "feat: add learners and the published-story bookshelf"
```

---

### Task 7: Reading progress, completion, mastery, and events

**Files:**
- Create: `backend/app/services/progress.py`
- Create: `backend/app/routers/progress.py`
- Modify: `backend/app/schemas/learner.py`
- Modify: `backend/app/main.py` (register the router)
- Create: `backend/tests/test_progress.py`

**Interfaces:**
- Consumes: `tests.helpers.make_course` and `seed_story` from Tasks 4 and 6, the `tokens_json` shape from the plan header, `LearnerWord`, `LearnerStoryProgress`, `ReadingEvent`.
- Produces:
  - `app.schemas.learner.ProgressUpdate` — `page_number: int`. `app.schemas.learner.ProgressRead` — `story_id: UUID`, `last_page: int`, `completed_at: datetime | None`.
  - `app.schemas.learner.LearnerProgressRead` — `stories_completed: int`, `words_met: int`, `words_mastered: int`.
  - `app.services.progress.record_page(session, learner_id, story_id, page_number) -> LearnerStoryProgress` — `last_page` becomes `max(existing, page_number)`.
  - `app.services.progress.complete_story(session, learner_id, story_id) -> LearnerStoryProgress` — sets `completed_at` if null, then increments `exposure_count` for each distinct lemma in the story's pages whose token has `extension: true`, and sets `mastered` when the count reaches 3. The increment happens only on the first completion.
  - `POST /api/v1/learners/{learner_id}/stories/{story_id}/progress` → 200 `ProgressRead`; 404 for unknown learner or story.
  - `POST /api/v1/learners/{learner_id}/stories/{story_id}/complete` → 200 `ProgressRead`; 404 for unknown learner or story.
  - `GET /api/v1/learners/{learner_id}/progress` → 200 `LearnerProgressRead`; 404 when the learner is unknown. `stories_completed` counts `learner_story_progress` rows with a non-null `completed_at`; `words_met` counts `learner_words` rows; `words_mastered` counts those with `mastered = true`.
  - `POST /api/v1/learners/{learner_id}/events` → 201; body `story_id: UUID`, `event_type: str`, `word: str | None`. 422 when `event_type` is not `word_tapped` or `read_aloud`.

- [ ] **Step 1: Write the failing tests**

```python
# backend/tests/test_progress.py
from sqlalchemy import text

from tests.helpers import make_course, seed_story

TOKENS = [
    {"text": "toothpaste", "lemma": "toothpaste", "start": 1.24, "end": 1.71, "extension": True},
    {"text": "apple", "lemma": "apple", "start": 1.80, "end": 2.10, "extension": False},
]

async def test_going_back_does_not_lower_last_page(client, db_session):
    course_id = await make_course(client)
    story_id = await seed_story(db_session, course_id=course_id, title="S", published=True)
    learner_id = (await client.post("/api/v1/learners", json={"name": "小明"})).json()["id"]

    await client.post(f"/api/v1/learners/{learner_id}/stories/{story_id}/progress",
                      json={"page_number": 3})
    response = await client.post(
        f"/api/v1/learners/{learner_id}/stories/{story_id}/progress",
        json={"page_number": 1})
    assert response.json()["last_page"] == 3

    shelf = await client.get(f"/api/v1/learners/{learner_id}/bookshelf")
    assert shelf.json()[0]["last_page"] == 3

async def test_completion_increments_extension_words_only(client, db_session):
    course_id = await make_course(client)
    story_id = await seed_story(db_session, course_id=course_id, title="S",
                                published=True, tokens=TOKENS)
    learner_id = (await client.post("/api/v1/learners", json={"name": "小明"})).json()["id"]

    response = await client.post(
        f"/api/v1/learners/{learner_id}/stories/{story_id}/complete")

    assert response.status_code == 200
    assert response.json()["completed_at"] is not None
    rows = (await db_session.execute(
        text("SELECT w.word, lw.exposure_count FROM learner_words lw "
             "JOIN words w ON w.id = lw.word_id ORDER BY w.word"))).all()
    assert [(word, count) for word, count in rows] == [("toothpaste", 1)]

async def test_completing_twice_does_not_count_twice(client, db_session):
    course_id = await make_course(client)
    story_id = await seed_story(db_session, course_id=course_id, title="S",
                                published=True, tokens=TOKENS)
    learner_id = (await client.post("/api/v1/learners", json={"name": "小明"})).json()["id"]

    await client.post(f"/api/v1/learners/{learner_id}/stories/{story_id}/complete")
    await client.post(f"/api/v1/learners/{learner_id}/stories/{story_id}/complete")

    count = (await db_session.execute(
        text("SELECT exposure_count FROM learner_words"))).scalar_one()
    assert count == 1
    shelf = await client.get(f"/api/v1/learners/{learner_id}/bookshelf")
    assert shelf.json()[0]["completed"] is True

async def test_completion_with_no_tokens_does_not_fail(client, db_session):
    course_id = await make_course(client)
    story_id = await seed_story(db_session, course_id=course_id, title="S",
                                published=True, tokens=[])
    learner_id = (await client.post("/api/v1/learners", json={"name": "小明"})).json()["id"]

    response = await client.post(
        f"/api/v1/learners/{learner_id}/stories/{story_id}/complete")
    assert response.status_code == 200
    assert response.json()["completed_at"] is not None

async def test_a_word_is_mastered_after_three_exposures(client, db_session):
    course_id = await make_course(client)
    story_ids = [await seed_story(db_session, course_id=course_id, title=f"S{i}",
                                  published=True, tokens=TOKENS) for i in range(3)]
    learner_id = (await client.post("/api/v1/learners", json={"name": "小明"})).json()["id"]
    for story_id in story_ids:
        await client.post(f"/api/v1/learners/{learner_id}/stories/{story_id}/complete")

    mastered = (await db_session.execute(
        text("SELECT mastered FROM learner_words"))).scalar_one()
    assert mastered is True

async def test_progress_summary_counts_stories_and_words(client, db_session):
    course_id = await make_course(client)
    story_ids = [await seed_story(db_session, course_id=course_id, title=f"S{i}",
                                  published=True, tokens=TOKENS) for i in range(2)]
    learner_id = (await client.post("/api/v1/learners", json={"name": "小明"})).json()["id"]
    for story_id in story_ids:
        await client.post(f"/api/v1/learners/{learner_id}/stories/{story_id}/complete")

    response = await client.get(f"/api/v1/learners/{learner_id}/progress")
    assert response.json() == {"stories_completed": 2, "words_met": 1,
                               "words_mastered": 0}

async def test_events_reject_an_unknown_type(client, db_session):
    course_id = await make_course(client)
    story_id = await seed_story(db_session, course_id=course_id, title="S", published=True)
    learner_id = (await client.post("/api/v1/learners", json={"name": "小明"})).json()["id"]

    ok = await client.post(f"/api/v1/learners/{learner_id}/events",
                           json={"story_id": story_id, "event_type": "word_tapped",
                                 "word": "toothpaste"})
    assert ok.status_code == 201

    bad = await client.post(f"/api/v1/learners/{learner_id}/events",
                            json={"story_id": story_id, "event_type": "story_abandoned"})
    assert bad.status_code == 422

async def test_unknown_story_is_404(client):
    learner_id = (await client.post("/api/v1/learners", json={"name": "小明"})).json()["id"]
    response = await client.post(
        f"/api/v1/learners/{learner_id}/stories/"
        "00000000-0000-0000-0000-000000000000/complete")
    assert response.status_code == 404

async def test_unknown_learner_progress_is_404(client):
    response = await client.get(
        "/api/v1/learners/00000000-0000-0000-0000-000000000000/progress")
    assert response.status_code == 404
```

- [ ] **Step 2: Run the tests and verify they fail**

Run: `cd backend && uv run pytest tests/test_progress.py -v`
Expected: FAIL — 404 on every route.

- [ ] **Step 3: Implement `record_page` and `complete_story`**

`complete_story` reads every page's `tokens_json`, collects the distinct lemmas with `extension: true`, and upserts a `learner_words` row per lemma. Guard the increment behind `completed_at is None` so a second completion is a no-op.

- [ ] **Step 4: Implement the router and register it**

- [ ] **Step 5: Run the tests and verify they pass**

Run: `cd backend && uv run pytest tests/test_progress.py -v`
Expected: PASS

- [ ] **Step 6: Run the whole suite**

Run: `cd backend && uv run pytest -v`
Expected: every test from Tasks 1–7 passes together.

- [ ] **Step 7: Commit**

```bash
git add backend/app/services/progress.py backend/app/routers/progress.py backend/app/schemas/learner.py backend/app/main.py backend/tests/test_progress.py
git commit -m "feat: add reading progress, completion, mastery, and events"
```

---

### Task 8: Story read APIs for the management page

**Files:**
- Create: `backend/app/routers/stories.py`
- Modify: `backend/app/schemas/story.py`
- Modify: `backend/app/main.py` (register the router)
- Create: `backend/tests/test_stories.py`

**Interfaces:**
- Consumes: `app.models` (Story, StoryPage).
- Produces:
  - `app.schemas.story.StoryRead` — `id: UUID`, `course_id: UUID`, `unit_id: UUID | None`, `title: str`, `theme: str | None`, `cover_image_url: str | None`, `status: str`, `is_published: bool`, `created_at: datetime`.
  - `app.schemas.story.StoryPageRead` — `page_number: int`, `text_content: str`, `image_prompt: str | None`, `image_url: str | None`, `audio_url: str | None`, `tokens: list[TokenRead]`. `TokenRead` — `text: str`, `lemma: str`, `start: float | None`, `end: float | None`, `extension: bool`.
  - `app.schemas.story.StoryDetailRead` — a `StoryRead` plus `pages: list[StoryPageRead]`.
  - `GET /api/v1/stories` → 200 `list[StoryRead]`, ordered by `created_at` descending. Optional query parameters `course_id` and `status`. 422 when `status` is not one of `generating`, `ready`, `failed`.
  - `GET /api/v1/stories/{story_id}` → 200 `StoryDetailRead` with pages ordered by `page_number`; 404 when unknown.
  - `GET /api/v1/stories/{story_id}/status` → 200 `{"status": str}`; 404 when unknown.

- [ ] **Step 1: Write the failing tests**

```python
# backend/tests/test_stories.py
from tests.helpers import make_course, seed_story

TOKENS = [
    {"text": "toothpaste", "lemma": "toothpaste", "start": 1.24, "end": 1.71, "extension": True},
]

async def test_stories_can_be_filtered_by_course_and_status(client, db_session):
    grade_two = await make_course(client, sequence=4, grade_level="二年级")
    grade_three = await make_course(client, sequence=5, grade_level="三年级")
    await seed_story(db_session, course_id=grade_three, title="Ready", published=False,
                     status="ready")
    await seed_story(db_session, course_id=grade_two, title="Generating", published=False,
                     status="generating")

    by_course = await client.get(f"/api/v1/stories?course_id={grade_three}")
    assert [s["title"] for s in by_course.json()] == ["Ready"]

    by_status = await client.get("/api/v1/stories?status=generating")
    assert [s["title"] for s in by_status.json()] == ["Generating"]

async def test_an_unknown_status_filter_is_422(client):
    response = await client.get("/api/v1/stories?status=published")
    assert response.status_code == 422

async def test_detail_returns_pages_in_order_with_tokens(client, db_session):
    course_id = await make_course(client)
    story_id = await seed_story(db_session, course_id=course_id, title="S",
                                published=True, page_count=2, tokens=TOKENS)

    response = await client.get(f"/api/v1/stories/{story_id}")
    body = response.json()
    assert [p["page_number"] for p in body["pages"]] == [1, 2]
    assert body["pages"][0]["tokens"][0]["lemma"] == "toothpaste"

async def test_status_endpoint_reports_generation_state(client, db_session):
    course_id = await make_course(client)
    story_id = await seed_story(db_session, course_id=course_id, title="S",
                                published=False, status="generating")

    response = await client.get(f"/api/v1/stories/{story_id}/status")
    assert response.json() == {"status": "generating"}

async def test_unknown_story_is_404(client):
    response = await client.get(
        "/api/v1/stories/00000000-0000-0000-0000-000000000000")
    assert response.status_code == 404
```

- [ ] **Step 2: Run the tests and verify they fail**

Run: `cd backend && uv run pytest tests/test_stories.py -v`
Expected: FAIL — 404 on every route.

- [ ] **Step 3: Implement the schemas and the router**

`seed_story` from Task 6 already accepts `page_count` and `status`, so no helper changes are needed.

- [ ] **Step 4: Register the router in `app/main.py`**

- [ ] **Step 5: Run the whole suite**

Run: `cd backend && uv run pytest -v`
Expected: every test from Tasks 1–8 passes.

- [ ] **Step 6: Commit**

```bash
git add backend/app/routers/stories.py backend/app/schemas/story.py backend/app/main.py backend/tests/test_stories.py
git commit -m "feat: add story read APIs for the management page"
```

---

## What this plan deliberately leaves out

- **Story generation, publishing, and page edits** — Plan 2. Publishing writes extension words into `course_words`, so it belongs with the pipeline that chooses them.
- **The cumulative allowed-word set** — Plan 2. Nothing in this plan consumes it, and building it now would be code without a caller.
- **A real `DictionaryProvider`** — blocked on choosing an enrichment source.
- **Everything a browser renders** — Plans 3 and 4.
