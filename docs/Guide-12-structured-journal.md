# Guide 12 — Structured Journal (word · sentence · joys · free write)

Turns each day's journal page from one big text box into four parts, modelled on *The Happiness Project* and the "one line a day" journals: **one word**, **one sentence**, a **joy list** (3 to 5 things), and the existing **free write**. Each part is stored as its own field, so the one-liners can be pulled out as separate data: a **One-liners** view in the Journal tab and a **One-liners** CSV export.

Design was approved in the interactive prototype: [`docs/prototypes/guide-12-journal-structure.html`](prototypes/guide-12-journal-structure.html). Open it to compare against the shipped app. The "How it's saved" and "One-liners CSV" panels on the right of the prototype are the exact data shapes the app should produce.

**Scope: one session, at the edge of one.** One database change (additive, three columns on `entries`). No new dependency, no serverless function, no new design tokens.
**Cut line if it runs long:** Steps 1–5 (database, entry page, calendar) are the core. Steps 6–7 (One-liners view and exports) can move to a Guide 12b without leaving anything half-working. Say so rather than rushing the end.

---

## What ships

| Feature | Description |
|---|---|
| Structured entry page | Four sections on the notebook page: One word, One sentence, Joy list, Free write. Each autosaves on its own. |
| Joy list | Three blank lines to start, **+ Add another** up to five, nothing required, blank lines dropped on save. |
| Calendar cells | Show the day's word (falling back to the sentence, then the free write) plus four "which parts are filled" dots. |
| One-liners view | A Calendar / One-liners switch at the top of the Journal tab. One-liners is a read-only list of the browsed month's sentences, newest first, each with date, mood dots and word. Tapping one opens that day. |
| One-liners CSV | A fourth export type in the Stats **Export data** sheet (`date, word, sentence, moods`), also reachable from the One-liners view. |
| Existing exports | Daily Summary and the Account-panel full-backup CSV gain `word, sentence, joys` columns at the end. The JSON backup picks the new columns up automatically. |

---

## Decisions (settled 2026-11-24 — don't reopen)

