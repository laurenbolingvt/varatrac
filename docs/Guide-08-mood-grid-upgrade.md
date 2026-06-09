# Guide 08 — Mood Grid Upgrade

Replaces the single-shape-per-day illustration grid with a richer system: a stacked horizontal-stripe grid as the default view, a per-month shape picker bottom sheet, and an illustrated mode with ink-fill animation. Shape preference is persisted per-month in `user_settings.month_shapes`.

---

## What ships in this guide

| Feature | Description |
|---|---|
| Stacked Grid (default) | 40×40 cells split into equal horizontal stripes by mood. Max 3 moods/day enforced. Stripe reveal animation, today pulse, future cell lockout. |
| Shape Picker Sheet | Bottom sheet opened by tapping the month name. 4-column sticker grid of all 12 shapes + Stacked Grid tile. Pending selection until Done. |
| Illustrated Mode | Existing shape components used when a shape is selected. Ink-fill clip-path animation + scale bounce on fill. Month header glow when all days complete. |
| Storage | `month_shapes` jsonb column on `user_settings`. Maps 1-based month index → shape key string or `"stacked"`. |

---

## Step 0 — Database migration

Run once in the Supabase SQL editor. No new table needed.

```sql
ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS month_shapes jsonb;
```

`month_shapes` stores a plain object like `{ "1": "snowflake", "6": "stacked" }`. Missing keys default to `"stacked"` in the client.

---

## Step 1 — App.jsx changes

Six targeted edits. No structural changes to the component.

### 1a — Add `monthShapes` state

```js
const [moodDrawerOpen, setMoodDrawerOpen] = useState(false);
const [monthShapes, setMonthShapes] = useState({});   // ← add
```

### 1b — Load `month_shapes` alongside `moods_seeded`

In `loadUserMoods`, extend the settings select and hydrate state immediately after:

```js
const { data: settings, error: settingsError } = await supabase
  .from("user_settings")
  .select("moods_seeded, month_shapes")          // ← add month_shapes
  .eq("user_id", userId)
  .maybeSingle();
if (settingsError) throw settingsError;
setMonthShapes(settings?.month_shapes || {});    // ← add
```

### 1c — Add `saveMonthShape`

Place between `saveMoods` and `toggleMood`:

```js
async function saveMonthShape(mIdx, shapeKey) {
  if (!currentUser) return;
  const updated = { ...monthShapes, [mIdx + 1]: shapeKey };
  setMonthShapes(updated);
  await supabase.from("user_settings").upsert(
    { user_id: currentUser.id, month_shapes: updated },
    { onConflict: "user_id" }
  );
}
```

`mIdx + 1` converts the 0-based React `monthIdx` to the 1-based key stored in the DB. Only `month_shapes` is included in the upsert payload — Supabase's ON CONFLICT DO UPDATE only touches specified columns, so `moods_seeded` is never clobbered.

### 1d — Enforce 3-mood cap in `toggleMood`

```js
if (idx >= 0) arr.splice(idx, 1);
else if (arr.length < 3) arr.push(moodId);   // ← was: else arr.push(moodId)
else return;
```

### 1e — Add `removeLastMood`

```js
async function removeLastMood(day) {
  const arr = moodData[day] ? [...moodData[day]] : [];
  if (arr.length === 0) return;
  arr.pop();
  const nd = { ...moodData };
  if (arr.length === 0) delete nd[day]; else nd[day] = arr;
  setMoodData(nd);
  await upsert(day, { moods: arr });
}
```

### 1f — Pass new props to MoodTab

```jsx
<MoodTab
  month={month} monthIdx={monthIdx} year={year}
  moodData={moodData}
  userMoods={userMoods}
  moodsLoading={moodsLoading}
  moodsError={moodsError}
  toggleMood={toggleMood}
  removeLastMood={removeLastMood}                        // ← add
  onEditMoods={() => setMoodDrawerOpen(true)}
  monthShape={monthShapes[monthIdx + 1] || "stacked"}   // ← add
  onShapeChange={(key) => saveMonthShape(monthIdx, key)} // ← add
/>
```

---

## Step 2 — MoodTab.jsx (full replacement)

MoodTab grows four internal components. Full file below.

### Animation keyframes

All animations live in a single `ANIM` constant injected via `<style>`:

