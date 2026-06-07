# Guide 04 — Customizable Habits
## Varatrac Phase 2B

> **Session use:** Work through each numbered step in order. Check off items in the
> Final Checklist at the end. At close, update CLAUDE.md and commit.

---

## What This Guide Builds

Users can add, rename, reorder, and delete their own habits instead of being locked
into the 12 defaults. Existing logged data is safe — deletions are soft-deletes.
The HabitDrawer follows the same UX pattern as MoodDrawer from Guide 03.

**Sleep is excluded from customization.** It is a number input stored in
`entries.sleep_hours`, not in the `habits` jsonb array, and is displayed separately
in HabitsTab. It must never be seeded into or read from `user_habits`.

---

## Pre-Flight Technical Audit

Issues anticipated and resolved before writing a line of code.

**Critical**
1. **Soft-delete column missing from roadmap schema** — the roadmap mentions soft-delete in prose but the CREATE TABLE omits `deleted_at`. Added from the start.
2. **Slug generation for user-created habits** — default habits use meaningful slugs like `"am_teeth"`. User-created habits get `"custom_" + Date.now()`. Never derive the slug from the user-entered name — spaces and emoji break jsonb lookups.
3. **Non-idempotent seed** — guard with a `COUNT(*)` check before inserting. If count > 0, skip seeding entirely.

**Serious**
4. **Sleep must be excluded** — sleep does not live in `entries.habits`. If seeded into `user_habits` and deleted, the sleep column breaks silently.
5. **Stats tab reads from hardcoded `HABITS` constant** — must be updated to use a `habits` prop from App after this guide.
6. **Empty name guard** — saving a habit with a blank name must be blocked before the Supabase call.
7. **Max habit cap** — enforced at 15 (excludes sleep). Block the Add button when reached.

**Moderate**
8. **Unsaved changes guard** — confirm before closing drawer with dirty state.
9. **Sort order tie-breaking** — assign fresh sequential `sort_order` values on every save.
10. **`COL_W` must be declared after `days`** — the dynamic column width uses `days.length`. Declaring it before `days` throws a ReferenceError at runtime, not at compile time.

---

## Schema

Run in the **Supabase SQL Editor** (project dashboard → SQL Editor → New query).

```sql
CREATE TABLE IF NOT EXISTS user_habits (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  habit_id     text        NOT NULL,
  name         text        NOT NULL,
  icon         text        NOT NULL DEFAULT '',  -- empty string allowed; icon is optional
  sort_order   int         NOT NULL DEFAULT 0,
  deleted_at   timestamptz,                      -- soft-delete; NULL = active
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, habit_id)
);

ALTER TABLE user_habits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own habits"
  ON user_habits FOR ALL
  USING (auth.uid() = user_id);
```

Verify (should return 0 rows, no error):
```sql
SELECT COUNT(*) FROM user_habits;
```

---

## Part 1 — Constants, Seed, Fetch

### 1.1 — Add DEFAULT_HABITS and MAX_HABITS to constants.js

Open `src/constants.js`. Add below `DEFAULT_MOODS`:

```js
// ─── Default Habits ────────────────────────────────────────────────────────
// Seed values written to user_habits on first login.
// Sleep is intentionally excluded — it lives in entries.sleep_hours, not here.
export const DEFAULT_HABITS = [
  { habit_id: "am_teeth",  name: "AM Teeth",   icon: "🪥", sort_order: 0 },
  { habit_id: "pm_teeth",  name: "PM Teeth",   icon: "🪥", sort_order: 1 },
  { habit_id: "floss",     name: "Flossing",   icon: "🦷", sort_order: 2 },
  { habit_id: "skincare",  name: "Skincare",   icon: "🧴", sort_order: 3 },
  { habit_id: "meds",      name: "Meds",       icon: "💊", sort_order: 4 },
  { habit_id: "exercise",  name: "Exercise",   icon: "🏃", sort_order: 5 },
  { habit_id: "stretch",   name: "Stretch",    icon: "🧘", sort_order: 6 },
  { habit_id: "dogs",      name: "Walk Dogs",  icon: "🐶", sort_order: 7 },
  { habit_id: "reading",   name: "Reading",    icon: "📖", sort_order: 8 },
  { habit_id: "water",     name: "Water",      icon: "💧", sort_order: 9 },
  { habit_id: "outside",   name: "Outside",    icon: "🌿", sort_order: 10 },
  { habit_id: "journal",   name: "Journal",    icon: "✏️",  sort_order: 11 },
];

export const MAX_HABITS = 15; // Excludes sleep. Cap enforced in HabitDrawer.
```

