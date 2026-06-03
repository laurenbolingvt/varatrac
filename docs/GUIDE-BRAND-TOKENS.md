# Varatrac — Brand Identity & Token System Guide
## Visual Facelift, Dark/Light Mode, Password Login

> **What this guide covers:** Developing a brand identity system, installing a
> CSS design token file, migrating App.jsx to use tokens throughout, fixing
> dark mode, and adding password login alongside magic link auth.
>
> **Actual time taken:** ~2 hours
>
> **Result:** Full light/dark mode support, cohesive color palette, password
> login working, all data intact.

---

## Part 1 — Brand Identity System

### Brand Personality

Varatrac's personality is **contemplative, not clinical**. If the app were a
person, she'd be the friend who keeps a beautiful paper journal, notices the
quality of light through a window before she notices the time, and describes
her mood as "a strange pressure behind the eyes, like weather coming."

- **Literate, not literary** — precise and evocative without being purple
- **Private, not secretive** — warm with those she trusts, and those she trusts are few
- **Cyclical, not linear** — thinks in seasons, marks time by what was blooming
- **Archetype:** The Sage with a thread of the Caregiver

### The Two Visual Worlds

Varatrac has two distinct visual environments:

**Light world** (Mood, Habits, Journal, Stats): Cream paper backgrounds, ink
text, warm linen surfaces. Feels like a beautiful physical planner.

**Dark world** (Internal Weather, and dark mode overall): Deep night-sky
backgrounds, pale text, atmospheric. The Internal Weather tab stays dark
regardless of system preference — opening it should feel like stepping outside
at night.

**The one constant across both worlds:** Amber (`#C8A96E`). Never changes
between light and dark mode. Anchors every CTA button, active tab indicator,
and journal margin rule.

### Color Palette

**Primary — atmosphere & depth**
- `#1C1F2E` Night sky — darkest bg, dark mode primary
- `#2E3A5C` Midnight blue — secondary dark surface
- `#4A6080` Dusk slate — borders, dividers
- `#8BADC0` Fog blue — muted accent, secondary text on dark
- `#D4E4F0` Pale sky — lightest tint

**Accent — warmth & emotional signal (never changes between modes)**
- `#C8A96E` Amber light — CTAs, active tab, highlights
- `#E8D5B0` Warm mist — soft accent bg
- `#B07A8A` Dusk rose — journal margin rule, mood signal
- `#7AAA8A` Clearwater — calm states, completion indicators

**Neutrals — surfaces & structure**
- `#F6F4F0` Cream paper — light mode primary bg
- `#EAE7E0` Linen — secondary surfaces
- `#C0BCBA` Stone — disabled states
- `#3A3835` Ink — primary text on light bg

**Mood colors (weather-mapped)**
- Joyful → `var(--vt-mood-joy)` `#C8A96E` — golden hour
- Sad → `var(--vt-mood-low)` `#4A6080` / `#8BADC0` dark — overcast
- Tired → `var(--vt-mood-foggy)` `#8BADC0` / `#4A6080` dark — marine layer
- Meh → `var(--vt-mood-calm)` `#7AAA8A` — clear sky
- Anxious → `var(--vt-mood-anxious)` `#B07A8A` — strange twilight
- Annoyed → `var(--vt-mood-stormy)` `#2E3A5C` / `#D4E4F0` dark — pressure system

Note: Stormy inverts between modes so it stays readable. Navy in light mode,
pale sky in dark mode.

### Typography

Already loaded in the app — just used differently as a two-register system:

- **Lora (serif, italic)** — emotional register. Generated weather reports,
  journal dates, section headings. Things worth reading slowly.
- **DM Sans** — functional register. UI labels, navigation, button text,
  habits names. 300 light for body, 400 for labels, 500 for actions.

**Rule: Lora for the poetic, DM Sans for the practical. Never mix in the
same sentence.**

---

## Part 2 — Installation

### Step 1 — Fix main.jsx imports

The existing `main.jsx` was missing named imports for `StrictMode` and
`createRoot`. This caused `ReferenceError: createRoot is not defined`.

Open `src/main.jsx` and make sure it reads exactly:

