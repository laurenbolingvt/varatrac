# Guide 03 — Customizable Moods

> **Status:** Complete.
> **Actual time:** ~4 hours across design, audit, and implementation
> **Dependencies:** Guide 01 (upsertDay fix) and Guide 02 (year as React state) complete.
> **Unlocks:** Guide 04 (Customizable Habits) follows the same pattern.

---

## What This Guide Built

Users can open a bottom-sheet drawer from the Mood tab via a "✦ Edit" button. From there they can rename any mood (free-text input; emoji welcome), pick from 5 preset colors or open a native color picker for a custom hex, reorder by drag-and-drop, soft-delete moods (historical data stays intact), and add new ones up to a cap of 12. Changes commit atomically on "Save changes." The mood legend strip, journal calendar dots, mood picker popover, and Stats tab all reflect the user's custom moods.

This guide also included a full **refactor of App.jsx into a component folder structure**, triggered by the file reaching 1,301 lines mid-implementation.

---

## Pre-Flight Check

Before writing any code, confirm all of the following in your terminal:

```bash
cd /Users/you/Documents/mood-tracker-app
npm run dev          # should start clean on localhost:5173
git status           # should be clean (no uncommitted changes)
git log --oneline -3 # Guide 02 commit should be at the top
```

If `git status` shows changes, commit or stash them before starting.

---

## Part 1 — Database Schema

### 1a. Create the `user_moods` table

Open the Supabase dashboard → SQL Editor → New query. Paste and run:

```sql
-- ── user_moods ──────────────────────────────────────────────────────────────
-- One row per mood per user.
-- mood_id is bigint so Date.now() values (13 digits) fit safely.
-- soft-delete via deleted_at: deleted moods stay resolvable for historical entries.

CREATE TABLE IF NOT EXISTS user_moods (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mood_id      bigint      NOT NULL,
  name         text        NOT NULL CHECK (char_length(trim(name)) >= 1),
  color        text        NOT NULL CHECK (color ~ '^#[0-9a-fA-F]{6}$'),
  sort_order   int         NOT NULL DEFAULT 0,
  deleted_at   timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, mood_id)
);

ALTER TABLE user_moods ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own moods"
  ON user_moods FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
```

> **Schema decisions:**
> - `mood_id bigint` — `int` maxes at ~2 billion; `Date.now()` produces 13-digit values that exceed it. Bigint is required for new user-created moods.
> - `name CHECK` — DB-level guard against empty names. The UI also validates, but the DB is the final line of defense.
> - `color CHECK` — enforces 6-digit hex only. Prevents CSS variable strings or malformed values from silently breaking SVG fills.
> - `deleted_at` — soft-delete. Deleted moods are hidden from the UI but stay in the table so historical `entries.moods` arrays remain resolvable.
> - No `emoji` column — dropped from the design. Name is a free-text field; users can type emoji directly into it.

### 1b. Create the `user_settings` table

This table prevents the mood-seeding race condition. It acts as an idempotent flag — once seeding runs successfully, it never runs again even if the user opens the app on two devices simultaneously.

```sql
-- ── user_settings ────────────────────────────────────────────────────────────
-- One row per user. Will grow over time:
-- Guide 06 adds ai_enabled boolean for the Internal Weather AI tier.

CREATE TABLE IF NOT EXISTS user_settings (
  user_id      uuid    PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  moods_seeded boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE user_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own settings"
  ON user_settings FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
```

> **Why a separate table and not Supabase user metadata?** Supabase's `auth.users` metadata lives outside RLS and isn't the right place for app state. A `user_settings` table is typed, RLS-protected, and easy to extend. Guide 06 adds `ai_enabled boolean` to this same table.

### 1c. Verify both tables exist

```sql
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public'
AND table_name IN ('user_moods', 'user_settings');
-- Should return 2 rows
```

---

## Part 2 — File Structure Refactor

