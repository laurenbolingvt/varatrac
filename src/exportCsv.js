import { csvCell } from "./supabase.js";   // the one formula-safe quoting function

export const EXPORT_TYPES = {
  daily:  { name: "Daily Summary", desc: "One row per day: moods (in the order you picked them), habits done, sleep and your full journal entry." },
  habits: { name: "Habits Detail", desc: "One row per habit per day, marked yes or no. Best for spotting patterns." },
  moods:  { name: "Mood Log",      desc: "One row per mood logged, in the order you picked them, with the other moods from the same day." },
};

const FILE_KEY = { daily: "daily", habits: "habits", moods: "moods" };

// A day counts as logged if it has a mood, habit, sleep value (0 counts) or journal text.
export const isLogged = e =>
  (e.moods?.length > 0) || (e.habits?.length > 0) || e.sleep_hours != null || !!e.journal_text;

const pad = n => String(n).padStart(2, "0");
// Local-part formatting; never toISOString (UTC trap).
export const formatDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const entryDate = e => `${e.year}-${pad(e.month)}-${pad(e.day)}`;

// "YYYY-MM-DD" -> local Date, or null if empty/invalid.
export function parseLocalDate(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str || "");
  if (!m) return null;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  const date = new Date(y, mo - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  return date;
}

// -> [from, to] local Dates, or null if invalid (custom empty/invalid/From > To).
export function rangeBounds(range, today, custom) {
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (range === "month") return [new Date(t.getFullYear(), t.getMonth(), 1), t];
  if (range === "3mo")   return [new Date(t.getFullYear(), t.getMonth() - 2, 1), t];
  if (range === "year")  return [new Date(t.getFullYear(), 0, 1), t];
  if (range === "custom") {
    const from = parseLocalDate(custom?.from), to = parseLocalDate(custom?.to);
    if (!from || !to || from > to) return null;
    return [from, to];
  }
  return null;
}

export function exportFilename(type, today) {
  return `varatrac-${FILE_KEY[type]}-${formatDate(today)}.csv`;
}

// Entries are expected to be filtered to logged days and sorted already.
function buildRows(type, { entries = [], moods = [], habits = [] }) {
  const moodName  = new Map(moods.map(m => [m.mood_id, m.name]));
  const mName = id => moodName.get(id) ?? id;
  const habitName = new Map(habits.map(h => [h.habit_id, h.name]));
  const hName = id => habitName.get(id) ?? id;
  const out = [];

  if (type === "daily") {
    out.push(["date", "moods", "habits_done", "habits", "sleep_hours", "journal"]);
    for (const e of entries) {
      out.push([entryDate(e), (e.moods || []).map(mName).join("; "), (e.habits || []).length,
        (e.habits || []).map(hName).join("; "), e.sleep_hours, e.journal_text]);
    }
  } else if (type === "habits") {
    out.push(["date", "habit", "completed"]);
    // Active habits (sort_order) first, then deleted ones that appear in range.
    const inRange = new Set(entries.flatMap(e => e.habits || []));
    const known = new Set(habits.map(h => h.habit_id));
    const ordered = [...habits]
      .filter(h => !h.deleted_at || inRange.has(h.habit_id))
      .sort((a, b) => (a.deleted_at ? 1 : 0) - (b.deleted_at ? 1 : 0) || (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .map(h => h.habit_id);
    for (const id of inRange) if (!known.has(id)) ordered.push(id);
    for (const e of entries) {
      const done = new Set(e.habits || []);
      for (const id of ordered) out.push([entryDate(e), hName(id), done.has(id) ? "yes" : "no"]);
    }
  } else if (type === "moods") {
    out.push(["date", "order", "mood", "all_moods_that_day"]);
    for (const e of entries) {
      const all = (e.moods || []).map(mName).join("; ");
      (e.moods || []).forEach((id, i) => out.push([entryDate(e), i + 1, mName(id), all]));
    }
  } else {
    throw new Error(`Unknown export type: ${type}`);
  }
  return out;
}

export function buildCsv(type, data) {
  return buildRows(type, data).map(r => r.map(csvCell).join(",")).join("\n");
}

// Number of data rows (header excluded). Counted from rows, not by splitting
// the CSV text, because journal entries contain newlines.
export function countRows(type, data) {
  return buildRows(type, data).length - 1;
}