```jsx
import './tokens.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
```

Two things changed from the broken version:
- `React` → `{ StrictMode }` (named export from react)
- `ReactDOM` → `{ createRoot }` (named export from react-dom/client)
- `import './tokens.css'` added as the first line

### Step 2 — Create the token file

Run this entire block in your VS Code terminal
(`Ctrl+\`` to open it, confirm prompt shows `mood-tracker-app %`):

```bash
mkdir -p src

cat > src/tokens.css << 'TOKENEOF'
/* =============================================================
   Varatrac Design Tokens — src/tokens.css
   Auto dark/light mode via prefers-color-scheme.
   Imported in main.jsx as the very first import.
   Never hardcode a color in App.jsx — use these variables.
   ============================================================= */

/* ── Light mode (default) ─────────────────────────────────── */
:root {
  --vt-bg-primary:    #F6F4F0;
  --vt-bg-secondary:  #EAE7E0;
  --vt-bg-tertiary:   #D8D4CC;

  --vt-text-primary:   #2A2825;
  --vt-text-secondary: #5A5550;
  --vt-text-tertiary:  #9A9590;

  --vt-border:         #D8D4CC;
  --vt-border-strong:  #C0BCBA;

  --vt-accent:         #C8A96E;
  --vt-accent-text:    #3A2A10;
  --vt-accent-soft:    #E8D5B0;

  --vt-mood-joy:       #C8A96E;
  --vt-mood-calm:      #7AAA8A;
  --vt-mood-low:       #4A6080;
  --vt-mood-anxious:   #B07A8A;
  --vt-mood-foggy:     #8BADC0;
  --vt-mood-stormy:    #2E3A5C;

  --vt-weather-bg:      #1C1F2E;
  --vt-weather-surface: #2E3A5C;
  --vt-weather-text:    #D4E4F0;
  --vt-weather-muted:   #8BADC0;
  --vt-weather-border:  #3A4A60;

  --vt-journal-bg:      #F6F4F0;
  --vt-journal-rule:    #E0DDD8;
  --vt-journal-margin:  #B07A8A;
  --vt-journal-text:    #2A2825;

  --vt-radius-sm: 8px;
  --vt-radius-md: 12px;
  --vt-radius-lg: 16px;
  --vt-radius-xl: 24px;
}

/* ── Dark mode — fires automatically when iPhone is in dark mode ── */
@media (prefers-color-scheme: dark) {
  :root {
    --vt-bg-primary:    #1C1F2E;
    --vt-bg-secondary:  #252A3A;
    --vt-bg-tertiary:   #2E3A5C;

    --vt-text-primary:   #E8EAF0;
    --vt-text-secondary: #A0AABC;
    --vt-text-tertiary:  #607088;

    --vt-border:         #3A4A60;
    --vt-border-strong:  #4A6080;

    --vt-accent:         #C8A96E;
    --vt-accent-text:    #F5ECD8;
    --vt-accent-soft:    #3A2A10;

    --vt-mood-joy:       #C8A96E;
    --vt-mood-calm:      #7AAA8A;
    --vt-mood-low:       #8BADC0;
    --vt-mood-anxious:   #B07A8A;
    --vt-mood-foggy:     #4A6080;
    --vt-mood-stormy:    #D4E4F0;

    --vt-weather-bg:      #13151F;
    --vt-weather-surface: #1C1F2E;
    --vt-weather-text:    #D4E4F0;
    --vt-weather-muted:   #8BADC0;
    --vt-weather-border:  #2E3A5C;

    --vt-journal-bg:      #1C1F2E;
    --vt-journal-rule:    #2E3A5C;
    --vt-journal-margin:  #B07A8A;
    --vt-journal-text:    #E8EAF0;
  }
}
TOKENEOF
```

**Verify it loaded:**
1. Run `npm run dev` → open `http://localhost:5173`
2. Open DevTools (`Cmd+Option+I`) → Elements tab → click `:root`
3. In the Styles panel you should see all `--vt-*` variables listed
4. If missing: confirm `import './tokens.css'` is the first line in `main.jsx`
   and that the path is exactly `'./tokens.css'` (not `'../tokens.css'`)

