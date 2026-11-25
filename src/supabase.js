import { createClient } from "@supabase/supabase-js";
import { joinJoys } from "./journalParts.js";

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

// ── loadMonth ─────────────────────────────────────────────────────────────────
// Fetches all entry rows for a given year + month (1-indexed).
// Returns lookup objects keyed by day number, or { error } if the fetch
// failed — callers must be able to tell "empty month" from "couldn't load".
export async function loadMonth(year, month) {
  const { data, error } = await supabase
    .from("entries")
    .select("day, moods, habits, sleep_hours, journal_text, journal_word, journal_sentence, journal_joys, weather_report")
    .eq("year", year)
    .eq("month", month);

  if (error) { console.error("loadMonth:", error); return { error }; }

  const moodData = {}, habitData = {}, sleepData = {}, journalData = {}, wordData = {}, sentenceData = {}, joyData = {}, weatherData = {};
  for (const row of data || []) {
    if (row.moods?.length)       moodData[row.day]    = row.moods;
    if (row.habits?.length)      habitData[row.day]   = row.habits;
    if (row.sleep_hours != null) sleepData[row.day]   = row.sleep_hours;
    if (row.journal_text)        journalData[row.day] = row.journal_text;
    if (row.journal_word)        wordData[row.day]     = row.journal_word;
    if (row.journal_sentence)    sentenceData[row.day] = row.journal_sentence;
    if (row.journal_joys?.length) joyData[row.day]     = row.journal_joys;
    if (row.weather_report)      weatherData[row.day] = row.weather_report;
  }
  return { moodData, habitData, sleepData, journalData, wordData, sentenceData, joyData, weatherData };
}

// ── upsertDay ─────────────────────────────────────────────────────────────────
// Writes one day's row. Pass ONLY the columns that changed — omitted columns
// are left untouched by the upsert, which keeps stale clients from clobbering
// data they never loaded. RLS requires user_id on every row — omitting it causes
// Supabase to silently reject the write (data looks saved in React state but
// vanishes on refresh). See CLAUDE.md "Hard-Won Gotchas" for the incident this
// guarded against.
export async function upsertDay(userId, year, month, day, fields) {
  if (!userId) return { error: "Not signed in" };
  const { error } = await supabase.from("entries").upsert(
    { user_id: userId, year, month, day, updated_at: new Date().toISOString(), ...fields },
    { onConflict: "user_id,year,month,day" }
  );
  if (error) console.error("upsertDay:", error);
  return { error };
}
// ── exportAllData ─────────────────────────────────────────────────────────────
// Everything this user has stored, for the "Export my data" button. RLS already
// limits every query to their own rows. Supabase returns at most 1000 rows per
// request, so entries are paged — years of daily data would otherwise be
// silently truncated.
const PAGE = 1000;

// `refine(query)` lets callers add filters while keeping the 1,000-row paging.
async function fetchAll(table, orderCols, refine = q => q) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    let q = refine(supabase.from(table).select("*"));
    for (const c of orderCols) q = q.order(c, { ascending: true });
    const { data, error } = await q.range(from, from + PAGE - 1);
    if (error) return { error };
    rows.push(...data);
    if (data.length < PAGE) return { rows };
  }
}

export async function exportAllData() {
  const [entries, moods, habits, settings] = await Promise.all([
    fetchAll("entries",      ["year", "month", "day"]),
    fetchAll("user_moods",   ["sort_order"]),
    fetchAll("user_habits",  ["sort_order"]),
    fetchAll("user_settings", ["created_at"]),
  ]);
  const failed = [entries, moods, habits, settings].find(r => r.error);
  if (failed) { console.error("exportAllData:", failed.error); return { error: failed.error }; }

  return {
    data: {
      exported_at: new Date().toISOString(),
      format_version: 1,
      entries: entries.rows,
      moods: moods.rows,
      habits: habits.rows,
      settings: settings.rows,
    },
  };
}

// Entries between two dates, inclusive. `from` / `to` are local Date objects.
// Dates are stored as int year/month/day, so we narrow by year in SQL and trim
// to the exact range in JS. entries.month is 1-based; Date.getMonth() is 0-based.
export async function fetchEntriesInRange(from, to) {
  const res = await fetchAll("entries", ["year", "month", "day"],
    q => q.gte("year", from.getFullYear()).lte("year", to.getFullYear()));
  if (res.error) { console.error("fetchEntriesInRange:", res.error); return { error: res.error }; }
  const key = e => e.year * 10000 + e.month * 100 + e.day;
  const lo = key({ year: from.getFullYear(), month: from.getMonth() + 1, day: from.getDate() });
  const hi = key({ year: to.getFullYear(),   month: to.getMonth() + 1,   day: to.getDate() });
  return { entries: res.rows.filter(e => key(e) >= lo && key(e) <= hi) };
}

// Every mood and habit ever defined, including soft-deleted ones, so history
// keeps its names. (App state deliberately hides deleted ones.)
export async function fetchDefinitions() {
  const [moods, habits] = await Promise.all([
    fetchAll("user_moods",  ["sort_order"]),
    fetchAll("user_habits", ["sort_order"]),
  ]);
  const failed = [moods, habits].find(r => r.error);
  if (failed) { console.error("fetchDefinitions:", failed.error); return { error: failed.error }; }
  return { moods: moods.rows, habits: habits.rows };
}

// Spreadsheet formulas in user text ("=HYPERLINK(…)") would execute when the CSV
// is opened in Excel/Sheets, so cells starting with = + - @ are neutralised.
export function csvCell(value) {
  let s = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// One row per logged day, with mood/habit ids resolved to the names the user
// gave them (including ones they've since deleted).
export function entriesToCsv({ entries = [], moods = [], habits = [] }) {
  const moodName  = new Map(moods.map(m => [m.mood_id, m.name]));
  const habitName = new Map(habits.map(h => [h.habit_id, h.name]));
  const header = ["date", "moods", "habits", "sleep_hours", "journal", "word", "sentence", "joys"];
  const lines = [header.join(",")];
  for (const e of entries) {
    const date = `${e.year}-${String(e.month).padStart(2, "0")}-${String(e.day).padStart(2, "0")}`;
    lines.push([
      date,
      (e.moods  || []).map(id => moodName.get(id)  ?? id).join("; "),
      (e.habits || []).map(id => habitName.get(id) ?? id).join("; "),
      e.sleep_hours,
      e.journal_text,
      e.journal_word,
      e.journal_sentence,
      joinJoys(e.journal_joys),
    ].map(csvCell).join(","));
  }
  return lines.join("\n");
}

// ── deleteMyAccount ───────────────────────────────────────────────────────────
// Calls the delete_my_account() RPC (see supabase-schema.sql), which removes the
// auth user and — via ON DELETE CASCADE — every row they own. The local session
// is then dropped without a server round-trip (the server session is already gone).
export async function deleteMyAccount() {
  const { error } = await supabase.rpc("delete_my_account");
  if (error) { console.error("deleteMyAccount:", error); return { error }; }
  await supabase.auth.signOut({ scope: "local" });
  return { error: null };
}
