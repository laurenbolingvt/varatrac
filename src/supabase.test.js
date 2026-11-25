import { describe, it, expect, vi, beforeEach } from "vitest";

// supabase.js calls createClient(...) at module load time, so the mock has
// to exist before that import runs. vi.hoisted lets us build the fake
// query-builder chain first and reference it from the vi.mock factory below.
const { mockFrom, setSelectResult, setUpsertResult } = vi.hoisted(() => {
  let selectResult = { data: [], error: null };
  let upsertResult = { error: null };

  function makeSelectChain() {
    const chain = {
      select: vi.fn(() => chain),
      eq: vi.fn(() => chain),
      then: (onFulfilled, onRejected) => Promise.resolve(selectResult).then(onFulfilled, onRejected),
    };
    return chain;
  }

  const mockFrom = vi.fn(() => ({
    select: vi.fn(() => makeSelectChain()),
    upsert: vi.fn(() => Promise.resolve(upsertResult)),
  }));

  return {
    mockFrom,
    setSelectResult: (r) => { selectResult = r; },
    setUpsertResult: (r) => { upsertResult = r; },
  };
});

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ from: mockFrom }),
}));

const { loadMonth, upsertDay } = await import("./supabase.js");

beforeEach(() => {
  mockFrom.mockClear();
  setSelectResult({ data: [], error: null });
  setUpsertResult({ error: null });
});

describe("upsertDay", () => {
  it("includes user_id on the upserted row", async () => {
    setUpsertResult({ error: null });
    await upsertDay("user-123", 2026, 9, 12, { journal_text: "hello" });

    const upsertCall = mockFrom.mock.results[0].value.upsert;
    expect(upsertCall).toHaveBeenCalledTimes(1);
    const [row, opts] = upsertCall.mock.calls[0];
    expect(row.user_id).toBe("user-123");
    expect(row.year).toBe(2026);
    expect(row.month).toBe(9);
    expect(row.day).toBe(12);
    expect(row.journal_text).toBe("hello");
    expect(opts).toEqual({ onConflict: "user_id,year,month,day" });
  });

  // This is the exact historical bug: upsertDay once omitted user_id, RLS
  // silently rejected the write, and data looked saved in React state but
  // vanished on refresh. Guard against ever regressing to that shape.
  it("never calls Supabase without a user_id when userId is falsy", async () => {
    const result = await upsertDay(undefined, 2026, 9, 12, { journal_text: "hello" });
    expect(mockFrom).not.toHaveBeenCalled();
    expect(result.error).toBeTruthy();
  });

  it("sends only the columns it was given (no clobbering of unloaded columns)", async () => {
    await upsertDay("user-123", 2026, 9, 12, { habits: ["meds"] });
    const [row] = mockFrom.mock.results[0].value.upsert.mock.calls[0];
    expect(Object.keys(row).sort()).toEqual(["day", "habits", "month", "updated_at", "user_id", "year"]);
  });

  it("forwards a Supabase error instead of swallowing it", async () => {
    setUpsertResult({ error: { message: "RLS violation" } });
    const result = await upsertDay("user-123", 2026, 9, 12, {});
    expect(result.error).toEqual({ message: "RLS violation" });
  });
});

describe("loadMonth", () => {
  it("buckets rows by day across all five data types", async () => {
    setSelectResult({
      data: [
        { day: 1, moods: [1, 2], habits: ["meds"], sleep_hours: 7.5, journal_text: "ok day", weather_report: { report: "sunny" } },
        { day: 2, moods: [], habits: [], sleep_hours: null, journal_text: null, weather_report: null },
      ],
      error: null,
    });

    const result = await loadMonth(2026, 9);

    expect(result.moodData).toEqual({ 1: [1, 2] });
    expect(result.habitData).toEqual({ 1: ["meds"] });
    expect(result.sleepData).toEqual({ 1: 7.5 });
    expect(result.journalData).toEqual({ 1: "ok day" });
    expect(result.weatherData).toEqual({ 1: { report: "sunny" } });
  });

  it("fills the word / sentence / joys maps and leaves empty values out", async () => {
    setSelectResult({
      data: [
        { day: 3, moods: [], habits: [], sleep_hours: null, journal_text: null, journal_word: "Steady", journal_sentence: "A line.", journal_joys: ["a", "b", "c"], weather_report: null },
        { day: 4, moods: [], habits: [], sleep_hours: null, journal_text: null, journal_word: null, journal_sentence: null, journal_joys: [], weather_report: null },
        { day: 5, moods: [], habits: [], sleep_hours: null, journal_text: "old entry", weather_report: null },   // pre-Guide-12 shape: columns absent
      ],
      error: null,
    });
    const r = await loadMonth(2026, 10);
    expect(r.wordData).toEqual({ 3: "Steady" });
    expect(r.sentenceData).toEqual({ 3: "A line." });
    expect(r.joyData).toEqual({ 3: ["a", "b", "c"] });
    expect(r.journalData).toEqual({ 5: "old entry" });
  });

  it("asks for the three structured-journal columns", async () => {
    await loadMonth(2026, 10);
    const cols = mockFrom.mock.results[0].value.select.mock.calls[0][0];
    for (const c of ["journal_text", "journal_word", "journal_sentence", "journal_joys"]) expect(cols).toContain(c);
  });

  it("keeps a sleep_hours of exactly 0 instead of treating it as empty", async () => {
    // A naive `if (row.sleep_hours)` check would drop a logged 0-hours night
    // since 0 is falsy. loadMonth uses `!= null` specifically to avoid that.
    setSelectResult({
      data: [{ day: 5, moods: [], habits: [], sleep_hours: 0, journal_text: null, weather_report: null }],
      error: null,
    });

    const result = await loadMonth(2026, 9);
    expect(result.sleepData).toEqual({ 5: 0 });
  });

  it("returns { error } (not an empty month) when Supabase errors", async () => {
    setSelectResult({ data: null, error: { message: "network error" } });
    const result = await loadMonth(2026, 9);
    expect(result.error).toEqual({ message: "network error" });
    expect(result.moodData).toBeUndefined();
  });
});
