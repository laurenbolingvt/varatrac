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