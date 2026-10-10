import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

// ── loadMonth ─────────────────────────────────────────────────────────────────
// Fetches all entry rows for a given year + month (1-indexed).
// Returns five lookup objects keyed by day number, or { error } if the fetch
// failed — callers must be able to tell "empty month" from "couldn't load".
export async function loadMonth(year, month) {
  const { data, error } = await supabase
    .from("entries")
    .select("day, moods, habits, sleep_hours, journal_text, weather_report")
    .eq("year", year)
    .eq("month", month);

  if (error) { console.error("loadMonth:", error); return { error }; }

  const moodData = {}, habitData = {}, sleepData = {}, journalData = {}, weatherData = {};
  for (const row of data || []) {
    if (row.moods?.length)       moodData[row.day]    = row.moods;
    if (row.habits?.length)      habitData[row.day]   = row.habits;
    if (row.sleep_hours != null) sleepData[row.day]   = row.sleep_hours;
    if (row.journal_text)        journalData[row.day] = row.journal_text;
    if (row.weather_report)      weatherData[row.day] = row.weather_report;
  }
  return { moodData, habitData, sleepData, journalData, weatherData };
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

async function fetchAll(table, orderCols) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    let q = supabase.from(table).select("*");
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

// Spreadsheet formulas in user text ("=HYPERLINK(…)") would execute when the CSV
// is opened in Excel/Sheets, so cells starting with = + - @ are neutralised.
function csvCell(value) {
  let s = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// One row per logged day, with mood/habit ids resolved to the names the user
// gave them (including ones they've since deleted).
export function entriesToCsv({ entries = [], moods = [], habits = [] }) {
  const moodName  = new Map(moods.map(m => [m.mood_id, m.name]));
  const habitName = new Map(habits.map(h => [h.habit_id, h.name]));
  const header = ["date", "moods", "habits", "sleep_hours", "journal"];
  const lines = [header.join(",")];
  for (const e of entries) {
    const date = `${e.year}-${String(e.month).padStart(2, "0")}-${String(e.day).padStart(2, "0")}`;
    lines.push([
      date,
      (e.moods  || []).map(id => moodName.get(id)  ?? id).join("; "),
      (e.habits || []).map(id => habitName.get(id) ?? id).join("; "),
      e.sleep_hours,
      e.journal_text,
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
