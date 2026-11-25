# Guide 09 — CSV Export (Stats tab)

Adds an **Export data** button to the bottom of the Stats tab. It opens a bottom sheet where you pick a date range and one of three CSV shapes, then download it straight to your device. Built for handing to a therapist or doctor, or opening in a spreadsheet.

Design was approved in the interactive prototype: [`docs/prototypes/guide-09-csv-export.html`](prototypes/guide-09-csv-export.html). Open it to compare against the shipped app. The preview pane on the right of the prototype is the exact CSV the app should produce for the sample data.

**Scope: one session. No database change. No new dependency. No serverless function.**

---

## What ships

| Feature | Description |
|---|---|
| Export button | Bottom of the Stats tab, under the habit bars. |
| Export sheet | Bottom sheet: date range, export type, a live summary line, Download CSV, privacy note. |
| Date ranges | This month · Last 3 months · This year · Custom (From / To date inputs). |
| Three CSVs | **Daily Summary**, **Habits Detail**, **Mood Log** (columns below). |
| Account panel | Existing JSON + CSV buttons stay, relabelled as a full backup with no options. |

---

## Decisions (settled — don't reopen)

1. **Account panel keeps JSON + CSV**, relabelled "Download JSON (full backup)" / "Download CSV (full backup)", with copy pointing to the Stats tab for choices. No options live there.
2. **Daily Summary carries the full journal text**, not an excerpt (this supersedes the 100-character excerpt in the original roadmap).
3. **No "primary mood" column.** One `moods` column, in the order the moods were picked.
4. **"Today" anchors the presets**, matching the prototype: *This month* = the 1st of the current calendar month to today; *Last 3 months* = the 1st of the month two months back, to today; *This year* = 1 Jan to today. They do **not** follow the month/year you are currently browsing in the app.
5. **Only logged days produce rows.** A day counts as logged if it has at least one mood, habit, sleep value or journal text. A weather-only row does not count.

---

## What the prototype hides (read before building)

The prototype generates sample data in the page, so it never had to fetch anything. The real app does:

- **App state only holds the current month.** `useEntries` loads one month at a time (`loadMonth`), so *Last 3 months*, *This year* and *Custom* cannot be built from React state. The original roadmap line "uses data already loaded in React state" is wrong. The sheet needs its own fetch (Step 1).
- **App state hides deleted moods and habits.** `useUserMoods` / `useUserHabits` filter `deleted_at IS NULL`. The prototype promises names for deleted ones ("Moods and habits show the names you gave them, including ones you've since deleted"), so name lookups must come from an **unfiltered** fetch of `user_moods` / `user_habits`, exactly as `exportAllData` already does.
- **Supabase caps responses at 1,000 rows.** A custom range over several years can exceed it. Page the query (the existing `fetchAll` helper pages; Step 1 extends it).
- **The existing `Toast` is a red error banner** (`role="alert"`, dark red). It is not suitable for "Downloaded 214 rows". See Step 4 for the small deviation from the prototype.

---

## CSV formats

All three use the existing `csvCell` quoting and formula-injection protection (cells starting `= + - @ \t \r` get a leading `'`). Dates are `YYYY-MM-DD`. Rows are ordered oldest to newest.

| Type | Columns | Rows |
|---|---|---|
| **Daily Summary** | `date, moods, habits_done, habits, sleep_hours, journal` | One per logged day. `moods` and `habits` are `"; "`-joined names. `habits_done` is the count. |
| **Habits Detail** | `date, habit, completed` | One per habit per logged day, `yes` / `no`. The habit list is every currently active habit **plus** any habit id that appears in the range's entries (so deleted habits with history still show). Habit order follows `sort_order`, with deleted ones last. |
| **Mood Log** | `date, order, mood, all_moods_that_day` | One per mood logged, `order` = 1, 2, 3 (pick order). |

**Name resolution:** `name ?? id`. If an id has no matching definition at all, the raw id is written rather than an empty cell (same fallback as `entriesToCsv`).

**File name:** `varatrac-{daily|habits|moods}-{today as YYYY-MM-DD}.csv`.

**Summary line** (above the button): `{rows} rows · {days} logged days · {from} to {to}`. Singular forms for 1. Rows is the row count of the *selected type*, days is logged days in range.

