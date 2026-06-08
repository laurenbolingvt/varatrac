# Guide 07 — Seasonal Weather and Theme Refinement

**Phase:** 2C / 2D continuation
**Time estimate:** 2–3 hours
**Dependencies:** Guide 05 complete
**Modified files:** `src/data/weatherContent.js`, `src/components/WeatherTab.jsx`, `src/components/JournalTab.jsx`, `src/App.jsx`

---

## What This Guide Builds

This guide covers the completion and polish work for Varatrac's Internal Weather experience:

- Seasonal Internal Weather content with four distinct question sets for spring, summer, autumn, and winter
- Rotating prompt phrasing and deterministic answer selection per date
- Expanded seasonal answer pools for richer, more varied options
- Theme-consistent weather styling using `var(--vt-bg)` / `var(--vt-surface)` instead of hardcoded dark-weather colors
- Weather tab visibility logic so the tab only appears for the current month/year
- Safe, read-only Journal entry preview of generated weather reports at the top of the day entry view

These changes keep the Internal Weather feature aligned with the rest of the app: dynamic, theme-aware, and less likely to expose stale or invalid UI state.

---

## Files Changed

- `src/data/weatherContent.js`
  - Reworked weather content from a single pool into `SEASONAL_SLOTS` keyed by season
  - Added 5 rotating prompt strings per slot
  - Expanded each slot's answer pool to 18–20 options
  - Updated `buildDaySlots()` so:
    - it seeds prompt selection separately from answer selection
    - the same date consistently yields the same question and answer set
    - prompt and answer rotation do not always move together
  - Preserved the date-seeding helpers `dateSeed()`, `seededOne()`, and `seededPick()`.

- `src/components/WeatherTab.jsx`
  - Removed the hardcoded dark weather-only background and surface colors
  - Switched surface background to `var(--vt-surface)` and page background to `var(--vt-bg)` for light/dark mode consistency
  - Deleted the top header block so questions begin immediately
  - Removed the emoji/icon from each question card label row
  - Repositioned progress pips to the bottom of the question list
  - Added bottom status text that reads:
    - `{n}/6 observed — {6-n} more to unlock your forecast` before 4 answers
  - Ensured the Generate button only appears at 4+ answered questions, hiding it until then
  - Replaced hardcoded colors in question text, chips, and helper text with CSS variables like `var(--vt-text-secondary)`, `var(--vt-text)`, and `var(--vt-border)`.

- `src/App.jsx`
  - Added `isCurrentMonth` detection using `new Date()` and current `year` / `monthIdx`
  - Hid the Weather tab button when the user is not viewing the current month/year
  - Prevented stale rendering by gating the `WeatherTab` panel behind the same current-month check
  - Added an effect that resets the active tab to `mood` when the user navigates away from the current month while on the Weather tab

- `src/components/JournalTab.jsx`
  - Added a read-only pinned weather preview block at the top of the day entry view when a generated `weather_report` exists
  - Kept the main journal textarea fully editable regardless of report presence
  - Used `var(--vt-surface)` for the preview block background and subtle borders for visual distinction
  - Added a safe guard around `weather_report` data so both object-backed and string-backed values render correctly

---

## Seasonal Content Structure in `weatherContent.js`

The seasonal content is stored in `SEASONAL_SLOTS`, an object with four keys:

- `spring`
- `summer`
- `autumn`
- `winter`

Each season contains six core slots (morning, pressure, visibility, storm, sunny, evening). Each slot now includes:

- `key` — the canonical slot identifier used in saved reports
- `icon` — the UI label icon (still available but not rendered in the new question card labels)
- `label` — the uppercase slot label shown in the UI
- `questions` — an array of 5 rotating prompt strings
- `options` — an array of 18–20 answer choices

This structure keeps seasonal questions and options distinct, so the experience changes with the month.

---

## `getSeason()` logic

`getSeason(month)` converts the 1-indexed month into a season:

- `3 <= month <= 5` → `spring`
- `6 <= month <= 8` → `summer`
- `9 <= month <= 11` → `autumn`
- otherwise → `winter`

`buildDaySlots(year, month, day, season)` uses that season key to select the appropriate seasonal slot list.

---

## Decisions and Gotchas Worth Preserving

- **Theme variables first**: Weather UI should use the same app tokens as other tabs. `var(--vt-bg)` and `var(--vt-surface)` were needed to preserve light/dark responsiveness.
- **Weather tab present-tense philosophy**: The Weather tab is only available for the current month/year. Past and future months should not show the tab or stale report content.
- **Journal weather preview is additive-only**: The generated weather report preview is read-only and should not replace or block journal editing.
- **Keep `weather_report` safe**: The `JournalTab` preview checks both object-backed and primitive `weather_report` shapes to avoid render crashes.
- **Prompt vs answer seeding**: Use separate seed offsets for prompts and answer choices so the same date does not always pair the same prompt phrasing with the same option subset.

---

## Why These Changes Matter

- Seasonal content makes Internal Weather feel more alive and context-aware.
- Expanded prompt and answer pools reduce repetition and increase emotional nuance.
- Theme consistency prevents the Weather tab from feeling visually disconnected from the rest of Varatrac.
- Weather tab visibility avoids confusion when users navigate outside the current month.
- Journal preview gives a useful glance at generated weather without interfering with writing.

This guide should serve as both a record of what was built and a handoff for future refinements to the Internal Weather feature.