> **Gotcha:** Match these `habit_id` slugs exactly to whatever is stored in your
> existing `entries.habits` jsonb data or historical stats will show zeroes.
> Verify with:
> ```sql
> SELECT DISTINCT jsonb_array_elements_text(habits) AS slug FROM entries LIMIT 50;
> ```

### 1.2 — Add loadUserHabits to App.jsx

Add `DEFAULT_HABITS` to the import on line 3:

```js
import { MONTH_DATA, DEFAULT_MOODS, DEFAULT_HABITS } from "./constants.js";
```

Add state near the moods state block:

```js
const [userHabits, setUserHabits] = useState([]);
```

Add the load function after `loadUserMoods`:

```js
async function loadUserHabits(userId) {
  const { count, error: countError } = await supabase
    .from("user_habits")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId);

  if (countError) { console.error("loadUserHabits count:", countError); return; }

  if (count === 0) {
    const seedRows = DEFAULT_HABITS.map(h => ({ ...h, user_id: userId }));
    const { error: seedError } = await supabase.from("user_habits").insert(seedRows);
    if (seedError) { console.error("loadUserHabits seed:", seedError); return; }
  }

  const { data, error } = await supabase
    .from("user_habits")
    .select("*")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("sort_order", { ascending: true });

  if (error) { console.error("loadUserHabits fetch:", error); return; }
  setUserHabits(data ?? []);
}
```

Call it from both places in the auth `useEffect` where `loadUserMoods` is called:

```js
if (user) {
  loadUserMoods(user.id);
  loadUserHabits(user.id);  // ← add
}
```

### 1.3 — Pass userHabits down to HabitsTab

```jsx
<HabitsTab
  month={month} monthIdx={monthIdx} year={year}
  habitData={habitData} sleepData={sleepData}
  toggleHabit={toggleHabit} updateSleep={updateSleep}
  userHabits={userHabits}                                // ← add
  onHabitsChange={() => loadUserHabits(currentUser.id)}  // ← add
  currentUser={currentUser}                              // ← add
/>
```

---

## Part 2 — HabitsTab

Replace `src/components/HabitsTab.jsx` entirely. The key structural change from the
original: the label column lives **outside** the scroll container as a flex sibling,
so labels never need sticky positioning or a background to cover scrolling content.
Column width is dynamic via `window.innerWidth` so the grid fills larger screens.