**Blocked states** (Download disabled, summary turns red):
- Custom range where From is after To: `"From" must be on or before "To".`
- No logged days in range: `No logged days in this range — nothing to export.`
- Custom with an empty or invalid date: treat as the first case.

---

## Files

| File | Change |
|---|---|
| `src/exportCsv.js` | **New.** Pure functions, no React, no Supabase: `rangeBounds(range, today, custom)`, `buildCsv(type, { entries, moods, habits })`, `exportFilename(type, today)`, `isLogged(entry)`. Imports `csvCell` from `supabase.js`. |
| `src/supabase.js` | Export `csvCell`. Add `fetchEntriesInRange(fromDate, toDate)` and `fetchDefinitions()` (all moods + habits including soft-deleted). Let `fetchAll` accept an optional filter callback. Existing exports unchanged. |
| `src/components/ExportSheet.jsx` | **New.** The bottom sheet UI. |
| `src/components/StatsTab.jsx` | Add the Export data button and render `ExportSheet` when open. |
| `src/components/AccountPanel.jsx` | Relabel the two buttons, update the helper copy. Behaviour unchanged. |
| `src/exportCsv.test.js` | **New.** Pure-function tests. |
| `src/components/ExportSheet.test.jsx` | **New.** Component tests with `// @vitest-environment jsdom`. |
| `src/account.test.jsx` | Update any assertion that reads the old button labels. |

No change to `App.jsx` is required: `ExportSheet` fetches for itself and does not need `userId` (RLS scopes every query).

---

## Step 1 — `supabase.js`: fetch by date range

Dates are stored as three int columns (`year`, `month`, `day`), so a range can't be a single `.gte()/.lte()`. Fetch by year, then trim to the exact range in JS (a range is at most a few years, so this is cheap).

```js
// fetchAll gains an optional `refine(query)` hook so callers can add filters
// while keeping the 1,000-row paging.
async function fetchAll(table, orderCols, refine = q => q) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    let q = refine(supabase.from(table).select("*"));
    for (const c of orderCols) q = q.order(c, { ascending: true });
    const { data, error } = await q.range(from, from + PAGE - 1);
    if (error) return { error };
    rows.push(...data);
    if (data.length < PAGE) return { rows };
  }
}

// Entries between two dates, inclusive. `from` / `to` are Date objects (local midnight).
export async function fetchEntriesInRange(from, to) {
  const res = await fetchAll("entries", ["year", "month", "day"],
    q => q.gte("year", from.getFullYear()).lte("year", to.getFullYear()));
  if (res.error) { console.error("fetchEntriesInRange:", res.error); return { error: res.error }; }
  const key = e => e.year * 10000 + e.month * 100 + e.day;
  const lo = key({ year: from.getFullYear(), month: from.getMonth() + 1, day: from.getDate() });
  const hi = key({ year: to.getFullYear(),   month: to.getMonth() + 1,   day: to.getDate() });
  return { entries: res.rows.filter(e => key(e) >= lo && key(e) <= hi) };
}

// Every mood and habit the user has ever defined, including soft-deleted ones,
// so history keeps its names. (App state deliberately hides deleted ones.)
export async function fetchDefinitions() {
  const [moods, habits] = await Promise.all([
    fetchAll("user_moods",  ["sort_order"]),
    fetchAll("user_habits", ["sort_order"]),
  ]);
  const failed = [moods, habits].find(r => r.error);
  if (failed) { console.error("fetchDefinitions:", failed.error); return { error: failed.error }; }
  return { moods: moods.rows, habits: habits.rows };
}
```

Check the mock in `account.test.jsx` first: it stubs `select().order().range()`. Adding `.gte()/.lte()` means the mock chain needs those methods too (return `chain`) or the existing tests break.

`month` in `entries` is **1-based** (`monthIdx + 1`); `Date.getMonth()` is 0-based. The `+ 1` above is deliberate.

---

## Step 2 — `src/exportCsv.js`: pure logic

Keep this file free of React and Supabase so it is trivially testable. Mirror the prototype's `TYPES` / `bounds` logic:

