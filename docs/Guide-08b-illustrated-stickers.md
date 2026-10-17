# Guide 08b — Illustrated Stickers

Adds 14 hand-drawn SVG "stickers" to the shape picker, alongside the 12 classic shapes. Art layer plus one small mechanic: a sticker colours **one zone per mood** (up to 3) instead of one colour for the whole shape. The grid, ink-fill animation, 3-mood cap and storage (`user_settings.month_shapes`) are unchanged.

Design was approved in the interactive prototype: [`docs/prototypes/guide-08b-sticker-picker.html`](prototypes/guide-08b-sticker-picker.html). Open it to compare against the shipped app or to re-tune values.

---

## What ships

| Feature | Description |
|---|---|
| 14 stickers | `src/assets/shapes/*.svg`. Shape key = file name (`candy-cane`, `ghost`, `pumpkin`, …). |
| Zone colouring | 1 mood → all three zones; 2 moods → zone 1, then zones 2+3 together; 3 moods → one each. |
| Empty state | Faint (53% opacity), desaturated (33%), stroked in the month accent — like the classic outlines. |
| Picker | Bottom sheet now has **Classic** and **Stickers** sections (+ the grid tile last). Scrolls on short screens. |
| Theming | Black stroke in light and dark mode (`--vt-sticker-ink`), stroke width 0.75× the source art. |
| Per-sticker options | Glow and "tint extras" are set per sticker in a small manifest. |

No database change. A sticker key is just another string in `month_shapes`.

---

## Decisions (and why)

- **`pumpkin` replaces the classic pumpkin.** Same key, so October's default and any saved `"pumpkin"` choice show the new art with no migration. The old `Pumpkin` component was deleted.
- **Duplicate removed.** `mug.svg` was dropped in favour of `hot-cocoa-mug.svg`.
- **Black stroke everywhere.** Chosen over per-mood automatic ink. Known trade-off: black vs the dark-mode background is ~1.3:1, and vs the darkest default mood (Annoyed `#2E3A5C`) ~1.9:1, so those outlines fade. Shapes stay readable from their fills. Empty days use the month accent, so they stay visible.
- **Inline SVG (not `<img>`)** so zones can be recoloured with CSS.
- **Stripped `c2pa:manifest` metadata** from the art files (≈6 KB base64 each, provenance only, unused at runtime).

---

## Files

| File | Change |
|---|---|
| `src/assets/shapes/*.svg` + `README.md` | New. 14 stickers and the art contract. |
| `src/components/shapes/stickers.jsx` | New. Loads the SVGs (`import.meta.glob`, `?raw`, eager), prepares markup, builds one component per sticker, holds the per-sticker option manifest. |
| `src/components/shapes/stickers.css` | New. Theming rules for the inside of the SVG. |
| `src/components/shapes/resolveMoodColor.js` | `resolveMoodColor` moved here (unchanged) to avoid an import cycle; still re-exported from `shapes/index.jsx`. |
| `src/components/shapes/index.jsx` | `CLASSIC_SHAPES`, merged `SHAPES`, `CLASSIC_KEYS`, `STICKER_KEYS`, `shapeLabel()`. Old `Pumpkin` removed. |
| `src/components/MoodTab.jsx` | `IllustratedCell` passes `fillColors` and uses `Shape.defaultSize` (45 for stickers, 40 for classics). Picker split into `ShapeSection`s. |
| `src/tokens.css` | `--vt-sticker-ink` (#000) and `--vt-sticker-paper` (white; `#3A4A60` in dark mode). |
| `src/components/shapes/stickers.test.jsx` | New. 24 tests. |

---

## How it works

**Shape API.** Stickers use the same props as classic shapes — `{ filled, fillColor, accent, size }` — plus an optional `fillColors` array (one colour per mood). Classic shapes ignore `fillColors`.

**Markup preparation** (`prepareSvg`). The art uses ids (`zone-1`, `fills`, …) that would collide when inlined once per grid cell. Structural ids become classes (`z1`, `fills`, `extras`, `details`) and every other id is removed.

**Colouring** is driven by custom properties set on the wrapper, read by `stickers.css`:

```
--st-c1..3   zone colours (filled)
--st-ink     stroke colour: var(--vt-sticker-ink) when filled, the month accent when empty
```

The art's own `stroke`/`fill` attributes are the lowest-priority fallback; the CSS overrides them, which is what makes light/dark theming possible. Seeds, eyes and similar solid details in the art use `fill="#2C2C2C"` and are matched by that exact attribute value.

**Per-sticker options** (`STICKER_OPTIONS` in `stickers.jsx`). Defaults: `glow: false`, `tintExtras: true`.

| Sticker | glow | tintExtras |
|---|---|---|
| christmas-tree | yes | yes |
| ghost, watermelon-slice | yes | no |
| rainbow, snowman | no | no |
| all others | no | yes |

---

## Adding another sticker

1. Draw to the contract in `src/assets/shapes/README.md` (120×120 viewBox; `#fills` → `#zone-1/2/3`, `#extras`, `#details`).
2. Drop `my-sticker.svg` into `src/assets/shapes/`. The key is `my-sticker`. Nothing else is required — it appears in the picker automatically.
3. Optional: add an entry to `STICKER_OPTIONS` for glow or no extras-tint.
4. `npm test` checks the contract (3 zones, no scripts/links/styles, ids stripped).

---

## Verify

- `npm test` and `npm run build` pass.
- Pick a sticker for the current month; log 1, 2 and 3 moods on a day and check the zone colours.
- Check an empty day, light and dark mode, and that the picker scrolls on a small phone.
- Re-open the app: the choice persists (same `month_shapes` path as before).

---

## Gotchas

- **The file name is the saved key.** Renaming or deleting an SVG orphans every saved choice that used it; those months silently fall back to the stacked grid (unknown key → `"stacked"`). Rename = migration.
- **Don't reuse a classic key by accident.** A sticker whose file name equals a classic key replaces the classic one (that is how `pumpkin` works).
- **Ids in the art are stripped.** Don't rely on them in CSS or tests; use the `fills`/`extras`/`details`/`z1..3` classes.
- **Stroke colour comes from CSS, not the art.** A stroke colour set in the SVG will be ignored. New art must keep `fill="#2C2C2C"` on solid ink details (eyes, seeds) so they follow the theme.
- **Sticker styling is the one stylesheet exception** to "inline styles throughout": the colours live inside the SVG markup, which inline styles on a wrapper can't reach.
- **Black strokes fade on dark backgrounds and dark moods** (see Decisions). If it bites, the fix is a per-mood ink chosen by luminance.
- **Bundle:** the art is inlined (+≈19 kB raw, +≈5 kB gzip).