```bash
mkdir -p src/components && cat > src/components/HabitsTab.jsx << 'JSEOF'
import { useState, useEffect } from "react";
import HabitDrawer from "./HabitDrawer.jsx";

export default function HabitsTab({ month, monthIdx, year, habitData, sleepData, toggleHabit, updateSleep, userHabits, onHabitsChange, currentUser }) {
  const today    = new Date();
  const todayDay = today.getMonth() === monthIdx && today.getFullYear() === year ? today.getDate() : null;
  const initWS   = todayDay ? Math.max(1, Math.min(todayDay - 3, month.days - 6)) : 1;
  const [ws, setWs] = useState(initWS);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const init = todayDay ? Math.max(1, Math.min(todayDay - 3, month.days - 6)) : 1;
    setWs(init);
  }, [monthIdx]);

  const we   = Math.min(ws + 6, month.days);
  const days = Array.from({ length: we - ws + 1 }, (_, i) => ws + i);

  // COL_W must be declared after `days` — it uses days.length
  const totalCols = days.length;
  const COL_W_NUM = Math.max(44, Math.min(72, Math.floor((window.innerWidth - 160) / totalCols)));
  const COL_W     = `${COL_W_NUM}px`;

  const ROW_H   = "44px";
  const LABEL_W = "130px";

  const rowStyle = {
    display: "flex",
    height: ROW_H,
    alignItems: "center",
  };

  const labelCellStyle = {
    height: ROW_H,
    width: LABEL_W,
    flexShrink: 0,
    fontSize: "13px",
    color: "var(--vt-text-secondary)",
    display: "flex",
    gap: "8px",
    alignItems: "center",
    paddingRight: "8px",
    overflow: "hidden",
  };

  return (
    <div>
      <style>{`
        input[type=number]::-webkit-inner-spin-button,
        input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; }
        input[type=number] { -moz-appearance: textfield; }
        .habits-scroll::-webkit-scrollbar { display: none; }
        .habits-scroll { scrollbar-width: none; }
      `}</style>

      {/* Week navigation */}
      <div style={{ display: "flex", alignItems: "center", marginBottom: "20px" }}>
        <button onClick={() => setWs(Math.max(1, ws - 7))} disabled={ws <= 1} style={{
          width: "38px", height: "38px", borderRadius: "50%", flexShrink: 0,
          border: `1.5px solid ${ws <= 1 ? "var(--vt-border)" : month.accent}`,
          background: "transparent", color: ws <= 1 ? "var(--vt-text-tertiary)" : month.accent,
          fontSize: "20px", cursor: ws <= 1 ? "default" : "pointer",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>‹</button>
        <span style={{ flex: 1, textAlign: "center", fontSize: "13px", color: "var(--vt-text-tertiary)" }}>
          {month.name} {ws}–{we}
        </span>
        <button onClick={() => setWs(Math.min(month.days - 6, ws + 7))} disabled={we >= month.days} style={{
          width: "38px", height: "38px", borderRadius: "50%", flexShrink: 0,
          border: `1.5px solid ${we >= month.days ? "var(--vt-border)" : month.accent}`,
          background: "transparent", color: we >= month.days ? "var(--vt-text-tertiary)" : month.accent,
          fontSize: "20px", cursor: we >= month.days ? "default" : "pointer",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>›</button>
      </div>

      {/* Grid — label col is a flex sibling to the scroll container, never inside it */}
      <div style={{ display: "flex" }}>

        {/* Label column — never scrolls */}
        <div style={{ flexShrink: 0, width: LABEL_W }}>
          <div style={{ height: ROW_H }} />
          {userHabits.map(habit => (
            <div key={habit.habit_id} style={labelCellStyle}>
              {habit.icon && <span style={{ fontSize: "15px", flexShrink: 0 }}>{habit.icon}</span>}
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{habit.name}</span>
            </div>
          ))}
          <div style={{ height: "31px" }} />
          <div style={labelCellStyle}>
            <span style={{ fontSize: "15px", flexShrink: 0 }}>🌙</span>
            <span style={{ whiteSpace: "nowrap" }}>Hours Sleep</span>
          </div>
        </div>

        {/* Scrollable day columns */}
        <div className="habits-scroll" style={{ flex: 1, overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
          <div style={{ minWidth: `${days.length * COL_W_NUM}px` }}>

            {/* Day headers */}
            <div style={rowStyle}>
              {days.map(d => (
                <div key={d} style={{
                  width: COL_W, flexShrink: 0, textAlign: "center", fontSize: "12px",
                  color: d === todayDay ? month.accent : "var(--vt-text-tertiary)",
                  fontWeight: d === todayDay ? "600" : "400",
                }}>{d}</div>
              ))}
            </div>

            {/* Habit rows */}
            {userHabits.map(habit => (
              <div key={habit.habit_id} style={rowStyle}>
                {days.map(day => {
                  const done = (habitData[day] || []).includes(habit.habit_id);
                  return (
                    <div key={day} style={{ width: COL_W, flexShrink: 0, display: "flex", justifyContent: "center" }}>
                      <button onClick={() => toggleHabit(day, habit.habit_id)} style={{
                        width: "30px", height: "30px", borderRadius: "50%",
                        border: `2px solid ${done ? month.accent : "var(--vt-border)"}`,
                        background: done ? month.accent : "transparent",
                        cursor: "pointer", transition: "all 0.18s ease",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        padding: 0, flexShrink: 0,
                      }}>
                        {done && <span style={{ color: "#fff", fontSize: "13px", lineHeight: 1 }}>✓</span>}
                      </button>
                    </div>
                  );
                })}
              </div>
            ))}

            {/* Divider */}
            <div style={{ height: "1px", background: "var(--vt-border)", margin: "14px 0 16px" }} />

            {/* Sleep row */}
            <div style={rowStyle}>
              {days.map(day => {
                const val    = sleepData[day];
                const hasVal = val !== undefined && val !== null && String(val) !== "";
                return (
                  <div key={day} style={{ width: COL_W, flexShrink: 0, display: "flex", justifyContent: "center" }}>
                    <input
                      type="number" min="0" max="24" step="0.5"
                      value={hasVal ? val : ""}
                      onChange={e => updateSleep(day, e.target.value === "" ? null : parseFloat(e.target.value))}
                      placeholder="—"
                      style={{
                        width: "36px", height: "30px", textAlign: "center",
                        border: `1.5px solid ${hasVal ? month.accent : "var(--vt-border)"}`,
                        borderRadius: "8px", fontSize: "11px",
                        background: hasVal ? `${month.accent}18` : "transparent",
                        color: hasVal ? month.text : "var(--vt-text-tertiary)",
                        outline: "none", fontFamily: "'DM Sans', sans-serif", padding: "0 2px",
                      }}
                    />
                  </div>
                );
              })}
            </div>

          </div>
        </div>
      </div>

      {/* Edit habits */}
      <div style={{ textAlign: "center", marginTop: "28px", marginBottom: "12px" }}>
        <button
          onClick={() => setDrawerOpen(true)}
          style={{
            background: "none", border: "none", cursor: "pointer",
            fontSize: "12px", color: "var(--vt-text-tertiary)",
            fontFamily: "'DM Sans', sans-serif", padding: "4px 8px",
            textDecoration: "underline", textUnderlineOffset: "3px",
          }}
        >
          Edit habits
        </button>
      </div>

      {/* Habit drawer */}
      {drawerOpen && (
        <HabitDrawer
          habits={userHabits}
          onClose={() => setDrawerOpen(false)}
          onSave={() => { setDrawerOpen(false); onHabitsChange(); }}
          currentUser={currentUser}
        />
      )}
    </div>
  );
}
JSEOF
```

