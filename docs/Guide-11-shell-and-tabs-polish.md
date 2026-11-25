# Guide 11 — Shell & Tabs Polish

A visual pass over the whole app: new top nav (year pill + avatar menu), a header with a progress bar, a **fixed bottom tab bar**, and all five tabs restyled onto a shared card surface. Also fixes two undefined CSS tokens, a dark-mode title contrast problem, and the iPhone home-bar overlap.

Design was approved in the interactive prototype: [`docs/prototypes/shell-polish.html`](prototypes/shell-polish.html) (v3). Open it next to the running app. Use the Before / After and Light / Dark toggles — "Before" is the shipped app.

> Numbered 11 because 10 is reserved for the year-in-review PDF. This is visual polish only and does not block or depend on Guide 10.

**Scope: one session if the steps are followed in order. No database change. No new dependency. No new serverless function.**

---

## What ships

| Area | Change |
|---|---|
| **Top nav** | Year stepper becomes a compact pill (top-left). **Account / Sign out move into an avatar menu** (top-right). Month row contains months only, with edge fades and scroll-snap. Selected month keeps the accent fill and gains a soft glow. |
| **Header** | The month shape sits in a tinted halo. "x of y days logged" becomes a slim progress bar with the count beside it. |
| **Tab bar** | **Fixed bottom bar** like a native app: icon + label per tab, selected tab gets an accent-tinted pill. Weather still only appears in the current month. |
| **Mood** | Grid sits on a card. The mood legend moves **into** the card as chips (it is no longer a fixed bar). "Edit moods" stays as a quiet link below. |
| **Habits** | One card. Soft week arrows. Today's column gets a tint band. Existing scroll layout and sizing rules are kept. |
| **Journal** | Day cells become small cards. The faint ✏️ on empty days is removed. |
| **Weather** | **Full-bleed**, follows light / dark. Pale sky by day, deep sky at night, **stars only in dark**. |
| **Stats** | Each section sits in a card. Summary tiles match. Export becomes a dashed utility row. |
| **Fixes** | Defines `--vt-surface` (used but never defined). Fixes the Weather tab's undefined `--vt-bg`. Month title readable in dark mode. Tab bar and toast respect the iPhone safe-area inset. No white flash on load in dark mode. |

---

## Decisions (settled — don't reopen)

1. **Avatar menu** holds Account and Sign out. The avatar shows the first letter of the user's email.
2. **Bottom tab bar, labels under icons.** Not icon-only.
3. **Progress bar under the title** replaces the plain "x of y days logged" text.
4. **All five tabs are polished in this guide**, not only the shell.
5. **The mood legend lives only on the Mood tab, inside the card.** It is removed from Habits, Weather and Stats (it only ever meant something on Mood; Stats already labels its bars by name).
6. **The faint ✏️ on empty Journal days is removed.**
7. **Weather is full-bleed and follows the system theme.** Stars only in dark. This **reverses** the existing rule that the `--vt-weather-*` tokens are "always dark" (see Step 1 and the CLAUDE.md edits at the end).

---

## What the prototype hides (read before building)