During implementation, `App.jsx` reached 1,301 lines. Per the CLAUDE.md rule (split at ~1,000 lines), the file was split into a component folder structure before continuing.

### 2a. Create the folder structure

```bash
mkdir -p src/components/shapes
touch src/supabase.js \
      src/constants.js \
      src/components/shapes/index.jsx \
      src/components/LoginScreen.jsx \
      src/components/MoodTab.jsx \
      src/components/MoodDrawer.jsx \
      src/components/HabitsTab.jsx \
      src/components/JournalTab.jsx \
      src/components/StatsTab.jsx
```

### 2b. Final file structure

```
src/
├── App.jsx                          — auth, state, data functions, routing only (~200 lines)
├── supabase.js                      — client init + loadMonth
├── constants.js                     — MONTH_DATA, DEFAULT_MOODS, HABITS
└── components/
    ├── shapes/
    │   └── index.jsx                — all 12 SVG shapes + resolveMoodColor
    ├── LoginScreen.jsx
    ├── MoodTab.jsx                  — includes MoodPicker popover
    ├── MoodDrawer.jsx               — the Guide 03 drawer (new)
    ├── HabitsTab.jsx
    ├── JournalTab.jsx               — includes JournalEntry overlay
    └── StatsTab.jsx                 — includes SleepScatter chart
```

### 2c. What each file exports

**`src/supabase.js`** — exports `supabase` (the client) and `loadMonth(year, month)`.

**`src/constants.js`** — exports `MONTH_DATA`, `DEFAULT_MOODS`, `HABITS`.

**`src/components/shapes/index.jsx`** — exports all 12 shape components, the `SHAPES` lookup map, and `resolveMoodColor`.

All component files use default exports. `JournalTab.jsx` additionally named-exports `JournalEntry` so App can render it as a full-screen overlay independently.

---

## Part 3 — Bugs Fixed During Refactor

These were caught during the split and corrected in the new files. Documented here as gotchas.

**1. Duplicate `saveMoods` function** — the file had two `async function saveMoods` declarations. The first (incomplete, missing soft-delete logic) was removed. The second (complete) was kept.

**2. Duplicate `useEffect` auth blocks** — the file had two auth `useEffect` calls. The first set `currentUser` but didn't call `loadUserMoods`. The second was correct. The first was removed.

**3. `currentUser` state declared inside `LoginScreen`** — four state declarations (`currentUser`, `userMoods`, `moodsLoading`, `moodsError`) were mistakenly placed inside `LoginScreen` instead of `App`. Moved to `App`.

**4. `upsertDay` at module scope referencing component state** — `upsertDay` was defined outside the `App` component but referenced `currentUser`, which only exists inside it. Moved inside `App`.

**5. `session` vs `currentUser` confusion** — `App` had `const [session, setSession] = useState(undefined)` but the auth `useEffect` set `currentUser`, not `session`. The `loadMonth` useEffect guarded on `if (!session)` which never triggered. Resolved by using `currentUser` throughout: `undefined` = loading, `null` = signed out, object = signed in.