---

## Part 3 — Migrate App.jsx

Replace `src/App.jsx` entirely with the tokenized version. The full file is
maintained in the repo. Key changes made:

### What changed

**MOODS array** — colors updated to brand palette using CSS variable tokens:
```jsx
const MOODS = [
  { id: 1, name: "Joyful",  color: "var(--vt-mood-joy)",     emoji: "✨" },
  { id: 2, name: "Sad",     color: "var(--vt-mood-low)",     emoji: "💧" },
  { id: 3, name: "Tired",   color: "var(--vt-mood-foggy)",   emoji: "😴" },
  { id: 4, name: "Meh",     color: "var(--vt-mood-calm)",    emoji: "☁️" },
  { id: 5, name: "Anxious", color: "var(--vt-mood-anxious)", emoji: "🌀" },
  { id: 6, name: "Annoyed", color: "var(--vt-mood-stormy)",  emoji: "🙄" },
];
```

**SVG shapes** — all `fill=` and `stroke=` attributes changed to
`style={{ fill: col }}` and `style={{ stroke: col }}`. This is required
for CSS custom property values to work inside SVG. Attribute-based fill/stroke
does not resolve CSS variables; inline styles do.

**resolveMoodColor() helper** — added at the top of App.jsx. Resolves a CSS
variable string like `"var(--vt-mood-joy)"` to a real hex value for contexts
that cannot use CSS variables: drop-shadow filters, border shorthand with
opacity (`${color}22`), background-color with alpha.

```jsx
function resolveMoodColor(color) {
  if (!color || !color.startsWith("var(")) return color;
  try {
    const varName = color.replace("var(", "").replace(")", "").trim();
    const resolved = getComputedStyle(document.documentElement)
      .getPropertyValue(varName).trim();
    return resolved || "#8BADC0";
  } catch {
    return "#8BADC0";
  }
}
```

**All hardcoded UI colors** — replaced throughout every component:
- `#fff` → `var(--vt-bg-primary)`
- `#CCC`, `#BBB`, `#AAA` → `var(--vt-text-tertiary)`
- `#666`, `#555` → `var(--vt-text-secondary)`
- `#EDE9E5`, `#E5E0DC` → `var(--vt-border)`
- `#F2EEE9`, `#F5F2EE` → `var(--vt-bg-tertiary)`
- `#fff` card backgrounds → `var(--vt-bg-secondary)`

**Month gradient (critical dark mode fix)** — the per-month `bg` pastel color
was overriding the dark token background, making everything invisible in dark
mode. Fixed using `color-mix()` to reduce the gradient to 18% opacity:

```jsx
// Main app background — in the outermost App div
background: `radial-gradient(ellipse at 20% 10%, color-mix(in srgb, ${month.bg} 18%, transparent), transparent 55%), radial-gradient(ellipse at 80% 90%, color-mix(in srgb, ${month.bg} 18%, transparent), transparent 55%), var(--vt-bg-primary)`,

// Journal entry background — in JournalEntry component
background: `radial-gradient(ellipse at 20% 10%, color-mix(in srgb, ${month.bg} 18%, transparent), transparent 50%), var(--vt-journal-bg)`,
```

### What deliberately did NOT change

**MONTH_DATA** — all per-month `bg`, `accent`, and `text` values are untouched.
March is green, October is orange. These are intentional seasonal theming and
should stay distinct. They are NOT replaced with tokens.

**All logic and data flow** — `upsertDay`, `loadMonth`, `toggleMood`,
`toggleHabit`, `updateSleep`, `updateJournal`, all state, all Supabase calls —
identical to the previous version.

**SVG path data** — all shape artwork is pixel-perfect identical. Only the
color delivery mechanism changed (`fill=` → `style={{ fill }}`).

**Mood IDs** — unchanged. All existing Supabase data resolves correctly.
The color value stored in the database is the mood ID number (1–6), not the
color hex. Updating the display color has zero effect on stored data.

---

## Part 4 — Password Login

Added password login alongside magic link in `LoginScreen`. Required because:
- Magic link rate limit (3/hour on Supabase free tier) blocks testing
- iPhone PWA cannot use magic links (opens Safari, separate storage context,
  session never reaches the home screen app)