1. **Section names:** One word · One sentence · Joy list · Free write.
2. **Sentence limit: 200 characters**, no line breaks.
3. **One word is strictly one word:** no whitespace, 24 characters max, hyphens allowed. Strictness is what makes it countable later.
4. **What completes a day:** a word, **or** a sentence, **or** three joys, **or** free-write text. Any one of the four is enough. The four dots on a calendar cell light up per part; the joy dot lights at **three** items.
5. **Pull the sentences out both ways:** the One-liners view *and* the One-liners CSV.
6. **Existing exports gain the new fields** (new columns at the end of Daily Summary and the full-backup CSV). Can be re-jiggered later.
7. **Existing entries are untouched.** Everything already written stays in Free write. No migration, no data moves.
8. **Later, not now:** a "word of the month" view in Stats, a joy-list roll-up, custom prompt text, an optional reminder. (Lauren's call: keep these for a future guide.)

### One interpretation to confirm while building

Decision 4 is about what *completes* a day. Two related things use a slightly wider rule so no one's writing is ever hidden or left out of an export: a day with only **one or two** joys still shows as an entry on the calendar (highlighted cell, counted in "N entries this month") and is included in Daily Summary and the backup. Only the joy *dot* waits for three. If you'd rather a one-joy day not count as an entry at all, it's a one-line change in `hasJournal` (Step 2); ask Lauren.

---

## What the prototype hides (read before building)

- **The database has no columns for this yet.** `entries` has `journal_text` only. Adding the columns is Step 1, and it has to happen **before** any app code runs against the live database (see Rollout order).
- **Local dev talks to the production database.** There is one Supabase project. The moment `loadMonth` selects a column that doesn't exist, the whole month fails to load. The SQL must be run first, even to test locally.
- **Autosave is per field, and today it is per page.** `JournalEntry` has one debounce timer and one "pending text" ref. Four fields need four of each, and the unmount flush has to flush all four.
- **Every write sends only its own column.** `upsertDay` omits columns you don't pass (CLAUDE.md Key Decision). A word edit must never send `journal_text`, and vice versa. This is what lets two devices edit different parts of the same day without clobbering each other.
- **JS and Postgres count characters differently.** `"😀".length` is 2 in JavaScript; Postgres `char_length` counts 1. Cutting a string with `.slice()` can split an emoji in half, and Postgres rejects the lone half with an "invalid Unicode" error, which would look like a silent save failure. Use `Array.from(str)` for length limits.
- **iOS zooms into inputs under 16px.** The prototype's joy lines are 15px. Ship them at 16px (the existing free-write textarea already is).
- **The prototype dims future days (25th–30th). The app doesn't today, and Guide 08 says other months must stay fully interactive.** Don't add dimming.
- **The prototype's One-liners "Export ›" fakes a download toast.** In the app it opens the existing `ExportSheet` (Step 7). There is still no success toast (Guide 09).
- **The header progress bar stays mood-based** (`logged={Object.keys(entries.moodData).length}` in `App.jsx`). Journal parts don't change it.

---

## Data model

```sql
-- entries (additive; all existing rows are valid as-is)
journal_word      text                          -- NULL when empty. 1–24 chars, no whitespace
journal_sentence  text                          -- NULL when empty. 1–200 chars, no line breaks
journal_joys      jsonb NOT NULL DEFAULT '[]'   -- array of strings, 0–5 items, blanks removed
journal_text      text                          -- unchanged: the free write
```

- Empty word/sentence is stored as `NULL` (matches `journal_text`). Empty joys is `[]`, never `NULL` (the column is `NOT NULL`, like `moods` and `habits`).
- The per-joy length (120) is enforced in the app only; the database caps the array at 5 items and ~2 KB total.
- **No new table, no new RLS policy.** The existing `Users manage own rows` policy on `entries` already covers new columns.

### App state shape (one map per column, like the existing `journalData`)

| State | Shape | Source column |
|---|---|---|
| `journalData` | `{ [day]: string }` | `journal_text` (unchanged) |
| `wordData` | `{ [day]: string }` | `journal_word` |
| `sentenceData` | `{ [day]: string }` | `journal_sentence` |
| `joyData` | `{ [day]: string[] }` | `journal_joys` |

A day only appears in a map if that part is non-empty (same convention as the others).

### CSV shapes

| Export | Columns | Rows |
|---|---|---|
| **One-liners** (new) | `date, word, sentence, moods` | One per day that has a sentence, oldest first. `moods` is the `"; "`-joined names in pick order. Free-write text is **not** in this file. |
| **Daily Summary** | `date, moods, habits_done, habits, sleep_hours, journal, word, sentence, joys` | Unchanged rows, three new columns at the end. `joys` is joined with `" | "` (not `"; "`, because joys are free text and may contain semicolons). |
| **Full backup CSV** (Account panel) | `date, moods, habits, sleep_hours, journal, word, sentence, joys` | Same, three columns appended. |
| **Full backup JSON** | n/a | Already `select *`; the three new fields appear on each entry. `format_version` stays `1` (additive). |

File name for the new type: `varatrac-oneliners-{today as YYYY-MM-DD}.csv`.

---

## Rollout order (important)

1. **Lauren runs the SQL** (Step 1) in the Supabase SQL Editor. Claude does not run schema changes (CLAUDE.md: no autonomous destructive/schema actions; confirm per session).
2. Build and test on a branch (`feat/guide-12-structured-journal`).
3. Open a PR. Merging to `main` deploys to production, so the SQL must already be live by then.

Older clients and the live site are unaffected between steps 1 and 3: they select an explicit column list that doesn't include the new columns.

---

## Files

| File | Change |
|---|---|
| `supabase-schema.sql` | Add the three columns and three CHECK constraints (Step 1). Remains the single idempotent source of truth. |
| `src/journalParts.js` | **New.** Pure helpers: limits, normalizers, `hasJournal`, `journalDots`, `joinJoys`. No React, no Supabase. |
| `src/supabase.js` | `loadMonth` selects and returns the three new maps; `entriesToCsv` gains three columns. |
| `src/hooks/useEntries.js` | Three new state maps, reset on sign-out, `updateJournalPart(day, part, value)`. `updateJournal` and `updateJournalPart` return the `persist` result. |
| `src/App.jsx` | Pass the new data and handler into `JournalTab` and `JournalEntry`. |
| `src/components/JournalTab.jsx` | New `JournalEntry` layout; calendar cells; Calendar / One-liners switch; One-liners list; opens `ExportSheet`. |
| `src/exportCsv.js` | `oneliners` type; Daily Summary columns; `isLogged` knows the new fields; per-type `include` / `emptyMsg` / `dayNoun`. |
| `src/components/ExportSheet.jsx` | `initialType` / `initialRange` props; per-type filtering and wording. |
| `src/journalParts.test.js` | **New.** |
| `src/components/JournalTab.test.jsx` | **New** (calendar cells, One-liners view). |
| `src/components/JournalEntry.test.jsx`, `src/hooks/hooks.test.jsx`, `src/supabase.test.js`, `src/exportCsv.test.js`, `src/components/ExportSheet.test.jsx` | Extended. |
| `CLAUDE.md`, `docs/PHASE-2-ROADMAP.md` | Schema block, gotchas, build-phase checklist, changelog. |

---

## Step 1 — Database (Lauren runs this)

Add to `supabase-schema.sql` in the `entries` section (after the `weather_report` `ALTER`), and add the constraints inside the existing `DO $$ … END $$;` block. Then run the same statements in **Supabase → SQL Editor**.

```sql
ALTER TABLE entries ADD COLUMN IF NOT EXISTS journal_word     text;
ALTER TABLE entries ADD COLUMN IF NOT EXISTS journal_sentence text;
ALTER TABLE entries ADD COLUMN IF NOT EXISTS journal_joys     jsonb NOT NULL DEFAULT '[]'::jsonb;

-- inside the existing DO $$ BEGIN … END $$; block of CHECK constraints:
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'entries_journal_word_shape') THEN
    ALTER TABLE entries ADD CONSTRAINT entries_journal_word_shape
      CHECK (journal_word IS NULL OR (char_length(journal_word) BETWEEN 1 AND 24 AND journal_word !~ '\s')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'entries_journal_sentence_shape') THEN
    ALTER TABLE entries ADD CONSTRAINT entries_journal_sentence_shape
      CHECK (journal_sentence IS NULL OR (char_length(journal_sentence) BETWEEN 1 AND 200 AND journal_sentence !~ '[\r\n]')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'entries_journal_joys_shape') THEN
    ALTER TABLE entries ADD CONSTRAINT entries_journal_joys_shape
      CHECK (jsonb_typeof(journal_joys) = 'array' AND jsonb_array_length(journal_joys) <= 5 AND pg_column_size(journal_joys) <= 2000) NOT VALID;
  END IF;
```

Because the columns are brand new, every existing row already passes, so validate straight away:

```sql
ALTER TABLE entries VALIDATE CONSTRAINT entries_journal_word_shape;
ALTER TABLE entries VALIDATE CONSTRAINT entries_journal_sentence_shape;
ALTER TABLE entries VALIDATE CONSTRAINT entries_journal_joys_shape;
```

**Check it worked:**

```sql
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_name = 'entries' AND column_name LIKE 'journal_%' ORDER BY column_name;
-- expect: journal_joys (jsonb, NO, '[]'), journal_sentence, journal_text, journal_word (text, YES)
```

The statements are idempotent: running them twice is harmless.

---

## Step 2 — `src/journalParts.js` (pure helpers)

```js
export const WORD_MAX = 24, SENTENCE_MAX = 200, JOY_MAX = 5, JOY_ITEM_MAX = 120, JOY_TARGET = 3;

// Code-point-safe cut (never splits an emoji). Postgres char_length counts code points.
const cut = (s, n) => Array.from(s).slice(0, n).join("");

export const normalizeWord = s => cut(String(s ?? "").replace(/\s+/g, ""), WORD_MAX);
export const normalizeSentence = s => cut(String(s ?? "").replace(/\s*[\r\n]+\s*/g, " ").trim(), SENTENCE_MAX);
export const normalizeJoys = arr =>
  (Array.isArray(arr) ? arr : [])
    .map(x => cut(String(x ?? "").replace(/\s+/g, " ").trim(), JOY_ITEM_MAX))
    .filter(Boolean)
    .slice(0, JOY_MAX);

// Any content at all → the day shows as an entry and is exported.
export const hasJournal = ({ word, sentence, joys, text } = {}) =>
  !!word || !!sentence || (joys?.length ?? 0) > 0 || !!text?.trim();

// The four dots on a calendar cell / the entry header: word, sentence, 3+ joys, free write.
export const journalDots = ({ word, sentence, joys, text } = {}) =>
  [!!word, !!sentence, (joys?.length ?? 0) >= JOY_TARGET, !!text?.trim()];

export const joinJoys = joys => (joys || []).join(" | ");
```

Everything that cleans user input goes through these, in the hook (before saving) and in the tests. Don't re-implement trimming in components.

---

## Step 3 — `supabase.js`

**`loadMonth`:** add the columns to the `select` and build three more maps.

```js
.select("day, moods, habits, sleep_hours, journal_text, journal_word, journal_sentence, journal_joys, weather_report")
// …
if (row.journal_word)            wordData[row.day]     = row.journal_word;
if (row.journal_sentence)        sentenceData[row.day] = row.journal_sentence;
if (row.journal_joys?.length)    joyData[row.day]      = row.journal_joys;
// return { moodData, habitData, sleepData, journalData, wordData, sentenceData, joyData, weatherData };
```

**`entriesToCsv`** (full-backup CSV): header `["date","moods","habits","sleep_hours","journal","word","sentence","joys"]`; append `e.journal_word`, `e.journal_sentence`, `joinJoys(e.journal_joys)` (import from `journalParts.js`). All still through `csvCell`.

`upsertDay`, `exportAllData`, `fetchEntriesInRange`: no change (`select("*")` already returns the new columns).

---

## Step 4 — `useEntries.js`

Add `wordData`, `sentenceData`, `joyData` state, include them in the sign-out reset (`userId === null`) and in the `loadMonth().then(…)` block next to `setJournalData`. **Follow the existing stale-load guard** — set them inside the same `if (cancelled) return` path.

```js
const PARTS = {
  word:     { set: () => setWordData,     column: "journal_word",     clean: normalizeWord,     empty: v => v === "" ,    toDb: v => v || null },
  sentence: { set: () => setSentenceData, column: "journal_sentence", clean: normalizeSentence, empty: v => v === "" ,    toDb: v => v || null },
  joys:     { set: () => setJoyData,      column: "journal_joys",     clean: normalizeJoys,     empty: v => v.length === 0, toDb: v => v },
};

// part: "word" | "sentence" | "joys". Sends ONLY that column. Like free-write, a failed
// save keeps the user's text on screen (no rollback) and the next autosave retries.
async function updateJournalPart(day, part, raw) {
  const p = PARTS[part];
  const value = p.clean(raw);
  setDay(p.set(), day, p.empty(value) ? undefined : value);
  return persist(day, { [p.column]: p.toDb(value) }, {
    message: "Couldn't save your journal entry. Keep this page open and we'll retry on your next edit.",
  });
}
```

(Adjust the exact shape to taste; the contract is what matters: clean → set state or delete the key → `persist` with **only** that column → `NULL` for empty word/sentence, `[]` for empty joys → the same error message wording as free-write, which contains "journal".)

Also make `updateJournal` `return persist(...)` so `JournalEntry` can show "Saved ✓" vs "Not saved". Export `wordData, sentenceData, joyData, updateJournalPart` from the hook.

---

## Step 5 — `JournalEntry` and the calendar (`JournalTab.jsx`)

### 5a. `App.jsx` wiring

```jsx
<JournalTab … wordData={entries.wordData} sentenceData={entries.sentenceData} joyData={entries.joyData} />
<JournalEntry …
  text={entries.journalData[openEntry] || ""}
  word={entries.wordData[openEntry] || ""}
  sentence={entries.sentenceData[openEntry] || ""}
  joys={entries.joyData[openEntry] || []}
  onSave={text => entries.updateJournal(openEntry, text)}
  onSavePart={(part, v) => entries.updateJournalPart(openEntry, part, v)} />
```

Give the new `JournalEntry` props defaults (`word = ""`, `sentence = ""`, `joys = []`, `onSavePart = () => {}`) so the three existing weather-link tests pass unchanged.

### 5b. The entry page

Keep, unchanged: the full-screen `position: fixed; zIndex: 100` overlay, header bar, mood/habit strip, Internal Weather strip, margin line, date heading, ruled free-write area. Between the date heading and the ruled area, add (in this order) the three new sections exactly as in the prototype:

1. **Completeness dots** under the date: four dots (`journalDots`) plus `"{n} of 4"`.
2. **One word** — single `<input>`, 30px Lora 600, month-accent colour. `onChange` strips whitespace (`replace(/\s+/g, "")`); if it removed something, show "just one word — no spaces" in the section's right-hand hint until the next keystroke. `maxLength={24}`, `autoCapitalize="words"`, `autoCorrect="off"`, `spellCheck={false}`, `enterKeyHint="next"`.
3. **One sentence** — `<textarea rows={2}>`, italic Lora 17px, `maxLength={200}`, counter `{n} / 200` in the section header (turns red at 180+). Enter does not insert a newline: `preventDefault` and move focus to the first joy line. `onChange` replaces pasted newlines with spaces. `enterKeyHint="next"`.
4. **Joy list** — prompt text *"What brought you joy today? Three to five things, big or tiny."* Local state is an array of strings, padded to a minimum of 3 rows, max 5. Numbered circles fill with the accent when a row has text. Rows 4–5 get a × remove button. Enter on a row: focus the next row; on the last row, if it has text and there are fewer than 5 rows, add one and focus it; otherwise focus the free write. **+ Add another** is hidden at 5. Header hint: `{n} of 3 to start` → `{n} of 5 ✓` at 3+ → `full list ✓` at 5. **Inputs are 16px** (iOS zoom). On save, blanks are dropped (`normalizeJoys`), so a gap collapses on the next open; that's expected.
5. **Free write** — the existing ruled textarea, unchanged, with its label and word count now in the section header instead of the top bar. It keeps its `placeholder`.

**Autosave:** replace the single `timerRef` / `pendingRef` with one entry per part (`word`, `sentence`, `joys`, `text`). Each field debounces 700–900 ms to its own save call (`onSavePart("word", v)`, `onSavePart("sentence", v)`, `onSavePart("joys", array)`, `onSave(text)`). The unmount cleanup and the **Done** button flush every pending part. The header shows a small `aria-live="polite"` status: `Saving…` while anything is pending, `Saved ✓` after the writes resolve without `{ error }`, `Not saved` in red if any returned `{ error }`. The user's text stays on screen either way; the hook already shows the error toast.

The top-bar **Save** button becomes **Done** (flush, then `onBack`).

**Initial focus:** only auto-focus the word field when the day has neither a word nor a sentence. Don't pop the keyboard over something the user opened to read.

**Tokens (no new ones).** Map the prototype's local variables to existing tokens:

| Prototype | App |
|---|---|
| `--bg` / `--bg2` / `--bg3` | `--vt-bg-primary` / `-secondary` / `-tertiary` |
| `--surface` | `--vt-surface` |
| `--text` / `--text2` / `--text3` | `--vt-text-primary` / `-secondary` / `-tertiary` |
| `--border` | `--vt-border` |
| `--rule` / `--margin` / `--jtext` | `--vt-journal-rule` / `--vt-journal-margin` / `--vt-journal-text` |
| `--acc` | `month.accent` (inline) |
| `--acctext` | `color-mix(in srgb, ${month.text} var(--vt-month-text-weight), var(--vt-text-primary))` |
| `--danger` | `#C05050` (same constant `ExportSheet` uses) |
| `--ok` (green) | don't use; use `month.accent` for "✓" states (the green fails contrast as small text) |

`src/tokens.test.js` fails on any undefined `var(--vt-…)`, so a typo is caught.

### 5c. Calendar cells

Props gain `wordData`, `sentenceData`, `joyData`. For each day build `{ word, sentence, joys, text }` and use the helpers.

- `hasEntry = hasJournal(parts)`: drives the tinted background/border and the "N entries this month" count (replace the current `journalData` count).
- Label: the **word** (bold 10px, accent, single line, ellipsis). If there is no word, show a two-line italic Lora preview of the **sentence**, else of the **free write** (the existing 42-character slice). Old free-write-only days therefore look as they do today.
- A row of four 5px dots from `journalDots`: filled = accent, empty = `--vt-bg-tertiary`. Only render the row when `hasEntry`.
- Keep the mood dots. Make room by letting the card height grow a little if needed (the cell is `minHeight: 72px`).
- Keep `onClick={() => onOpenEntry(day)}` and the hover/reduced-motion CSS as is. **No dimming of future days.**

---

## Step 6 — One-liners view (`JournalTab.jsx`)

At the top of the tab, above the day-of-week headers, a two-button segmented control: **Calendar** (default) | **One-liners**. Local `useState` in `JournalTab` is enough; leaving the tab resets it to Calendar.

One-liners is a read-only list for the month the app is showing (it follows the month strip like the calendar does):

- Rows: days with a sentence, **newest first**. Each row is a card: short date (`Sat, Nov 9`), the day's mood dots (resolved via `userMoods` / `.mood_id`, same as the calendar), the word as a small accent pill on the right, then the sentence in italic Lora ~15px.
- Tap a row → `onOpenEntry(day)`.
- Header line above the list: `{n} one-liner(s) in {month.name}` and an **Export ›** button (Step 7).
- Empty state (no sentences this month): *"No one-liners yet this month. Open a day and write one sentence about it."*

---

## Step 7 — Exports

### `exportCsv.js`

```js
export const EXPORT_TYPES = {
  daily:     { name: "Daily Summary", desc: "… sleep, your full journal entry, and your word, sentence and joys.",
               include: isLogged, emptyMsg: "No logged days in this range — nothing to export.", dayNoun: "logged day" },
  habits:    { /* unchanged, include: isLogged */ },
  moods:     { /* unchanged, include: isLogged */ },
  oneliners: { name: "One-liners", desc: "One row per day with a sentence: date, word, sentence and moods. Your free-write text is not included.",
               include: e => !!e.journal_sentence, emptyMsg: "No one-liners in this range — nothing to export.", dayNoun: "day with a one-liner" },
};
```

- `FILE_KEY.oneliners = "oneliners"` (so `varatrac-oneliners-YYYY-MM-DD.csv`).
- `isLogged` also returns true for `journal_word`, `journal_sentence`, or any `journal_joys` (any content counts, per the interpretation note above). Keep `sleep_hours != null` (0 counts).
- `buildRows("daily")`: header adds `word, sentence, joys`; rows append `e.journal_word, e.journal_sentence, joinJoys(e.journal_joys)`.
- `buildRows("oneliners")`: header `["date","word","sentence","moods"]`; one row per entry with `mName` resolution and `"; "` join, same as Daily Summary.
- Everything still goes through `csvCell` (formula-injection and quoting protection). A sentence beginning with `=`, `+`, `-` or `@` must come out neutralised.

### `ExportSheet.jsx`

- New props `initialType = "daily"` and `initialRange = "month"` seed the existing `useState`s.
- `filtered` uses `EXPORT_TYPES[type].include` instead of the hard-coded `isLogged`, and `type` joins its `useMemo` deps. The "nothing to export" message and the summary noun (`dayNoun`) come from the type. **No refetch when the type changes** (the existing test that asserts one fetch pair must keep passing).
- Render the new type automatically (the type list already maps `Object.entries(EXPORT_TYPES)`).

### Opening it from the One-liners view

`JournalTab` keeps `showExport` state and renders `<ExportSheet accent={month.accent} initialType="oneliners" initialRange="year" onClose={…} />`. (`year` rather than `month`: Guide 09's presets are anchored to *today*, not the month you're browsing, so "This month" would not match the list on screen; a year of one-liners is also the likely thing to pull out. The summary line shows the exact dates.) `ExportSheet` is already above the tab bar (`zIndex: 400`).

---

## Tests

Target: **141 → roughly 185.** The existing 141 keep passing; the only legitimate edits to old tests are the Daily Summary / backup CSV header assertions.

- **`journalParts.test.js` (new, pure):**
  - `normalizeWord`: removes spaces/tabs/newlines inside and around; keeps hyphens; cuts at 24; an emoji at the boundary is never split (`Array.from` length ≤ 24 and the result is valid UTF-16).
  - `normalizeSentence`: newlines → single space; trims; cuts at 200 by code points.
  - `normalizeJoys`: drops blanks, trims, collapses inner whitespace, caps at 5 items and 120 chars each, non-array → `[]`.
  - `hasJournal`: each part alone counts (including **one** joy); all empty false; whitespace-only free write false.
  - `journalDots`: joy dot false at 2, true at 3.
- **`supabase.test.js`:** `loadMonth` requests the new columns and fills the three maps; empty/`null`/`[]` values are absent from the maps; `entriesToCsv` has the new header and joins joys with `" | "`; a joy starting with `=` is neutralised.
- **`hooks.test.jsx`:**
  - `updateJournalPart("word", …)` calls `upsertDay` with **only** `{ journal_word }` (assert the exact fields object; no `journal_text`, no other part).
  - Empty word → `journal_word: null`; empty joys → `journal_joys: []` (never `null`).
  - Input is normalised before saving (`" Stea dy "` → `"Steady"`).
  - A failed save keeps the text in state, does **not** roll back, and calls `onError` with a message matching `/journal/i`.
  - Sign-out clears all three new maps; a late `loadMonth` for a previous month doesn't overwrite them (stale-load guard).
- **`JournalEntry.test.jsx`** (jsdom, fake timers): the existing three weather tests untouched, plus: renders the four sections and prefilled values; typing a space in the word field is stripped and shows the hint; Enter in the sentence field adds no newline and focuses joy 1; three joy rows to start, Enter on the last filled row adds one up to five, **+ Add another** gone at five, × only on rows 4–5 and it removes the row; typing a word calls `onSavePart("word", …)` after the debounce and does **not** call `onSave`; typing in free write calls `onSave` and not `onSavePart`; unmounting with a pending sentence flushes it; **Done** flushes everything then calls `onBack`; dots and "n of 4" follow the content; status shows `Not saved` when a save resolves `{ error }`.
- **`JournalTab.test.jsx` (new):** a cell shows the word; falls back to the sentence, then to the free write; the four dots reflect the parts; "N entries this month" counts a one-joy day; clicking a cell calls `onOpenEntry(day)`; the switch shows One-liners; the list is newest first and contains only days with a sentence; empty state; clicking a row calls `onOpenEntry`; **Export ›** opens the sheet with One-liners selected (mock `supabase.js` fetchers as `ExportSheet.test.jsx` does).
- **`exportCsv.test.js`:** the `oneliners` CSV against a fixed fixture (exact output for at least one row, pick-order moods); Daily Summary's new header and a row with joys; `isLogged` true for word-only, sentence-only, one-joy-only; filename; a sentence with a comma, quote and newline-free text round-trips; `=HYPERLINK("x")` is neutralised.
- **`ExportSheet.test.jsx`:** `initialType` / `initialRange` are honoured; choosing One-liners changes the row count with **no extra fetch**; a range with entries but no sentences shows the one-liner empty message and disables Download.

`tokens.test.js` and the `TabBar` z-index test need no changes (no new tokens, no new overlay) but must still pass. If `account.test.jsx` mocks the `entries` select by column list, update that mock.

---

## Verify

- `npm test` and `npm run build` pass.
- **After Lauren has run the SQL**, in `npm run dev` with real data:
  - Open today, type each part, and refresh: all four persist. Check the Supabase table editor: the four columns hold what you typed, and `moods`, `habits`, `sleep_hours` on that row are untouched.
  - Open an old free-write-only day: the word, sentence and joys are empty, the free write is intact, and the calendar cell still shows its preview.
  - Type a word with a space, a 300-character sentence, a sentence with an emoji at the very end, and six joys: the limits hold and nothing errors.
  - Turn on airplane mode, edit, and confirm the text stays and the error toast appears; reconnect, edit again, and it saves.
  - Close the entry by tapping the back chevron immediately after typing (within the debounce window): the last keystroke is saved.
  - One-liners view: newest first, tapping opens the right day, **Export ›** opens the sheet on One-liners / This year; download and open the CSV in a spreadsheet; a sentence starting with `=` shows as text.
  - Stats → Export data: Daily Summary has the new columns; Account panel CSV and JSON include the new fields.
  - Light and dark mode; a narrow phone width; all twelve months' accents (the accent-coloured word at 30px must stay readable in dark mode: if any month's accent is under about 3 : 1 on the dark page, mix it toward `--vt-text-primary` using the same weight-token approach as Guide 11).