---

## Part 3 — HabitDrawer Component

```bash
cat > src/components/HabitDrawer.jsx << 'JSEOF'
import { useState } from "react";
import { supabase } from "../supabase.js";
import { MAX_HABITS } from "../constants.js";

export default function HabitDrawer({ habits, onClose, onSave, currentUser }) {
  const [items, setItems]           = useState(habits.map(h => ({ ...h, _dirty: false })));
  const [hasUnsaved, setHasUnsaved] = useState(false);
  const [saving, setSaving]         = useState(false);
  const [dragIdx, setDragIdx]       = useState(null);

  function handleNameChange(idx, value) {
    setItems(prev => prev.map((item, i) => i === idx ? { ...item, name: value, _dirty: true } : item));
    setHasUnsaved(true);
  }

  function handleIconChange(idx, value) {
    setItems(prev => prev.map((item, i) => i === idx ? { ...item, icon: value, _dirty: true } : item));
    setHasUnsaved(true);
  }

  function handleDelete(idx) {
    setItems(prev => prev.map((item, i) =>
      i === idx ? { ...item, deleted_at: new Date().toISOString(), _dirty: true } : item
    ));
    setHasUnsaved(true);
  }

  function handleAdd() {
    const activeCount = items.filter(i => !i.deleted_at).length;
    if (activeCount >= MAX_HABITS) return;
    setItems(prev => [...prev, {
      habit_id:   `custom_${Date.now()}`,
      name:       "",
      icon:       "",
      sort_order: prev.length,
      deleted_at: null,
      _dirty:     true,
      _isNew:     true,
    }]);
    setHasUnsaved(true);
  }

  function handleClose() {
    if (hasUnsaved && !window.confirm("You have unsaved changes. Discard them?")) return;
    onClose();
  }

  function handleDragStart(idx) { setDragIdx(idx); }

  function handleDrop(targetIdx) {
    if (dragIdx === null || dragIdx === targetIdx) return;
    setItems(prev => {
      const next = [...prev];
      const [moved] = next.splice(dragIdx, 1);
      next.splice(targetIdx, 0, moved);
      return next.map((item, i) => ({ ...item, sort_order: i, _dirty: true }));
    });
    setDragIdx(null);
    setHasUnsaved(true);
  }

  async function handleSave() {
    const invalid = items.find(i => !i.deleted_at && !i.name.trim());
    if (invalid) { alert("Habit names can't be empty."); return; }

    setSaving(true);

    const active  = items.filter(i => !i.deleted_at).map((item, idx) => ({ ...item, sort_order: idx }));
    const deleted = items.filter(i => i.deleted_at);
    const dirty   = [...active, ...deleted].filter(i => i._dirty);

    if (dirty.length > 0) {
      const rows = dirty.map(({ _dirty, _isNew, ...rest }) => ({ ...rest, user_id: currentUser.id }));
      const { error } = await supabase
        .from("user_habits")
        .upsert(rows, { onConflict: "user_id,habit_id" });
      if (error) { console.error("HabitDrawer save:", error); setSaving(false); return; }
    }

    setSaving(false);
    onSave();
  }

  const activeItems = items.filter(i => !i.deleted_at);

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 100,
      background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "flex-end",
    }}>
      <div style={{
        width: "100%", maxHeight: "85vh",
        background: "var(--vt-bg-primary)",
        borderRadius: "20px 20px 0 0",
        display: "flex", flexDirection: "column",
        boxShadow: "0 -4px 32px rgba(0,0,0,0.15)",
      }}>

        {/* Header */}
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "18px 20px 14px",
          borderBottom: "1px solid var(--vt-border)",
        }}>
          <h2 style={{ margin: 0, fontSize: "17px", fontFamily: "'Lora', serif", color: "var(--vt-text-primary)" }}>
            Edit Habits
          </h2>
          <button onClick={handleClose} style={{
            background: "none", border: "none", cursor: "pointer",
            fontSize: "20px", color: "var(--vt-text-tertiary)", lineHeight: 1, padding: "4px",
          }}>✕</button>
        </div>

        {/* Habit list */}
        <div style={{ overflowY: "auto", flex: 1, padding: "12px 16px" }}>
          {activeItems.map((item, idx) => (
            <div
              key={item.habit_id}
              draggable
              onDragStart={() => handleDragStart(idx)}
              onDragOver={e => e.preventDefault()}
              onDrop={() => handleDrop(idx)}
              style={{
                display: "flex", alignItems: "center", gap: "10px",
                padding: "10px 12px", marginBottom: "8px",
                background: "var(--vt-bg-secondary)",
                borderRadius: "12px", cursor: "grab",
              }}
            >
              <span style={{ color: "var(--vt-text-tertiary)", fontSize: "16px", flexShrink: 0 }}>⠿</span>

              {/* Icon input — empty allowed */}
              <input
                value={item.icon}
                onChange={e => handleIconChange(idx, e.target.value)}
                maxLength={2}
                placeholder="—"
                style={{
                  width: "36px", textAlign: "center", fontSize: "18px",
                  border: "1.5px solid var(--vt-border)", borderRadius: "8px",
                  padding: "4px", background: "var(--vt-bg-primary)",
                  color: "var(--vt-text-primary)", flexShrink: 0,
                }}
              />

              {/* Name input */}
              <input
                value={item.name}
                onChange={e => handleNameChange(idx, e.target.value)}
                placeholder="Habit name"
                style={{
                  flex: 1, fontSize: "14px", padding: "6px 10px",
                  border: "1.5px solid var(--vt-border)", borderRadius: "8px",
                  background: "var(--vt-bg-primary)", color: "var(--vt-text-primary)",
                  fontFamily: "'DM Sans', sans-serif",
                }}
              />

              <button onClick={() => handleDelete(idx)} style={{
                background: "none", border: "none", cursor: "pointer",
                fontSize: "16px", color: "var(--vt-text-tertiary)",
                padding: "4px", flexShrink: 0,
              }}>🗑</button>
            </div>
          ))}

          {activeItems.length < MAX_HABITS ? (
            <button onClick={handleAdd} style={{
              width: "100%", padding: "10px", marginTop: "4px",
              border: "1.5px dashed var(--vt-border)", borderRadius: "12px",
              background: "none", color: "var(--vt-text-tertiary)",
              fontSize: "13px", cursor: "pointer", fontFamily: "'DM Sans', sans-serif",
            }}>+ Add Habit</button>
          ) : (
            <p style={{ textAlign: "center", fontSize: "12px", color: "var(--vt-text-tertiary)", marginTop: "8px" }}>
              Maximum {MAX_HABITS} habits reached.
            </p>
          )}
        </div>

        {/* Footer */}
        <div style={{
          display: "flex", gap: "10px", padding: "14px 16px",
          borderTop: "1px solid var(--vt-border)",
        }}>
          <button onClick={handleClose} style={{
            flex: 1, padding: "12px", borderRadius: "12px",
            border: "1.5px solid var(--vt-border)", background: "none",
            color: "var(--vt-text-secondary)", fontSize: "14px",
            cursor: "pointer", fontFamily: "'DM Sans', sans-serif",
          }}>Cancel</button>
          <button onClick={handleSave} disabled={saving} style={{
            flex: 2, padding: "12px", borderRadius: "12px",
            border: "none", background: "var(--vt-text-primary)",
            color: "var(--vt-bg-primary)", fontSize: "14px", fontWeight: "500",
            cursor: saving ? "default" : "pointer", fontFamily: "'DM Sans', sans-serif",
            opacity: saving ? 0.6 : 1,
          }}>{saving ? "Saving…" : "Save"}</button>
        </div>

      </div>
    </div>
  );
}
JSEOF
```