### Set a password via Supabase SQL editor

If you ever need to set/reset a password without email access:

1. Supabase dashboard → SQL Editor
2. Run:
```sql
UPDATE auth.users
SET encrypted_password = crypt('yournewpassword', gen_salt('bf'))
WHERE email = 'your@email.com';
```
3. Returns "Success. No rows returned" — this is correct for UPDATE statements.

To verify it worked:
```sql
SELECT email, encrypted_password IS NOT NULL as has_password
FROM auth.users
WHERE email = 'your@email.com';
```

### LoginScreen now has a mode toggle

The login screen shows a segmented toggle: **Password** | **Magic Link**

- Password mode: email + password fields, calls `supabase.auth.signInWithPassword()`
- Magic link mode: email only, calls `supabase.auth.signInWithOtp()`
- Both modes use the same token-based styling and respond to dark mode
- "Try a different method" button shown after magic link is sent

**Recommended for iPhone PWA users:** Always use Password mode.
**Recommended for desktop:** Either works.

---

## Part 5 — Supabase URL Configuration

When developing locally, the Supabase Site URL must point to localhost or
magic link redirects go to the live Vercel URL instead.

**For local development:**
- Authentication → URL Configuration → Site URL: `http://localhost:5173`
- Redirect URLs: add `http://localhost:5173/**`

**Before pushing to production:**
- Switch Site URL back to `https://your-app.vercel.app`
- Confirm `https://your-app.vercel.app/**` is in Redirect URLs

---

## Gotchas Encountered

**`createRoot is not defined`** — `main.jsx` was using `createRoot` and
`StrictMode` without importing them. Fix: change `import React from 'react'`
to `import { StrictMode } from 'react'` and `import ReactDOM from 'react-dom/client'`
to `import { createRoot } from 'react-dom/client'`.

**Magic link redirects to live site during local dev** — Supabase Site URL
was set to the Vercel URL. Fix: change Site URL to `http://localhost:5173`
while developing locally.

**Email rate limit exceeded** — Supabase free tier allows 3 auth emails per
hour across all email-based auth methods (magic link AND password recovery).
Fix: set password directly via SQL editor (see Part 4 above).

**SVG fills invisible in dark mode** — SVG `fill=` attributes don't resolve
CSS custom properties. Fix: change all `fill={col}` to `style={{ fill: col }}`
on every SVG element in every shape component.

**Dark mode journal washed out** — `JournalEntry` had its own
`radial-gradient(... ${month.bg} ...)` background separate from the main app
div. Required the same `color-mix()` fix as the main background.

**Month pastel gradients overriding dark tokens** — `month.bg` values are
light pastels (`#FBF0F5`, `#FFF8F2` etc). At full opacity they wash out the
dark background tokens completely. Fix: wrap in
`color-mix(in srgb, ${month.bg} 18%, transparent)` to reduce to a subtle tint.

---

## Final Checklist

- [x] `src/tokens.css` created with full light/dark token set
- [x] `src/main.jsx` fixed — correct named imports, tokens imported first
- [x] `src/App.jsx` fully migrated to CSS custom properties
- [x] SVG fill= attributes converted to style={{ fill }} throughout
- [x] `resolveMoodColor()` helper added for contexts needing real hex values
- [x] `color-mix()` applied to month gradients in App and JournalEntry
- [x] Password login added to LoginScreen alongside magic link
- [x] Dark mode tested on desktop (DevTools emulation)
- [x] Dark mode tested on iPhone (Settings → Display & Brightness → Dark)
- [x] Light mode verified — seasonal colors and gradients intact
- [x] All tabs functional — Mood, Habits, Journal, Stats
- [x] All existing data intact — mood IDs unchanged, Supabase data unaffected
- [x] Committed and deployed to Vercel
- [x] Supabase Site URL restored to production URL after local testing
- [x] CLAUDE.md changelog updated
- [x] This guide saved to docs/GUIDE-BRAND-TOKENS.md
- [x] Updated CLAUDE.md pasted into Claude Project Instructions