```js
import { csvCell } from "./supabase.js";   // the one formula-safe quoting function

export const EXPORT_TYPES = {
  daily:  { name: "Daily Summary", desc: "One row per day: moods (in the order you picked them), habits done, sleep and your full journal entry." },
  habits: { name: "Habits Detail", desc: "One row per habit per day, marked yes or no. Best for spotting patterns." },
  moods:  { name: "Mood Log",      desc: "One row per mood logged, in the order you picked them, with the other moods from the same day." },
};

export const isLogged = e =>
  (e.moods?.length > 0) || (e.habits?.length > 0) || e.sleep_hours != null || !!e.journal_text;

export function rangeBounds(range, today, custom) { /* month | 3mo | year | custom → [from, to] Dates, or null if invalid */ }
export function buildCsv(type, { entries, moods, habits }) { /* header + rows → csvCell → join("\n") */ }
export function exportFilename(type, today) { /* varatrac-daily-2026-10-17.csv */ }
```

Notes for the build:
- `entries` passed to `buildCsv` is already filtered to logged days and sorted; `buildCsv` itself should not re-fetch or re-sort.
- Parse the custom `<input type="date">` values as **local** dates (`new Date(y, m - 1, d)`), not `new Date("2026-09-01")` (which is UTC and can land on the previous day west of UTC).
- Format dates by hand with `padStart`, never `toISOString().slice(0, 10)` (same UTC trap).
- Include a header row even when there are zero data rows. (The UI blocks that case anyway, so this is just a safe default.)

---

## Step 3 — `ExportSheet.jsx`

A fixed-position bottom sheet in the same style as the shape picker and `AccountPanel` (scrim, rounded top, `zIndex: 400`), inline styles and `--vt-*` tokens only. No new tokens, no CSS file.

**Props:** `{ accent, onClose }` (`accent` is the month accent for the selected-state highlight; fall back to `var(--vt-accent)`).

**State:** `range` (default `"month"`), `type` (default `"daily"`), `custom` (`{ from, to }` strings, default first of last month to today), `data` (`{ entries, moods, habits }`), `loading`, `error`, `done` (row count after a successful download).

**Behaviour:**

1. **Fetch once on open**, not on every click. Fetch all of this user's entries for the widest range needed, then filter in memory as the controls change. Simplest correct version: when the sheet opens, call `fetchDefinitions()` and `fetchEntriesInRange(jan 1 of last year, today)` in parallel. If *Custom* reaches earlier than that, re-fetch when the custom From moves outside the loaded window. Show a small "Loading…" in the summary line meanwhile and keep Download disabled.
2. **Recompute** the filtered entries, rows, and summary line from `data` whenever `range`, `type` or `custom` changes (a `useMemo`; no extra fetches).
3. **Download** builds the CSV string with `buildCsv`, then uses the same Blob + temporary `<a download>` pattern as `AccountPanel`'s `download()` helper (including the delayed `URL.revokeObjectURL`). If that helper isn't shared yet, copy the six lines rather than refactoring `AccountPanel` in this guide.
4. **Errors:** if either fetch fails, show `Couldn't prepare your export. Please try again.` inline (red, `role="alert"`) and leave the sheet open. If building the CSV throws, show the same message.
5. **Accessibility:** `role="dialog"`, `aria-modal="true"`, `aria-label="Export data"`; Escape and scrim-click close; the × button has `aria-label="Close"`. The range and type buttons use `aria-pressed`.
6. **Privacy line**, verbatim: `Your data is downloaded directly to your device and never shared with anyone.`

**Deviation from the prototype (flag for review):** the prototype confirms with a toast, "Downloaded N rows". The existing `Toast` is a red error banner, and adding a success variant touches App-level plumbing for one line of text. Instead, after a successful download the sheet stays open and the summary line is replaced with `Downloaded {n} rows ✓` for a few seconds. The browser's own download UI is the real confirmation. If you'd rather have a proper success toast, add a `tone` prop to `Toast` and a `showSuccess` to `useToast` as a follow-up; it is not needed here.

---

## Step 4 — `StatsTab.jsx` and `AccountPanel.jsx`

**StatsTab:** add one `useState(false)` for the sheet and, after the last section (habit bars), a button row matching the prototype: a top border, then a full-width button reading **Export data** on the left and `CSV for a spreadsheet or your therapist ›` in smaller tertiary text on the right. Render `<ExportSheet accent={month.accent} onClose={...} />` when open.

**AccountPanel:** change only text.

- Button labels: `Download JSON (full backup)` / `Download CSV (full backup)` (busy states stay `Preparing…`).
- Helper paragraph: `Full backup of everything you've logged, all dates, no options. Want to pick a date range or what's included? Use Export data in the Stats tab.`