```js
const ANIM = `
@keyframes popIn { from { opacity:0; transform:scale(0.88) translateY(6px); } to { opacity:1; transform:scale(1) translateY(0); } }
@keyframes slideUp { from { transform:translateY(100%); } to { transform:translateY(0); } }
@keyframes stripeReveal { from { transform:scaleY(0); } to { transform:scaleY(1); } }
@keyframes todayPulse { 0%,100% { box-shadow:0 0 0 0 rgba(200,169,110,0.35); } 50% { box-shadow:0 0 0 3px rgba(200,169,110,0.12); } }
@keyframes inkFill { from { clip-path:inset(100% 0 0 0); } to { clip-path:inset(0% 0 0 0); } }
@keyframes shapeBounce { 0%,100% { transform:scale(1); } 50% { transform:scale(1.08); } }
@keyframes headerGlow { 0%,100% { filter:drop-shadow(0 0 0px rgba(200,169,110,0)); } 50% { filter:drop-shadow(0 0 10px rgba(200,169,110,0.8)); } }
.dc:hover { opacity:0.82; transform:scale(1.04); }
.dc { transition:transform 0.13s ease; }
`;
```

**Critical:** `headerGlow` uses `filter: drop-shadow()`, not `text-shadow`. And both keyframe values are the same type (a drop-shadow with varying radius/opacity) — never `none`. See Gotchas.

### Part 1 — StackedCell

A 40×40 rounded square. Filled cells divide into equal horizontal stripes keyed by `${moodId}-${i}`. New stripes mount and animate; existing stripes reposition via `transition: top/height`.

```jsx
function StackedCell({ moods, userMoods, isToday, isFuture, isPastEmpty, accent, onClick, onDoubleClick }) {
  const isFilled = moods.length > 0;
  let border;
  if (isToday)         border = `1.5px solid ${accent}`;
  else if (isFuture)   border = "1.5px solid transparent";
  else if (isPastEmpty) border = "1.5px dashed var(--vt-border)";
  else                 border = "1.5px solid var(--vt-border)";

  return (
    <div
      onClick={isFuture ? undefined : onClick}
      onDoubleClick={isFuture ? undefined : onDoubleClick}
      style={{
        width: "40px", height: "40px", borderRadius: "8px",
        border, overflow: "hidden",
        opacity: isFuture ? 0.3 : isPastEmpty ? 0.45 : 1,
        cursor: isFuture ? "default" : "pointer",
        pointerEvents: isFuture ? "none" : "auto",
        position: "relative",
        background: "var(--vt-bg-secondary)",
        animation: isToday ? "todayPulse 2.4s ease-in-out infinite" : "none",
        flexShrink: 0,
      }}
    >
      {isFilled && moods.map((moodId, i) => {
        const m = userMoods.find(x => x.mood_id === moodId);
        const color = resolveMoodColor(m?.color) || "#8BADC0";
        const pct = 100 / moods.length;
        return (
          <div key={`${moodId}-${i}`} style={{
            position: "absolute", left: 0, right: 0,
            top: `${i * pct}%`, height: `${pct}%`,
            background: color, transformOrigin: "top",
            animation: `stripeReveal 0.3s cubic-bezier(0.34,1.56,0.64,1) ${i * 120}ms both`,
            transition: "top 0.2s ease, height 0.2s ease",
          }} />
        );
      })}
    </div>
  );
}
```

**Key decisions:**
- `overflow: hidden` clips the stripes to the cell bounds without clipping `box-shadow` (box-shadows are outside the painted box and unaffected by overflow).
- `isFuture` is only true when `isCurrentMonth && day > todayDay`. Past months and future months you navigate to are fully interactive.
- Double-click calls `removeLastMood(day)` in App — the most recently added mood is `arr.pop()`.

### Part 2 — ShapePickerSheet

Bottom sheet triggered by tapping the month name button in the MoodTab header.

```jsx
function ShapePickerSheet({ month, currentShape, onDone, onClose }) {
  const [pending, setPending] = useState(currentShape);
  const shapeKeys = Object.keys(SHAPES);
  // ... 4-column grid of shape tiles + Stacked Grid tile at the end
  // Done button: onDone(pending); onClose();
  // Backdrop click: onClose() only (no save)
}
```

- `pending` is local state. Nothing is saved until Done is tapped.
- Stacked Grid tile is always last — three colored stripes in a 32×32 rounded square.
- `slideUp` animation on the sheet panel.

### Part 3 — IllustratedCell

Uses the existing shape component from `shapes/index.jsx`.

```jsx
function IllustratedCell({ day, moods, userMoods, Shape, month, isToday, isFuture, isPastEmpty, onClick, onDoubleClick }) {
  const primaryMood = userMoods.find(m => m.mood_id === moods[0]);
  const isFilled = moods.length > 0;
  return (
    <div onClick={...} onDoubleClick={...} style={{ opacity: ..., cursor: ..., pointerEvents: ... }}>
      {/* ink-fill wrapper — key changes on fill-state flip, causing remount and animation replay */}
      <div key={`ink-${day}-${isFilled ? "on" : "off"}`}
           style={{ animation: isFilled ? "inkFill 0.5s ease forwards" : "none" }}>
        <div style={{ animation: isFilled ? "shapeBounce 0.5s cubic-bezier(0.34,1.56,0.64,1)" : "none" }}>
          <Shape filled={isFilled} fillColor={primaryMood?.color || month.accent} accent={month.accent} size={40} />
        </div>
      </div>
      {moods.length > 1 && <div>{/* mood dots */}</div>}
    </div>
  );
}
```

