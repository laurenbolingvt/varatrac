import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

// ── loadMonth ─────────────────────────────────────────────────────────────────
// Fetches all entry rows for a given year + month (1-indexed).
// Returns four lookup objects keyed by day number.
export async function loadMonth(year, month) {
  const { data, error } = await supabase
    .from("entries")
    .select("day, moods, habits, sleep_hours, journal_text, weather_report")
    .eq("year", year)
    .eq("month", month);

  if (error) { console.error("loadMonth:", error); return {}; }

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