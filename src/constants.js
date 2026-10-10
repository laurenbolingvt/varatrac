// ── MONTH_DATA ────────────────────────────────────────────────────────────────
// Per-month accent/bg/text are intentional seasonal theming — kept as-is.
// These are NOT replaced with tokens because each month should feel distinct.
export const MONTH_DATA = [
  { name: "January",   short: "Jan", days: 31, shape: "snowflake",   bg: "#EEF3F8", accent: "#5E8EB5", text: "#2C4A6E" },
  { name: "February",  short: "Feb", days: 28, shape: "heart",       bg: "#FBF0F5", accent: "#B56E8E", text: "#6E2C4A" },
  { name: "March",     short: "Mar", days: 31, shape: "clover",      bg: "#EEF8F1", accent: "#4EA870", text: "#1C6040" },
  { name: "April",     short: "Apr", days: 30, shape: "raindrop",    bg: "#EEF1F8", accent: "#5E7EB5", text: "#2C3A6E" },
  { name: "May",       short: "May", days: 31, shape: "tulip",       bg: "#FBF0F5", accent: "#C46898", text: "#5E1C3A" },
  { name: "June",      short: "Jun", days: 30, shape: "icecream",    bg: "#FFF8F2", accent: "#D87848", text: "#7A3C18" },
  { name: "July",      short: "Jul", days: 31, shape: "star",        bg: "#FBF0F0", accent: "#C05050", text: "#6E2020" },
  { name: "August",    short: "Aug", days: 31, shape: "sun",         bg: "#FDFAF0", accent: "#C09828", text: "#6A4E10" },
  { name: "September", short: "Sep", days: 30, shape: "mapleleaf",   bg: "#EEF8FB", accent: "#4EA8BA", text: "#1C6070" },
  { name: "October",   short: "Oct", days: 31, shape: "pumpkin",     bg: "#FBF3EE", accent: "#C07838", text: "#6E3010" },
  { name: "November",  short: "Nov", days: 30, shape: "tree",        bg: "#F0F5EE", accent: "#688050", text: "#283C18" },
  { name: "December",  short: "Dec", days: 31, shape: "gingerbread", bg: "#FBF0F0", accent: "#C84040", text: "#701818" },
];

// ── DEFAULT_MOODS ─────────────────────────────────────────────────────────────
// Used ONLY for first-time seeding. After seeding, moods come from Supabase.
// Colors are resolved hex values — never CSS custom properties.
export const DEFAULT_MOODS = [
  { mood_id: 1, name: "Happy",   color: "#C8A96E", sort_order: 0 },
  { mood_id: 2, name: "Sad",     color: "#4A6080", sort_order: 1 },
  { mood_id: 3, name: "Tired",   color: "#7AAA8A", sort_order: 2 },
  { mood_id: 4, name: "Meh",     color: "#8BADC0", sort_order: 3 },
  { mood_id: 5, name: "Anxious", color: "#607088", sort_order: 4 },
  { mood_id: 6, name: "Annoyed", color: "#2E3A5C", sort_order: 5 },
  { mood_id: 7, name: "Loved",   color: "#B07A8A", sort_order: 6 },
];

// ─── Default Habits ────────────────────────────────────────────────────────
// These are the seed values written to user_habits on first login.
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

// Real day count for a month (monthIdx is 0-based). MONTH_DATA.days is Feb = 28;
// use this so leap years (Feb 29) can be logged.
export function daysInMonth(year, monthIdx) {
  return new Date(year, monthIdx + 1, 0).getDate();
}
