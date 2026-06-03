# Guide 02 — Year Navigation

**Goal:** Replace the hardcoded `const YEAR = 2026` with React state and add prev/next year UI to the header. No schema changes — the `entries` table already has a `year` column.

**Time estimate:** 30–45 minutes

**Dependencies:** Guide 01 complete ✅

---

## Step 1: Audit — find every reference to `YEAR`

Before touching anything, run this in the VS Code terminal to see every occurrence:

```bash
grep -n "YEAR" /Users/you/Documents/mood-tracker-app/src/App.jsx
```

You should see: the constant declaration, references in `loadMonth`, references in `upsertDay`, and `today.getFullYear() === year` comparisons inside child components (`MoodTab`, `HabitsTab`). Note which child components reference `year` — you'll need to pass it as a prop to each one.

---

## Step 2: Replace the constant with state

Find and delete:
```js
const YEAR = 2026;
```

Add `year` state next to your other state declarations at the top of the `App` component:

```js
const [year, setYear] = useState(new Date().getFullYear());
```

---

## Step 3: Fix all `YEAR` references in App-level functions

Replace every `YEAR` (caps) with `year` (state variable) in `loadMonth` and any other App-level function. The `upsertDay` call inside `upsert` should already pass `year` — verify it reads:

```js
const upsert = useCallback((day, fields) => {
  return upsertDay(year, monthIdx + 1, day, { ... });
}, [year, monthIdx, moodData, habitData, sleepData, journalData]);
```

If `year` is missing from the `useCallback` dependency array, add it now.

---

## Step 4: Add `year` to the data-loading `useEffect`

Find the `useEffect` that calls `loadMonth` and add `year` to its dependency array so data reloads when the year changes:

```js
useEffect(() => {
  if (!session) return;
  loadMonth(year, monthIdx + 1).then(({ moodData: m, habitData: h, sleepData: s, journalData: j }) => {
    setMoodData(m || {});
    setHabitData(h || {});
    setSleepData(s || {});
    setJournalData(j || {});
  });
}, [session, monthIdx, year]); // ← year added
```

---

## Step 5: Pass `year` as a prop to child components that reference it

Any child component with a `today.getFullYear() === year` comparison will crash with
`ReferenceError: year is not defined` — child components are separate functions outside
the App closure and cannot access App state directly.

**MoodTab** — update signature and render call:
```js
// Signature:
function MoodTab({ month, monthIdx, year, moodData, toggleMood }) {

// Render call (~line 1080):
{tab === "mood" && <MoodTab month={month} monthIdx={monthIdx} year={year} moodData={moodData} toggleMood={toggleMood} />}
```

**HabitsTab** — same pattern:
```js
// Signature:
function HabitsTab({ month, monthIdx, year, habitData, sleepData, toggleHabit, updateSleep }) {

// Render call:
{tab === "habits" && <HabitsTab month={month} monthIdx={monthIdx} year={year} habitData={habitData} sleepData={sleepData} toggleHabit={toggleHabit} updateSleep={updateSleep} />}
```

> **Why only these two?** `JournalTab` and `StatsTab` receive already-loaded data and don't
> independently compute "is today in this view." Only pass `year` where a component needs it.

After making these changes, run:
```bash
grep -n "year" /Users/you/Documents/mood-tracker-app/src/App.jsx
```
Scan the results for any child component function that references `year` without receiving
it as a prop. Fix any you find before continuing.

---

## Step 6: Add the year navigation UI

Find the month nav block (the `div` with `ref={navRef}`). Insert the year nav
**immediately above** it:

```jsx
{/* Year nav */}
<div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "12px", padding: "14px 14px 0" }}>
  <button onClick={() => setYear(y => y - 1)} style={{
    background: "none", border: "none", cursor: "pointer",
    fontSize: "16px", color: "var(--vt-text-tertiary)", padding: "4px 8px", lineHeight: 1,
  }}>‹</button>
  <span style={{
    fontFamily: "'DM Sans', sans-serif", fontSize: "13px", fontWeight: "500",
    color: "var(--vt-text-tertiary)", letterSpacing: "0.08em", minWidth: "36px", textAlign: "center",
  }}>{year}</span>
  <button onClick={() => setYear(y => y + 1)} style={{
    background: "none", border: "none", cursor: "pointer",
    fontSize: "16px", color: "var(--vt-text-tertiary)", padding: "4px 8px", lineHeight: 1,
  }}>›</button>
</div>

{/* Month nav */}
<div ref={navRef} ...
```

---

## Step 7: Test locally

```bash
npm run dev
```

1. Year nav renders above the month strip
2. Click `‹` — year decrements, data reloads (empty for past years), no console errors
3. Click `›` — year increments, no errors
4. Log a mood in 2026 — verify it saves and persists on refresh
5. Navigate to 2025 — verify no crash and no stale 2026 data appears

---

## Step 8: Commit and push

```bash
cd /Users/you/Documents/mood-tracker-app
git add .
git commit -m "Guide 02: Year navigation — replace hardcoded YEAR with state, add year nav UI"
git push
```

Vercel deploys in ~60 seconds. Spot-check on the live URL.

---

## What We Did Not Do (Intentionally)

- **Month does not reset to January when changing years.** Staying on the current month
  when navigating years is reasonable UX and requires no extra logic. Revisit only if
  users find it confusing.
- **No upper/lower bound on year.** Navigating to 2019 or 2099 returns empty data
  gracefully. A guard adds complexity with no real benefit.
- **No year displayed in the month header.** The year nav row is the canonical indicator.
  Duplicating it adds noise.

---

## New Gotcha

- **Child components referencing `year` will crash at runtime, not compile time.**
  `year` lives in App state and is not in scope inside sibling function components.
  Any `today.getFullYear() === year` inside a child throws `ReferenceError: year is not defined`.
  Fix: pass `year` as a prop. Always run `grep -n "year" src/App.jsx` after adding new
  state to catch stray references in child components before testing.

---

## Final Checklist

- [ ] `grep -n "YEAR" src/App.jsx` returns zero results
- [ ] Year nav UI renders above month strip
- [ ] Changing year reloads data without console errors
- [ ] Mood logging still works in current year
- [ ] Pushed to GitHub, Vercel deployment green
- [ ] CLAUDE.md updated: Guide 02 ✅ in checklist, new gotcha added, changelog entry added
- [ ] Updated CLAUDE.md pasted into Claude Project Instructions
