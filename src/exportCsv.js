import { csvCell } from "./supabase.js";   // the one formula-safe quoting function
import { joinJoys } from "./journalParts.js";

// A day counts as logged if it has a mood, habit, sleep value (0 counts), or any journal
// content: free write, a word, a sentence, or any joy (Guide 12 — one joy still counts).
export const isLogged = e =>
  (e.moods?.length > 0) || (e.habits?.length > 0) || e.sleep_hours != null || !!e.journal_text
  || !!e.journal_word || !!e.journal_sentence || (e.journal_joys?.length > 0);

const hasSentence = e => !!e.journal_sentence;

export const EXPORT_TYPES = {
  daily:  { name: "Daily Summary", desc: "One row per day: moods (in the order you picked them), habits done, sleep, your full journal entry, and your word, sentence and joys.",
            include: isLogged, emptyMsg: "No logged days in this range — nothing to export.", dayNoun: "logged day", dayNounPlural: "logged days" },
  habits: { name: "Habits Detail", desc: "One row per habit per day, marked yes or no. Best for spotting patterns.",
            include: isLogged, emptyMsg: "No logged days in this range — nothing to export.", dayNoun: "logged day", dayNounPlural: "logged days" },
  moods:  { name: "Mood Log",      desc: "One row per mood logged, in the order you picked them, with the other moods from the same day.",
            include: isLogged, emptyMsg: "No logged days in this range — nothing to export.", dayNoun: "logged day", dayNounPlural: "logged days" },
  oneliners: { name: "One-liners", desc: "One row per day with a sentence: date, word, sentence and moods. Your free-write text is not included.",
            include: hasSentence, emptyMsg: "No one-liners in this range — nothing to export.", dayNoun: "day with a one-liner", dayNounPlural: "days with a one-liner" },
};

const FILE_KEY = { daily: "daily", habits: "habits", moods: "moods", oneliners: "oneliners" };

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
    out.push(["date", "moods", "habits_done", "habits", "sleep_hours", "journal", "word", "sentence", "joys"]);
    for (const e of entries) {
      out.push([entryDate(e), (e.moods || []).map(mName).join("; "), (e.habits || []).length,
        (e.habits || []).map(hName).join("; "), e.sleep_hours, e.journal_text,
        e.journal_word, e.journal_sentence, joinJoys(e.journal_joys)]);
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
  } else if (type === "oneliners") {
    out.push(["date", "word", "sentence", "moods"]);
    for (const e of entries) {
      out.push([entryDate(e), e.journal_word, e.journal_sentence, (e.moods || []).map(mName).join("; ")]);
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