**6. `formatEntryDate` used module-scope `year` variable** — the function referenced `year` from the outer module scope (which doesn't exist) instead of receiving it as a prop. Fixed in `JournalEntry` by passing `year` as a prop and using it directly.

---

## Part 4 — Key Implementation Details

### DEFAULT_MOODS (in `constants.js`)

Colors are resolved hex values — never CSS custom properties. The `user_moods` table stores `color text`, and SVG `fill` attributes cannot evaluate CSS variables. All colors must be raw hex.

```js
export const DEFAULT_MOODS = [
  { mood_id: 1, name: "Happy",   color: "#C8A96E", sort_order: 0 },
  { mood_id: 2, name: "Sad",     color: "#4A6080", sort_order: 1 },
  { mood_id: 3, name: "Tired",   color: "#7AAA8A", sort_order: 2 },
  { mood_id: 4, name: "Meh",     color: "#8BADC0", sort_order: 3 },
  { mood_id: 5, name: "Anxious", color: "#607088", sort_order: 4 },
  { mood_id: 6, name: "Annoyed", color: "#2E3A5C", sort_order: 5 },
  { mood_id: 7, name: "Loved",   color: "#B07A8A", sort_order: 6 },
];
```

### Auth pattern (in `App.jsx`)

`currentUser` is cached in React state via `onAuthStateChange`. `upsertDay` and `saveMoods` use it directly. No component calls `supabase.auth.getUser()` on writes — that was a per-keystroke network call in the old code.

```js
const [currentUser, setCurrentUser] = useState(undefined);

useEffect(() => {
  supabase.auth.getSession().then(({ data: { session } }) => {
    const user = session?.user ?? null;
    setCurrentUser(user);
    if (user) loadUserMoods(user.id);
  });

  const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
    const user = session?.user ?? null;
    setCurrentUser(user);
    if (user) loadUserMoods(user.id);
    if (!user) { setUserMoods([]); setMoodsLoading(false); }
  });

  return () => subscription.unsubscribe();
}, []);
```

### Seeding (in `App.jsx` → `loadUserMoods`)

Seeds exactly once, guarded by `user_settings.moods_seeded`. Both the seed upsert and the flag upsert are idempotent — safe if two devices race.

```js
async function loadUserMoods(userId) {
  setMoodsLoading(true);
  setMoodsError(null);
  try {
    const { data: settings, error: settingsError } = await supabase
      .from("user_settings")
      .select("moods_seeded")
      .eq("user_id", userId)
      .maybeSingle();
    if (settingsError) throw settingsError;

    if (!settings?.moods_seeded) {
      const seedRows = DEFAULT_MOODS.map(m => ({ ...m, user_id: userId }));
      const { error: seedError } = await supabase
        .from("user_moods")
        .upsert(seedRows, { onConflict: "user_id,mood_id" });
      if (seedError) throw seedError;

      const { error: flagError } = await supabase
        .from("user_settings")
        .upsert(
          { user_id: userId, moods_seeded: true, updated_at: new Date().toISOString() },
          { onConflict: "user_id" }
        );
      if (flagError) throw flagError;
    }

    const { data: moods, error: loadError } = await supabase
      .from("user_moods")
      .select("mood_id, name, color, sort_order")
      .eq("user_id", userId)
      .is("deleted_at", null)
      .order("sort_order", { ascending: true });
    if (loadError) throw loadError;

    setUserMoods(moods ?? []);
  } catch (err) {
    console.error("loadUserMoods:", err);
    setMoodsError("Couldn't load your moods. Reload to try again.");
    setUserMoods(DEFAULT_MOODS); // fallback so app isn't broken
  } finally {
    setMoodsLoading(false);
  }
}
```

### saveMoods (in `App.jsx`)

Validates client-side, soft-deletes removed moods, then upserts the full ordered list. `sort_order` is always written as the array index (0, 1, 2…) — no ties, no gaps, deterministic order forever.

```js
async function saveMoods(editedMoods) {
  if (!currentUser) return { error: "Not logged in" };

  for (const m of editedMoods) {
    if (!m.name || m.name.trim().length === 0)
      return { error: "Every mood needs a name." };
    if (!/^#[0-9a-fA-F]{6}$/.test(m.color))
      return { error: `Invalid color "${m.color}". Must be a 6-digit hex like #FF5733.` };
  }
  if (editedMoods.length > 12)
    return { error: "You can have a maximum of 12 moods." };

  // Soft-delete moods removed in the drawer
  const editedIds  = new Set(editedMoods.map(m => m.mood_id));
  const currentIds = new Set(userMoods.map(m => m.mood_id));
  const deletedIds = [...currentIds].filter(id => !editedIds.has(id));

  if (deletedIds.length > 0) {
    const { error: deleteError } = await supabase
      .from("user_moods")
      .update({ deleted_at: new Date().toISOString() })
      .eq("user_id", currentUser.id)
      .in("mood_id", deletedIds);
    if (deleteError) return { error: "Couldn't remove that mood. Please try again." };
  }

  // Upsert full list with fresh sort_order
  const upsertRows = editedMoods.map((m, i) => ({
    user_id: currentUser.id, mood_id: m.mood_id,
    name: m.name.trim(), color: m.color.toLowerCase(),
    sort_order: i, deleted_at: null,
  }));

  const { error } = await supabase
    .from("user_moods")
    .upsert(upsertRows, { onConflict: "user_id,mood_id" });

  if (error) return { error: "Couldn't save your moods. Please try again." };

  setUserMoods(editedMoods.map((m, i) => ({ ...m, sort_order: i })));
  return { error: null };
}
```

---

## Part 5 — MoodDrawer UI Notes

The drawer (`src/components/MoodDrawer.jsx`) is a bottom-sheet that slides up from the bottom of the screen. Key implementation details:

**Expanded row overflow fix:** The mood row wrapper uses `overflow: "visible"` (not `"hidden"`) so the expanded color list isn't clipped. The expanded section has `borderRadius: "0 0 10px 10px"` and `background: "var(--vt-bg-secondary)"` to maintain visual continuity without the parent clipping it.

**New mood IDs:** `Date.now()` is used as the `mood_id` for new moods. This is safe because the DB column is `bigint`, and `Date.now()` produces 13-digit values that fit comfortably. Two moods created in the same millisecond on the same device is not a realistic scenario.

**Draft pattern:** The drawer maintains a local `draft` state copy of `userMoods`. Changes stay in draft until "Save changes" is tapped. If the user dismisses with unsaved changes, `window.confirm` prompts before discarding.

**Color preset names used:**
- Golden `#FFCA3A`
- Cornflower `#6A9BF5`
- Meadow `#8AC926`
- Coral `#FF7D6B`
- Lavender `#C084F5`