- **On a real iPhone (PWA):** the keyboard doesn't zoom the page when focusing the joy lines (16px), the focused joy line stays visible above the keyboard, and Enter / "next" moves between fields as designed.
- Compare the entry page and One-liners list side by side with the prototype in both themes.

---

## Gotchas to expect

- **Run the SQL first.** Shipping or running the app before the columns exist makes `loadMonth` error and the whole month fail to load, in dev as well as production.
- **One column per write.** If a save ever sends two parts together, two devices (or two quick edits) can overwrite each other. The hooks test that asserts the exact `fields` object is the guardrail; don't weaken it.
- **Don't split emoji.** Use `Array.from`, never `.slice()`, when limiting length; a lone surrogate half makes Postgres reject the write.
- **Joys are `[]`, not `NULL`.** The column is `NOT NULL`. Sending `null` for an emptied joy list fails the write with a constraint error.
- **Blank joy rows are UI-only.** They exist in component state and are dropped on save; don't persist placeholders.
- **`mood_id`, not `id`,** when resolving moods for the cell dots and One-liners rows (CLAUDE.md Guide 03 gotcha).
- **`entries.month` is 1-based** when reading rows in export code; `Date.getMonth()` is 0-based (Guide 09 gotcha; the new export type reuses that code path).
- **Month-accent text on dark.** Raw `month.accent` / `month.text` can fail contrast on the dark background; see the verify step and the Guide 11 weight token.
- **iOS input zoom** below 16px, and the soft keyboard covering the lower fields: verify on a real device, not just headless Chrome.
- **Two journal save paths now.** Free write goes through `updateJournal`, the other three through `updateJournalPart`. They share `persist` and its error wording; keep it that way so the "journal" error toast and tests stay consistent.
- **Journal text is sensitive,** and now so are the new fields. The privacy line on the export sheet already covers downloads; nothing here leaves the device except to Supabase under RLS.