**Key decision:** `key={ink-${day}-${isFilled ? "on" : "off"}}` on the animation wrapper div — when a cell transitions empty→filled, React unmounts and remounts that div, replaying both `inkFill` and `shapeBounce`. Going from 1→2 moods does NOT retrigger (key stays the same, correct per spec).

### Updated MoodPicker

Two small additions for the 3-mood cap:

```jsx
const atCap = moods.length >= 3;
// On the header line:
Day {day} · {atCap ? "3 max reached" : "select all that apply"}
// On each mood button:
const disabled = atCap && !sel;
cursor: disabled ? "not-allowed" : "pointer",
opacity: disabled ? 0.32 : 1,
onClick: () => !disabled && onToggle(m.mood_id)
// On the Done/close button:
{moods.length > 0 ? `Done  ·  ${moods.length} / 3` : "Nothing logged"}
```

### MoodTab props

```js
// New props added:
removeLastMood(day)     // double-click to remove last stripe
monthShape              // "stacked" | shape key string
onShapeChange(key)      // called by ShapePickerSheet Done
```

### Completion glow

```js
const loggedCount = Object.keys(moodData).length;  // days with ≥1 mood
const allFilled   = loggedCount === month.days;

// Applied to the month-name button:
animation: allFilled ? "headerGlow 2.2s ease-in-out infinite" : "none"
```

`moodData` only contains keys for days with moods (empty arrays are deleted on untoggle), so this count is accurate.

---

## Bug fixed during smoke testing

**Symptom:** Month completion glow never appeared even when all days were filled.

**Root cause:** The `headerGlow` keyframe originally used `text-shadow: none` as the baseline. `none` is not a valid interpolation target in WebKit — the animation fires but the engine cannot tween between `none` and a shadow value, so the frame renders as if `none` were applied the entire time.

**Fix:** Replace both keyframe values with `filter: drop-shadow()` at zero-radius/transparent and full-radius/opaque:

```css
/* Before (broken on WebKit): */
@keyframes headerGlow {
  0%,100% { text-shadow: none; }
  50%     { text-shadow: 0 0 12px rgba(200,169,110,0.7); }
}

/* After (works everywhere): */
@keyframes headerGlow {
  0%,100% { filter: drop-shadow(0 0 0px rgba(200,169,110,0)); }
  50%     { filter: drop-shadow(0 0 10px rgba(200,169,110,0.8)); }
}
```

Using `filter: drop-shadow()` also matches the spec more precisely ("drop-shadow glow") and glows around the entire element — not just the text glyphs.

---

## Files changed

| File | Change |
|---|---|
| `src/App.jsx` | +`monthShapes` state; extended settings select; +`saveMonthShape`; toggleMood 3-cap; +`removeLastMood`; new MoodTab props |
| `src/components/MoodTab.jsx` | Full replacement — StackedCell, IllustratedCell, ShapePickerSheet, updated MoodPicker, new MoodTab props |
| Supabase SQL | `ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS month_shapes jsonb;` |

---

## Hard-won gotchas

- **`text-shadow: none` is not interpolatable in WebKit.** Use `filter: drop-shadow(0 0 0px transparent)` as the baseline keyframe value. Both ends of the animation must be the same CSS function with the same argument count for the browser to tween.
- **`overflow: hidden` clips painted content but not outward `box-shadow` or `filter`.** Safe to use both together — the stripe clipping and the today pulse both work correctly on the same element.
- **`isFuture` must be gated on `isCurrentMonth`.** If you write `day > todayDay` without the month guard, every cell in a past month is treated as "future" when `todayDay` is null (null comparisons in JS are falsy, not 0). Past months and future months you navigate to should have all days fully interactive.
- **Shape preference is stored as a 1-based month index in `month_shapes` jsonb.** `monthIdx` in React is 0-based. Use `monthIdx + 1` consistently when reading (`monthShapes[monthIdx + 1]`) and writing (`[mIdx + 1]: shapeKey`). A mismatch causes June to load January's shape.
- **Supabase upsert only updates the columns you pass.** `saveMonthShape` only includes `user_id` and `month_shapes` — `moods_seeded` is never touched. This is by design; don't add extra fields to that upsert.