---

## Part 4 — Stats Tab

Add `habits={userHabits}` to the StatsTab call in `App.jsx`:

```jsx
{tab === "stats" && (
  <StatsTab
    month={month}
    moodData={moodData} habitData={habitData} sleepData={sleepData}
    userMoods={userMoods}
    habits={userHabits}    // ← add
  />
)}
```

In `src/components/StatsTab.jsx`, make four changes:

**Line 1** — remove the `HABITS` import, keep `resolveMoodColor`:
```js
import { resolveMoodColor } from "./shapes/index.jsx";
```

**Function signature** — add `habits`:
```js
export default function StatsTab({ month, moodData, habitData, sleepData, userMoods, habits }) {
```

**Habit counts setup** — replace `HABITS` with `habits`, `h.id` with `h.habit_id`:
```js
const hCounts = {};
habits.forEach(h => { hCounts[h.habit_id] = 0; });
Object.values(habitData).forEach(hs =>
  (hs || []).forEach(id => { if (hCounts[id] !== undefined) hCounts[id]++; })
);
```

**Habit completion render** — replace `HABITS` with `habits`, `h.id` with `h.habit_id`,
guard empty icon:
```jsx
{habits.map(h => {
  const c   = hCounts[h.habit_id] ?? 0;
  const pct = (c / month.days) * 100;
  return (
    <div key={h.habit_id} style={{ marginBottom: "12px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "5px" }}>
        <span style={{ fontSize: "13px", color: "var(--vt-text-secondary)" }}>
          {h.icon && `${h.icon} `}{h.name}
        </span>
        <span style={{ fontSize: "12px", color: "var(--vt-text-tertiary)" }}>{c}/{month.days}</span>
      </div>
      <div style={{ background: "var(--vt-bg-tertiary)", borderRadius: "6px", height: "8px", overflow: "hidden" }}>
        <div style={{ width: `${pct}%`, background: month.accent, borderRadius: "6px", height: "100%", transition: "width 0.7s ease", opacity: 0.75 }} />
      </div>
    </div>
  );
})}
```