---

## As built (2026-11-24)

Built on branch `feat/guide-12-structured-journal`, all seven steps, nothing cut. SQL applied to the live database and manually tested on the real account; **merged to `main` as PR #30 (`2cbaca4`).** CI initially failed because `JournalEntry.test.jsx` reached the real `supabase.js` (see the CLAUDE.md gotcha); fixed by mocking it.

- **Tests 141 → 200**, all passing. Bundle 539.0 → 552.4 kB (gzip 151.2 → 154.7). No new dependency, no new token.
- **Where it differs from the guide as written:**
  - `useEntries` uses a small `PARTS` table (`word` / `sentence` / `joys` → column, cleaner, empty value, state setter) instead of three separate functions. Same contract; the hook test asserts the exact `fields` object so a second column can never ride along.
  - `JournalEntry` tracks failures per part (`failedParts`), so a failed word save keeps showing **Not saved** even after a later sentence save succeeds. A single "last result" would have shown a false **Saved ✓**.
  - The summary line in `ExportSheet` needed a separate singular and plural noun per type (`dayNoun` / `dayNounPlural`). The shared `plural()` helper turned "day with a one-liner" into "day with a one-liners". Caught in the visual check, not by the first round of tests; now covered.
  - **Contrast fix beyond the guide:** the 30px word in the raw month accent was 2.5–2.9 : 1 on the light page for March, June, August and September. It is now `color-mix(accent 70%, --vt-text-primary)`: at least 3.9 : 1 in light and 5 : 1 in dark for all twelve months. Joy-number circles (white digits on the accent) and the **Done** button are left as they were; the Done button's white-on-accent was already there, and the numerals are `aria-hidden` and decorative.
  - "N entries this month" now reads "1 entry" in the singular.
- **Verified:** full unit suite; production build; the real `App` rendered in headless Chrome through a stubbed Supabase client (calendar, entry page filled and empty-ish, One-liners, export sheet, light and dark); the stub recorded one column per write (`journal_word`, then `journal_sentence`, then `journal_joys`, then `journal_text`).
- **Still to check (needs the live DB and/or a real iPhone):** typing and refresh against real Supabase; airplane-mode retry; closing the page inside the debounce window; iOS no-zoom on the joy lines and the keyboard covering the lower fields; a downloaded One-liners CSV opened in a spreadsheet.