- **The app follows `prefers-color-scheme`, not a toggle.** The prototype flips a `data-theme` attribute. In the app, every dark value already lives in the `@media (prefers-color-scheme: dark)` block of `tokens.css`. Do **not** add a `data-theme` mechanism. To test dark, use DevTools → Rendering → *Emulate CSS prefers-color-scheme* (this flips the real media query; Chrome's "force dark" flag does not — see the 08b gotcha).
- **Inline styles can't do media queries.** Two places need a value that differs by theme and can't come from an existing token: the month title colour (Step 1 adds a weight token to solve it) and the Weather stars (a `<style>` block with a media query, the same precedent as the existing `<style>` blocks in `WeatherTab.jsx` and `HabitsTab.jsx`).
- **`--vt-surface` and `--vt-bg` are used but not defined anywhere** (8 uses in `WeatherTab.jsx`, 1 in `JournalTab.jsx`). Those surfaces currently render transparent. The prototype defines `--vt-surface` for its own use, so it looks right there; the app needs the real token (Step 1).
- **The Weather tab is rendered inside `App.jsx`'s padded, 720px-capped container.** Full-bleed means rendering it *outside* that container and capping its inner content instead (Step 5).
- **Everything that is `position: fixed` at the bottom now competes with the tab bar:** `MoodLegend` (being removed), `Toast` (`bottom: 84px`), and the page's `paddingBottom: 72px`. Overlays must stay *above* the tab bar, so give it `z-index: 50`. (The first draft of this guide said all sheets were at 9998. They are not: `MoodDrawer` was at 40/41 and had to be raised — see As built.)
- **`WeatherTab` has its own `minHeight: 100vh` and `paddingBottom: 120`** left over from when it was a standalone screen. Both go.
- **Habits has hard layout rules** from the Guide 04 gotchas: labels live **outside** the scroll container, row heights are an explicit `44px` on both sides, and `COL_W` is declared after `days`. Restyle only. Do not change the structure.

---

## Contrast findings (measured, drive some decisions below)

Computed WCAG ratios for the colours this guide touches:

| Thing | Before | After |
|---|---|---|
| `--vt-text-tertiary` on page bg, light | 2.7 : 1 | **3.3 : 1** (`#8A8580`) |
| `--vt-text-tertiary` on page bg, dark | 3.3 : 1 | **4.7 : 1** (`#7A8AA2`) |
| Month title (`month.text`) on dark bg | **1.3 – 2.3 : 1** (effectively unreadable) | text-primary in dark, `month.text` in light (6.5 – 11 : 1) |
| Nav active label as `month.accent` on light bg | would be 2.5 – 4.5 : 1 | use `month.text` in light (6.5 – 11 : 1), text-primary in dark |
| Weather light: muted `#5A6A80` on `#E8EEF4` | — | 4.7 : 1 |
| Weather light: eyebrow `#8A6A2A` on `#E8EEF4` | (amber `#C8A96E`, ~2 : 1) | 4.3 : 1 |
| Weather light: selected chip `#7A5A1C` on tinted amber | — | 5.2 : 1 |
| Weather dark: muted / eyebrow on `#13151F` | 7.7 / 8.1 : 1 | unchanged |

**Known, not changing here:** white text on the selected month pill (`month.accent`) is 2.7 – 4.9 : 1 depending on month (Aug and Sep are the lowest). That is existing behaviour and the prototype keeps it. If it bothers you, a follow-up could switch the selected pill to a tinted background with `month.text`.

---

## Build steps

Work on a branch: `git checkout -b feat/guide-11-shell-polish`. One commit per step. Run `npm test` after each.

### Step 1 — Tokens (`src/tokens.css`)

Add to **light** `:root`:

```css
--vt-surface: #FCFBF8;              /* card surface */
--vt-month-text-weight: 100%;       /* how much of month.text shows; see PageHeader */
--vt-text-tertiary: #8A8580;        /* was #9A9590 — contrast */

/* Internal Weather — now follows the theme (was always dark) */
--vt-weather-bg:      #E8EEF4;
--vt-weather-surface: #F6F4F0;
--vt-weather-text:    #2A2825;
--vt-weather-muted:   #5A6A80;
--vt-weather-border:  #D3DAE2;
--vt-weather-card:        #FCFBF8;
--vt-weather-select-bg:   rgba(200,169,110,0.24);
--vt-weather-select-text: #7A5A1C;
--vt-weather-eyebrow:     #8A6A2A;
```

Add to the **dark** block:

```css
--vt-surface: #232839;
--vt-month-text-weight: 0%;
--vt-text-tertiary: #7A8AA2;        /* was #607088 */

--vt-weather-bg:      #13151F;      /* unchanged */
--vt-weather-surface: #1C1F2E;      /* unchanged */
--vt-weather-text:    #D4E4F0;      /* unchanged */
--vt-weather-muted:   #8BADC0;      /* unchanged */
--vt-weather-border:  #2E3A5C;      /* unchanged */
--vt-weather-card:        color-mix(in srgb, #13151F 60%, transparent);
--vt-weather-select-bg:   rgba(200,169,110,0.16);
--vt-weather-select-text: #C8A96E;
--vt-weather-eyebrow:     #C8A96E;
```

Update the header comment on the weather block (it currently says "always dark regardless of system preference").

**Using the weight token:** a month-coloured text that is readable in both modes is
`color: color-mix(in srgb, ${month.text} var(--vt-month-text-weight), var(--vt-text-primary))` — in light that is 100 % `month.text`, in dark it is 100 % `--vt-text-primary`. `color-mix()` is already relied on throughout the app.

**Rule amendment:** CLAUDE.md says "do not introduce new token names for weather UI". The four new `--vt-weather-card / -select-bg / -select-text / -eyebrow` tokens are a deliberate, scoped exception: amber on a light sky fails contrast, so the selected/eyebrow colours genuinely differ by theme. Everything else reuses existing names.

**Regression test — `src/tokens.test.js`** (this is what would have caught the undefined tokens). It reads every `.jsx`/`.js`/`.css` under `src/` and `index.html` (skip `*.test.*`), collects every `var(--vt-…)` reference, and asserts each name is defined in `tokens.css` or is set by a `style`/`<style>` in `src/` (e.g. sticker-scoped vars). Allow-list anything legitimately set at runtime, keep the list short and commented. Vitest runs it in the default node environment.

### Step 2 — Load without a flash (`index.html`, `App.jsx`)

- Replace the hardcoded `body { background: #FDFCFB }` with the theme-aware pair, since `tokens.css` loads after JS:
  `body { background: #F6F4F0 } @media (prefers-color-scheme: dark) { body { background: #1C1F2E } }`
- Add `<meta name="theme-color" content="#F6F4F0" media="(prefers-color-scheme: light)">` and the dark `#1C1F2E` twin.
- **Do not** edit `manifest.json` (`background_color` cannot be theme-aware; `theme_color` is already dark).
- `App.jsx` "Loading…" screen: replace the bare text with the current month's shape, gently pulsing (`opacity` only, so it is cheap and Safari-safe), over `--vt-bg-primary`. Respect `prefers-reduced-motion`.

### Step 3 — Shell (`src/components/layout/`)

All inline styles; use the prototype's "After" CSS as the visual reference.

- **`AccountMenu.jsx` (new).** Round 32px avatar button (`aria-label="Account menu"`, `aria-haspopup="menu"`, `aria-expanded`), initial = first letter of the user's email upper-cased (fall back to `•`). Popover with **Account** and **Sign out** (`role="menu"` / `role="menuitem"`). Closes on outside click, `Escape`, and after choosing. Receives `email`, `onAccount`, `onSignOut`.
- **`AppNav.jsx`.** Top row: year pill (`‹ 2026 ›`, 28–32px buttons, `tabular-nums`) left, `AccountMenu` right. Below: month row — months only, edge fades (22px gradient overlays using `--vt-bg-primary`), `scroll-snap-type: x proximity`, selected = `month.accent` fill + soft glow. Keep the existing `scrollIntoView` effect. New prop: `email`.
- **`PageHeader.jsx`.** 64px halo (radial tint of the accent + 1px dashed ring) around the month shape; title uses the weight-token colour from Step 1; below it a 4px progress track (`role="progressbar"` with `aria-valuenow/min/max`, `aria-label="Days logged"`) and `"{logged} of {days} days"`. Width transitions over 0.6s; skip the transition under `prefers-reduced-motion`.
- **`TabBar.jsx` → fixed bottom bar.** `<nav aria-label="Sections">`, `position: fixed`, `z-index: 50`, `padding-bottom: calc(8px + env(safe-area-inset-bottom, 0px))`, frosted background (`color-mix` of `--vt-bg-primary` + `backdrop-filter: blur(16px)`, include the `-webkit-` prefix), top hairline. Each tab: 46×28 pill around a 22px stroke icon, 10px label beneath. Selected: `aria-current="page"`, pill = accent at ~17 %, icon + label use the weight-token month colour. Icons are inline SVG with `aria-hidden="true"` so each button's accessible name stays exactly the tab name (`App.test.jsx` finds it with `getByRole("button", { name: "journal" })`). Keep the existing `showWeather` prop and tab order.
- **`Card.jsx` (new, in `layout/`).** The one shared surface: `--vt-surface` background, 1px border at ~70 % of `--vt-border`, `--vt-radius-lg` (16px), 14px padding, shadow `0 1px 2px rgba(0,0,0,.04), 0 6px 20px color-mix(in srgb, accent 8%, transparent)`. Props: `accent`, `style`, `children`. Replaces the repeated ad-hoc card styles.
- **`MoodLegend.jsx`.** No longer `position: fixed`. Becomes inline chips (9px dot + name in a pill) rendered by `MoodTab` inside its card, under a hairline. Remove it from `App.jsx`.
- **`Toast.jsx`.** `bottom: calc(84px + env(safe-area-inset-bottom, 0px))` so it floats above the tab bar. Everything else unchanged.
- **`App.jsx`.** Pass `email` to `AppNav` (check the shape: elsewhere the code reads `currentUser.user?.id ?? currentUser.id` — read the email defensively the same way). Replace `paddingBottom: "72px"` with room for the tab bar (about `calc(88px + env(safe-area-inset-bottom, 0px))`). Move `<TabBar>` to render as the fixed bar (its position in the JSX no longer matters for layout, but keep it after the content). Remove `<MoodLegend>`.

### Step 4 — Tabs (restyle only; no logic changes)

- **`MoodTab.jsx`.** Wrap the grid in `Card` with a kicker row (`MONTH` left, "tap a day to log" right, 10px uppercase tertiary). Chips legend inside the card. "Edit moods" as a centred quiet underlined link. Today's cell ring: `0 0 0 2px var(--vt-surface), 0 0 0 4px accent` so it separates from the card. **Do not touch** the grid mechanics, ink-fill animation, sticker rendering, shape picker or the 1-based `month_shapes` indexing.
- **`HabitsTab.jsx`.** One `Card`. Week arrows: 32px soft circles (`--vt-bg-secondary` fill, no border). Today's column: accent tint (≈9 %) band running from the day header down through the sleep row, rounded at both ends. "Edit habits" becomes a soft pill button. **Keep:** labels outside the scroll container, `ROW_H = 44px` on both sides, `COL_W` declared after `days`, the `type=number` spinner styles.
- **`JournalTab.jsx`.** Calendar cells: `--vt-surface` fill, hairline border, subtle shadow; days with an entry get an accent tint (≈9 %) and a stronger border; today gets a 1px accent ring. Remove the `✏️`. Keep the mood dots, the italic Lora preview, hover lift, and `onOpenEntry`. Blank leading cells stay empty. The `JournalEntry` overlay is untouched except that its weather strip now resolves `--vt-surface` for real.
- **`StatsTab.jsx`.** Summary tiles → card style. Mood Distribution, Sleep and Habit Completion each in a `Card` under a Lora section heading. Bars: 7px track, `--vt-bg-tertiary` at ~70 %, 6px radius. Export becomes a dashed-border row (`1px dashed --vt-border-strong`, transparent fill). **Do not touch** `SleepScatter` maths or `ExportSheet`.

### Step 5 — Weather (`WeatherTab.jsx`, `App.jsx`)

- **`App.jsx`:** render `WeatherTab` *outside* the `padding: 0 14px; maxWidth: 720px` wrapper so it can run edge to edge. Inside `WeatherTab`, cap the content column at 720px and centre it.
- **Tokens:** replace `var(--vt-bg)` → `var(--vt-weather-bg)`; the card/field surfaces that used `var(--vt-surface)` → `var(--vt-weather-card)`; the report card and modals → `var(--vt-weather-surface)`; selected chip colours and the eyebrow → the new `--vt-weather-select-*` / `--vt-weather-eyebrow`. Leave the amber `--vt-accent` for the Generate button (its `--vt-accent-text` label is 6.2 : 1 already).
- **`S.wrap`:** drop `minHeight: "100vh"` and shrink `paddingBottom` from 120 to ~24 (the page already pads for the tab bar). Background `linear-gradient(180deg, var(--vt-weather-bg), var(--vt-weather-surface))`, hairline top and bottom borders in `--vt-weather-border`.
- **Stars, dark only:** inside the component's existing `<style>` block, add a class (e.g. `.vt-sky`) whose `::before` holds 4–5 tiny `radial-gradient` dots, wrapped in `@media (prefers-color-scheme: dark) { … }`. `pointer-events: none`; keep content above it with `position: relative`. No animation, so nothing to gate behind `prefers-reduced-motion`.
- **Preserve all behaviour.** Guide 06 gotcha: only presentation changes. Slots, chips, pips, free-text, rare slot, the Redo dialog, the rate-limit notice and `onSave` receiving the full `weather_report` object stay exactly as they are.

### Step 6 — Tests

Existing 118 tests must keep passing. Add:

| Test | Asserts |
|---|---|
| `tokens.test.js` | Every `var(--vt-*)` used in `src/` + `index.html` is defined (Step 1). |
| `AccountMenu.test.jsx` | Avatar shows the initial; menu hidden by default; click opens it; **Account** and **Sign out** fire their handlers and close the menu; `Escape` and outside-click close it. |
| `TabBar.test.jsx` | Renders all five tabs when `showWeather`, four otherwise; selected tab has `aria-current="page"`; clicking calls `onTabChange` with the key; button names are exactly the tab names. |
| `PageHeader.test.jsx` | Progressbar `aria-valuenow` equals logged days; text reads `"{n} of {days} days"`; 0 logged does not render `NaN`. |
| `App.test.jsx` (extend) | Mood tab shows the legend names; Habits tab does **not**; Account is reachable via the avatar menu and opens the Account panel; Sign out via the menu calls `supabase.auth.signOut`. |

### Step 7 — Verify

1. `npm test` and `npm run build` pass. (As built: bundle 530.3 → 539.0 kB, gzip 148.7 → 151.2 kB.)
2. `npm run dev`, then walk **every tab × light × dark** (DevTools → Rendering → Emulate CSS prefers-color-scheme) at 390px wide and at desktop width. Check at least Jan, Aug (low-contrast accent), Nov (current month, so Weather appears) and Dec.
3. Weather: pale sky in light with no stars; deep sky with stars in dark; full-bleed at desktop width with the content column centred. Generate a report end to end (uses a daily quota, so once).
4. Open and close every overlay (Journal entry, Mood drawer, Habit drawer, shape picker, Export sheet, Account panel) and confirm each sits **above** the tab bar.
5. Provoke the toast (go offline and toggle a habit) and confirm it floats above the bar.
6. **On a real iPhone PWA:** home-bar inset clears the tab bar; no white flash on a dark-mode cold launch; the keyboard opening on the Habits sleep inputs does not leave the tab bar floating over the field.

---

## Gotchas to add to CLAUDE.md when this ships

- **Weather tokens follow the theme now.** They are no longer "always dark". New tokens `--vt-weather-card / -select-bg / -select-text / -eyebrow` exist because amber text fails contrast on a light sky.
- **Every `var(--vt-*)` must be defined.** `tokens.test.js` enforces it. An undefined var silently renders transparent / inherited — it is not an error.
- **Month-coloured text needs the weight token.** `color-mix(in srgb, ${month.text} var(--vt-month-text-weight), var(--vt-text-primary))`. Raw `month.text` is unreadable in dark mode (1.3–2.3 : 1).
- **The tab bar is `position: fixed`, `z-index: 50`.** Overlays must stay above it (100+); the Toast and the page bottom padding both account for it plus `env(safe-area-inset-bottom)`.
- **The mood legend is part of the Mood card, not a global bar.**

## Not in this guide

- Light/dark **toggle** setting (the app follows the system, as before).
- Selected month pill contrast (noted above).
- Restyling the drawers and sheets (Mood, Habit, Shape picker, Export, Account, Login). Candidates for a follow-up once the shell lands.
- Guide 10 (year-in-review PDF).

---

## As built (2026-11-24)

Built on `feat/guide-11-shell-polish`. Deviations from the plan above, and things found while building:

- **Mood header kept.** The real Mood tab already had a header row (month name button that opens the shape picker, and an "✦ Edit" pill). Both stay, inside the card. There is no separate kicker row or "Edit moods" link.
- **`MoodDrawer` was under the tab bar.** Its backdrop/sheet were `z-index` 40/41, below the bar's 50, which would have hidden the bottom of the "customize moods" sheet. Raised to 110/111. A test (`TabBar.test.jsx`, "stacking") now reads the z-index of every overlay file and fails if one sits at or below the bar.
- **`--vt-text` was also undefined** (the Weather option buttons' text colour). Found by `tokens.test.js` the moment it was written; mapped to `--vt-weather-text`.
- **Month-row edge fades are a CSS mask**, not overlay gradients. Overlays filled with `--vt-bg-primary` showed as a darker patch against the dark-mode glow.
- **Page glow uses the month accent.** The old `month.bg` mix went muddy grey in dark mode. New tokens `--vt-glow-a` / `--vt-glow-b` (16/12 % light, 14/10 % dark), matching the approved prototype.
- **Weather stars tile** (`background-size: 260px`) because percentage positions on a very tall section came out sparse.
- **Header copy is "x of y days"**, as in the prototype, so three `App.test.jsx` matchers were updated from "days logged".
- **Habits:** `COL_W` now subtracts 190 instead of 160 from the window width, to account for the card's extra horizontal padding and border. Habit buttons gained `aria-label` / `aria-pressed`.
- **Not changed:** the sleep scatter maths, `ExportSheet`, `JournalEntry` overlay, drawers (apart from the z-index), Login/Reset screens, `manifest.json`.
- **Tests:** 118 → 141 (new: `tokens`, `AccountMenu`, `TabBar`, `PageHeader`, four shell tests in `App.test.jsx`).

**Verified:** every tab in light and dark at 390px, rendered headlessly through the real `App` with the Supabase client stubbed (sample data). Checked the avatar menu, the Weather tab's pale sky and starry night sky, and that the Journal tab marks itself `aria-current`.

**Not yet verified (needs a real device or login):** the iPhone home-bar inset and keyboard behaviour on the Habits sleep inputs, a dark-mode cold-launch flash on the installed PWA, generating a Weather report end to end (uses a daily quota), and the error Toast sitting above the bar.

**Known and left alone:** error text in the Weather tab (`#e07070`) is low-contrast on the pale light-mode sky (~2.6 : 1); the Generate button's disabled label has the same dim-on-amber look it always had.