---

## Part 6 — Props Threading Summary

Every component that needs mood data receives `userMoods` as a prop from `App`. No component reads from a hardcoded `MOODS` constant.

| Component | New props added |
|---|---|
| `MoodTab` | `userMoods`, `moodsLoading`, `moodsError`, `onEditMoods` |
| `MoodPicker` (inside MoodTab) | `userMoods` |
| `JournalTab` | `userMoods` |
| `JournalEntry` (inside JournalTab) | `userMoods`, `year` |
| `StatsTab` | `userMoods` |
| Bottom legend bar (in App) | reads `userMoods` directly |

The `id` field from the old `MOODS` constant is now `mood_id` throughout. Any lookup that was `MOODS.find(m => m.id === x)` is now `userMoods.find(m => m.mood_id === x)`.

---

## Part 7 — Commit

```bash
git add .
git commit -m "Guide 03: Customizable moods — component refactor, user_moods table, seeding, MoodDrawer, soft-delete"
git push
```

Vercel auto-deploys within ~60 seconds.

---

## Final Checklist

**Database**
- [ ] `user_moods` table created with `bigint mood_id`, name CHECK, color CHECK, `deleted_at`
- [ ] `user_settings` table created with `moods_seeded` boolean
- [ ] RLS enabled and policies verified on both tables

**Refactor**
- [ ] `src/supabase.js` created
- [ ] `src/constants.js` created
- [ ] `src/components/shapes/index.jsx` created
- [ ] `src/components/LoginScreen.jsx` created
- [ ] `src/components/MoodTab.jsx` created (includes MoodPicker)
- [ ] `src/components/MoodDrawer.jsx` created
- [ ] `src/components/HabitsTab.jsx` created
- [ ] `src/components/JournalTab.jsx` created (includes JournalEntry)
- [ ] `src/components/StatsTab.jsx` created (includes SleepScatter)
- [ ] `src/App.jsx` replaced with clean orchestration-only version