Do not change `exportAllData`, `entriesToCsv`, or the `varatrac-entries-…csv` / `varatrac-export-….json` file names. People may already have scripts or habits around them.

---

## Tests

Target: **97 → roughly 115** (the existing 97 must keep passing unchanged except label assertions).

`src/exportCsv.test.js` (pure, no jsdom):
- `rangeBounds` for each preset with a fixed `today` (including the January edge for *Last 3 months* crossing a year boundary, and *This year* on 1 Jan).
- `rangeBounds` custom: valid, From after To, empty string, invalid date.
- Local-date parsing: a custom date string never shifts by a day.
- `isLogged`: each of moods / habits / sleep (including `0`) / journal alone is logged; weather-only and fully empty are not. **Sleep `0` is a value, not "unset"** — keep `!= null`.
- `buildCsv` per type against a small fixed fixture. Assert exact output for at least one row of each, including pick order for moods (`[3, 1]` → `Low; Joyful`).
- Deleted mood and deleted habit still resolve to their names; an unknown id falls back to the raw id.
- Habits Detail includes a deleted habit only when it appears in the range, and orders deleted ones last.
- Quoting and injection: a journal entry with a comma, a quote and a newline round-trips; `=HYPERLINK("x")` and `-1+1` and `@SUM(A1)` are neutralised.
- `exportFilename` for all three types.

`ExportSheet.test.jsx` (jsdom; mock `supabase.js` fetchers):
- Renders the three types and four ranges; defaults to Daily Summary / This month.
- Switching range or type updates the summary line with no new fetch (assert fetch call count stays at 1 pair).
- Empty range disables Download and shows the red message; custom From > To does the same.
- Download calls `URL.createObjectURL` once with a Blob of type `text/csv;charset=utf-8`, and the anchor's `download` attribute matches `exportFilename`.
- Fetch failure shows the error and leaves the sheet open; Download stays disabled.
- Escape and scrim click close it; clicks inside the sheet don't.

`account.test.jsx`: update the label assertions. Add one test that `exportAllData` and `entriesToCsv` behave exactly as before (existing tests already cover this; just make sure they still pass).

---

## Verify

- `npm test` and `npm run build` pass.
- In the running app (`npm run dev`), with real data:
  - Open Stats, tap **Export data**. Try each range and each type; the summary line and the first few rows of a downloaded file agree.
  - Open a downloaded Daily Summary in a spreadsheet: journal entries with commas and line breaks stay in one cell; a test entry starting with `=` shows as text, not a formula.
  - Delete a test habit that has history, then export Habits Detail for a range that includes it: it is still named, not blank or an id.
  - Pick a custom range that spans a year boundary.
  - Dark mode, and a narrow phone width (the sheet scrolls rather than clipping).
  - Account panel: both buttons still download, with the new labels and the same file names as before.
- Compare one export side by side with the prototype's preview table for the same shape of data.
- Test on the installed iPhone PWA: the download behaves (iOS opens the CSV in a preview/share sheet rather than saving silently — that is normal, not a bug).

---

## Gotchas to expect

- **`entries.month` is 1-based, `Date.getMonth()` is 0-based.** One missing `+ 1` exports the wrong month with no error.
- **UTC date traps.** `new Date("2026-09-01")` and `toISOString().slice(0, 10)` are both UTC; in the evening in US time zones they give tomorrow's date. Build and format dates from local parts.
- **Fetch bounds on year only.** The query narrows by `year`; the exact day range is applied in JS. Don't "optimise" this into a month filter without handling ranges that span years.
- **Soft-deleted definitions must be fetched unfiltered** for name lookups. Reusing `userMoods` / `userHabits` from app state silently drops names for deleted ones.
- **Two CSV paths now exist** (`entriesToCsv` for the full backup, `exportCsv.js` for the Stats export). They share `csvCell` and must keep sharing it. Don't copy the quoting logic.
- **Journal text is sensitive.** The file lands on the device and, on iOS, can be shared from the preview sheet. The privacy line says the app never sends it anywhere; it can't say what the user does with the file.
- **Report-only CSP** (`vercel.json` headers): Blob downloads via `<a download>` are not covered by `connect-src` or `script-src`, so no CSP change is needed. If CSP is later enforced, re-check this.
- **Sleep `0` and other falsy values.** Use `!= null` checks, not truthiness, when deciding whether a day is logged or a cell is empty.