---

## Smoke Test Checklist

**Seeding**
- [ ] Log out and back in — `user_habits` gets 12 rows in Supabase, no sleep row
- [ ] Logging out and back in again does NOT duplicate rows

**HabitDrawer — basic**
- [ ] "Edit habits" link opens drawer
- [ ] All 12 default habits show with correct name and icon
- [ ] Drag reorder works; Save persists new order on refresh
- [ ] Rename a habit; Save; name reflects in habits grid
- [ ] Change or clear an icon; Save; reflects correctly in grid

**HabitDrawer — guards**
- [ ] Saving a habit with empty name shows alert, blocks save
- [ ] Closing drawer with unsaved edits shows confirm dialog
- [ ] Adding 15 habits hides Add button and shows cap message

**Soft-delete**
- [ ] Delete a habit; it disappears from the grid
- [ ] Deleted row exists in Supabase with `deleted_at` set (not NULL)
- [ ] Historical data for deleted habit still appears correctly in Stats

**Layout**
- [ ] On iPhone: labels stay visible, day columns scroll horizontally
- [ ] On iPad/desktop: grid expands to fill available width
- [ ] Row labels and bubbles are vertically aligned across all screen sizes

**Stats tab**
- [ ] Habit completion bars show correct habit names
- [ ] No console errors referencing the old `HABITS` constant

---

## Final Checklist

- [ ] Schema applied in Supabase SQL Editor
- [ ] `DEFAULT_HABITS` and `MAX_HABITS` added to `constants.js`
- [ ] `loadUserHabits` added to `App.jsx`, called after login, state wired through
- [ ] `HabitsTab.jsx` replaced with new version (labels outside scroll, responsive COL_W)
- [ ] `HabitDrawer.jsx` created
- [ ] `StatsTab.jsx` updated to use `habits` prop
- [ ] All smoke test sections pass
- [ ] No console errors in any tested flow
- [ ] CLAUDE.md updated — Gotchas, Changelog, Phase checklist
- [ ] This guide committed alongside updated CLAUDE.md
- [ ] Updated CLAUDE.md pasted into Claude Project Instructions

```bash
git add .
git commit -m "Guide 04: Customizable habits — HabitDrawer, user_habits table, responsive grid, labels outside scroll"
git push
```