**Bug fixes applied**
- [ ] Duplicate `saveMoods` removed
- [ ] Duplicate auth `useEffect` removed
- [ ] `currentUser` state moved from `LoginScreen` to `App`
- [ ] `upsertDay` moved inside `App` component
- [ ] `session` vs `currentUser` confusion resolved
- [ ] `formatEntryDate` receives `year` as prop (no longer references module scope)

**Data layer**
- [ ] `currentUser` cached via `onAuthStateChange` — no `getUser()` on writes
- [ ] `loadUserMoods` seeds defaults exactly once (idempotent)
- [ ] `saveMoods` writes full `sort_order` sequence on every save
- [ ] Soft-delete: removed moods get `deleted_at`, not hard-deleted
- [ ] Client-side validation: empty name blocked, invalid color blocked, 12-mood cap enforced

**Drawer UI**
- [ ] Opens from "✦ Edit" button in Mood tab header
- [ ] Color dot shows current color; tapping row reveals 5 presets + custom picker vertically
- [ ] Expanded row uses `overflow: "visible"` — color list scrolls correctly
- [ ] Name is a text input with emoji-friendly placeholder
- [ ] Drag-to-reorder works
- [ ] Delete button disabled when only 1 mood remains
- [ ] Unsaved-changes confirmation on dismiss when `isDirty`
- [ ] Save error displays inline above Save button
- [ ] Save button shows "Saving…" while in-flight

**Integration**
- [ ] Mood tab legend strip uses `userMoods`
- [ ] Mood picker popover uses `userMoods` (key is `mood_id`, not `id`)
- [ ] Journal calendar dots use `userMoods`
- [ ] Stats tab mood distribution uses `userMoods`
- [ ] Loading state visible in Mood tab while moods fetch
- [ ] Error state visible if `loadUserMoods` fails (falls back to defaults)

**Smoke test**
- [ ] Log in fresh → 7 default moods appear, seeded once
- [ ] Rename a mood, change its color, save → legend and picker update immediately
- [ ] Add a new mood → appears in legend and picker
- [ ] Delete a mood → disappears from UI; old entries still display correctly (soft-delete working)
- [ ] Reorder moods → order persists after page reload
- [ ] Log in on a second device → same moods appear, not re-seeded

**Maintenance**
- [ ] CLAUDE.md Phase 2 checklist updated (Guide 03 checked off)
- [ ] CLAUDE.md Gotchas section updated with new lessons from this session
- [ ] CLAUDE.md Changelog entry added
- [ ] Updated CLAUDE.md pasted into Claude Project Instructions

---

## Gotchas Captured

**CSS variables cannot be stored in the database.** The old `MOODS` constant used `var(--vt-mood-joy)` style colors. These look fine in inline styles but are meaningless as stored text. The `user_moods` table stores raw 6-digit hex. All `DEFAULT_MOODS` entries must use resolved hex values, not CSS custom properties.

**`overflow: hidden` on a parent clips dropdown/expanded content.** The mood row wrapper needed `overflow: "visible"` for the expanded color list to render outside the row's normal height. Pair this with explicit `borderRadius` and `background` on the expanded section to maintain visual integrity.

**`mood_id` field name changed from the old constant.** The hardcoded `MOODS` array used `id`. The `user_moods` table uses `mood_id`. Every lookup across `MoodTab`, `MoodPicker`, `JournalTab`, `JournalEntry`, and `StatsTab` needed updating from `.id` to `.mood_id`.

**Component file splits require explicit prop threading.** After the refactor, `year` and `userMoods` had to be explicitly passed to every component that needed them. React does not make parent state available to child components automatically — this is the same gotcha from Guide 02's `year` prop, now repeated across six components.

**`window.confirm` is the simplest unsaved-changes guard on the web.** Not beautiful, but it's synchronous, requires zero extra UI, and works on every browser and iPhone Safari. Acceptable for this scale of app.
