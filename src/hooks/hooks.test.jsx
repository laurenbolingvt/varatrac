// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";

const { loadMonth, upsertDay, db } = vi.hoisted(() => ({
  loadMonth: vi.fn(), upsertDay: vi.fn(),
  db: { count: 0, seedError: null, habits: [], upserts: [] },
}));

vi.mock("../supabase.js", () => ({
  loadMonth, upsertDay,
  supabase: {
    from: () => {
      const c = {
        select: (_cols, opts) => { c.head = !!opts?.head; return c; },
        eq: () => c, is: () => c, order: () => c,
        upsert: (rows, o) => { db.upserts.push({ rows, o }); return Promise.resolve({ error: db.seedError }); },
        then: (ok, bad) => Promise.resolve(c.head ? { count: db.count, error: null } : { data: db.habits, error: null }).then(ok, bad),
      };
      return c;
    },
  },
}));

const { useEntries } = await import("./useEntries.js");
const { useUserHabits } = await import("./useUserHabits.js");

const month = (over = {}) => ({ moodData: {}, habitData: {}, sleepData: {}, journalData: {}, weatherData: {}, ...over });
beforeEach(() => {
  loadMonth.mockReset().mockResolvedValue(month());
  upsertDay.mockReset().mockResolvedValue({ error: null });
  Object.assign(db, { count: 0, seedError: null, habits: [], upserts: [] });
});

describe("useEntries", () => {
  it("sends ONLY the changed column and updates state", async () => {
    const { result } = renderHook(() => useEntries("u1", 2026, 9, vi.fn()));
    await waitFor(() => expect(loadMonth).toHaveBeenCalled());
    await act(() => result.current.toggleHabit(5, "meds"));
    expect(upsertDay).toHaveBeenCalledWith("u1", 2026, 10, 5, { habits: ["meds"] });
    expect(result.current.habitData[5]).toEqual(["meds"]);
  });

  it("rolls back and reports when a toggle fails to save", async () => {
    const onError = vi.fn();
    upsertDay.mockResolvedValue({ error: { message: "rls" } });
    const { result } = renderHook(() => useEntries("u1", 2026, 9, onError));
    await waitFor(() => expect(loadMonth).toHaveBeenCalled());
    await act(() => result.current.toggleMood(3, 1));
    expect(result.current.moodData[3]).toBeUndefined();   // optimistic add undone
    expect(onError).toHaveBeenCalledWith(expect.stringMatching(/couldn't save/i));
  });

  it("caps moods at 3 per day", async () => {
    loadMonth.mockResolvedValue(month({ moodData: { 1: [1, 2, 3] } }));
    const { result } = renderHook(() => useEntries("u1", 2026, 9, vi.fn()));
    await waitFor(() => expect(result.current.moodData[1]).toEqual([1, 2, 3]));
    upsertDay.mockClear();
    await act(() => result.current.toggleMood(1, 4));
    expect(upsertDay).not.toHaveBeenCalled();
  });

  it("keeps journal text on screen when its save fails (no rollback), but tells the user", async () => {
    const onError = vi.fn();
    upsertDay.mockResolvedValue({ error: { message: "net" } });
    const { result } = renderHook(() => useEntries("u1", 2026, 9, onError));
    await waitFor(() => expect(loadMonth).toHaveBeenCalled());
    await act(() => result.current.updateJournal(2, "dear diary"));
    expect(result.current.journalData[2]).toBe("dear diary");
    expect(onError).toHaveBeenCalledWith(expect.stringMatching(/journal/i));
  });

  it.each([[NaN], [25], [-1], [null]])("treats sleep=%s as invalid: clears the cell and stores null", async (bad) => {
    loadMonth.mockResolvedValue(month({ sleepData: { 4: 7 } }));
    const { result } = renderHook(() => useEntries("u1", 2026, 9, vi.fn()));
    await waitFor(() => expect(result.current.sleepData[4]).toBe(7));
    await act(() => result.current.updateSleep(4, bad));
    expect(result.current.sleepData[4]).toBeUndefined();
    expect(upsertDay).toHaveBeenLastCalledWith("u1", 2026, 10, 4, { sleep_hours: null });
  });

  it("keeps a sleep value of exactly 0", async () => {
    const { result } = renderHook(() => useEntries("u1", 2026, 9, vi.fn()));
    await waitFor(() => expect(loadMonth).toHaveBeenCalled());
    await act(() => result.current.updateSleep(4, 0));
    expect(result.current.sleepData[4]).toBe(0);
  });

  it("saves a weather report, and Redo (null) clears it with its own error message", async () => {
    const onError = vi.fn();
    const { result } = renderHook(() => useEntries("u1", 2026, 9, onError));
    await waitFor(() => expect(loadMonth).toHaveBeenCalled());

    await act(() => result.current.saveWeather(9, { report: "calm" }));
    expect(upsertDay).toHaveBeenLastCalledWith("u1", 2026, 10, 9, { weather_report: { report: "calm" } });
    expect(result.current.weatherData[9]).toEqual({ report: "calm" });

    upsertDay.mockResolvedValue({ error: { message: "net" } });
    await act(() => result.current.saveWeather(9, null));
    expect(upsertDay).toHaveBeenLastCalledWith("u1", 2026, 10, 9, { weather_report: null });
    expect(onError).toHaveBeenLastCalledWith(expect.stringMatching(/couldn't clear that report/i));
  });

  it("reports a failed month load", async () => {
    const onError = vi.fn();
    loadMonth.mockResolvedValue({ error: { message: "net" } });
    renderHook(() => useEntries("u1", 2026, 9, onError));
    await waitFor(() => expect(onError).toHaveBeenCalledWith(expect.stringMatching(/couldn't load this month/i)));
  });

  it("ignores a slow response for a month the user already left", async () => {
    let resolveOct;
    loadMonth.mockImplementation((_y, m) => m === 10
      ? new Promise(r => { resolveOct = r; })
      : Promise.resolve(month({ moodData: { 1: [9] } })));
    const { result, rerender } = renderHook(({ m }) => useEntries("u1", 2026, m, vi.fn()), { initialProps: { m: 9 } }); // October
    rerender({ m: 10 });                                                                                              // → November
    await waitFor(() => expect(result.current.moodData[1]).toEqual([9]));
    await act(async () => resolveOct(month({ moodData: { 1: [1], 2: [1] } })));  // late October arrives
    expect(result.current.moodData).toEqual({ 1: [9] });
  });

  it("clears everything when the user signs out", async () => {
    loadMonth.mockResolvedValue(month({ moodData: { 1: [1] }, journalData: { 1: "private" } }));
    const { result, rerender } = renderHook(({ id }) => useEntries(id, 2026, 9, vi.fn()), { initialProps: { id: "u1" } });
    await waitFor(() => expect(result.current.journalData[1]).toBe("private"));
    rerender({ id: null });
    await waitFor(() => expect(result.current.journalData).toEqual({}));
    expect(result.current.moodData).toEqual({});
  });
});

describe("useUserHabits", () => {
  it("seeds with an idempotent upsert on first login and still loads habits", async () => {
    db.count = 0; db.habits = [{ habit_id: "meds", name: "Meds" }];
    const { result } = renderHook(() => useUserHabits("u1"));
    await waitFor(() => expect(result.current.userHabits).toHaveLength(1));
    expect(db.upserts).toHaveLength(1);
    expect(db.upserts[0].o).toEqual({ onConflict: "user_id,habit_id", ignoreDuplicates: true });
    expect(db.upserts[0].rows.every(r => r.user_id === "u1")).toBe(true);
  });

  it("does not seed when habits already exist, and still loads if seeding errors", async () => {
    db.count = 5; db.habits = [{ habit_id: "a" }];
    const { result } = renderHook(() => useUserHabits("u1"));
    await waitFor(() => expect(result.current.userHabits).toHaveLength(1));
    expect(db.upserts).toHaveLength(0);
  });

  it("loads habits even if the seed upsert fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    db.count = 0; db.seedError = { message: "dup" }; db.habits = [{ habit_id: "a" }];
    const { result } = renderHook(() => useUserHabits("u1"));
    await waitFor(() => expect(result.current.userHabits).toHaveLength(1));
  });

  it("clears habits on sign-out", async () => {
    db.count = 1; db.habits = [{ habit_id: "a" }];
    const { result, rerender } = renderHook(({ id }) => useUserHabits(id), { initialProps: { id: "u1" } });
    await waitFor(() => expect(result.current.userHabits).toHaveLength(1));
    rerender({ id: null });
    await waitFor(() => expect(result.current.userHabits).toEqual([]));
  });
});

describe("useEntries — structured journal parts (Guide 12)", () => {
  const setup = async (onError = vi.fn()) => {
    const r = renderHook(() => useEntries("u1", 2026, 10, onError));
    await waitFor(() => expect(loadMonth).toHaveBeenCalled());
    return r;
  };

  it("loads the three new maps from loadMonth", async () => {
    loadMonth.mockResolvedValue(month({ wordData: { 2: "Held" }, sentenceData: { 2: "A line." }, joyData: { 2: ["a", "b", "c"] } }));
    const { result } = renderHook(() => useEntries("u1", 2026, 10, vi.fn()));
    await waitFor(() => expect(result.current.wordData[2]).toBe("Held"));
    expect(result.current.sentenceData[2]).toBe("A line.");
    expect(result.current.joyData[2]).toEqual(["a", "b", "c"]);
  });

  it.each([
    ["word",     "Steady",       { journal_word: "Steady" },         "wordData",     "Steady"],
    ["sentence", "A quiet day.", { journal_sentence: "A quiet day." }, "sentenceData", "A quiet day."],
    ["joys",     ["a", "b"],     { journal_joys: ["a", "b"] },        "joyData",      ["a", "b"]],
  ])("%s: sends ONLY its own column", async (part, value, fields, mapName, stored) => {
    const { result } = await setup();
    await act(() => result.current.updateJournalPart(7, part, value));
    expect(upsertDay).toHaveBeenLastCalledWith("u1", 2026, 11, 7, fields);   // exact object: no journal_text, no other part
    expect(result.current[mapName][7]).toEqual(stored);
  });

  it("free write still sends only journal_text", async () => {
    const { result } = await setup();
    await act(() => result.current.updateJournal(7, "free"));
    expect(upsertDay).toHaveBeenLastCalledWith("u1", 2026, 11, 7, { journal_text: "free" });
  });

  it("normalises before saving (spaces out of the word, newlines out of the sentence, blanks out of joys)", async () => {
    const { result } = await setup();
    await act(() => result.current.updateJournalPart(1, "word", " Stea dy "));
    expect(upsertDay).toHaveBeenLastCalledWith("u1", 2026, 11, 1, { journal_word: "Steady" });
    await act(() => result.current.updateJournalPart(1, "sentence", "one\ntwo"));
    expect(upsertDay).toHaveBeenLastCalledWith("u1", 2026, 11, 1, { journal_sentence: "one two" });
    await act(() => result.current.updateJournalPart(1, "joys", ["a", "", "  ", "b"]));
    expect(upsertDay).toHaveBeenLastCalledWith("u1", 2026, 11, 1, { journal_joys: ["a", "b"] });
  });

  it("an emptied word/sentence is stored as null; an emptied joy list as [] (never null)", async () => {
    loadMonth.mockResolvedValue(month({ wordData: { 3: "x" }, sentenceData: { 3: "y" }, joyData: { 3: ["z"] } }));
    const { result } = renderHook(() => useEntries("u1", 2026, 10, vi.fn()));
    await waitFor(() => expect(result.current.wordData[3]).toBe("x"));
    await act(() => result.current.updateJournalPart(3, "word", "   "));
    expect(upsertDay).toHaveBeenLastCalledWith("u1", 2026, 11, 3, { journal_word: null });
    await act(() => result.current.updateJournalPart(3, "sentence", ""));
    expect(upsertDay).toHaveBeenLastCalledWith("u1", 2026, 11, 3, { journal_sentence: null });
    await act(() => result.current.updateJournalPart(3, "joys", ["", " "]));
    expect(upsertDay).toHaveBeenLastCalledWith("u1", 2026, 11, 3, { journal_joys: [] });
    expect(result.current.wordData[3]).toBeUndefined();
    expect(result.current.sentenceData[3]).toBeUndefined();
    expect(result.current.joyData[3]).toBeUndefined();
  });

  it("keeps the text on screen when a save fails (no rollback), reports the failure, and returns { error }", async () => {
    const onError = vi.fn();
    upsertDay.mockResolvedValue({ error: { message: "net" } });
    const { result } = await setup(onError);
    let res;
    await act(async () => { res = await result.current.updateJournalPart(2, "sentence", "dear diary"); });
    expect(result.current.sentenceData[2]).toBe("dear diary");
    expect(onError).toHaveBeenCalledWith(expect.stringMatching(/journal/i));
    expect(res.error).toBeTruthy();
  });

  it("rejects an unknown part", async () => {
    const { result } = await setup();
    await expect(result.current.updateJournalPart(1, "nope", "x")).rejects.toThrow(/unknown journal part/i);
  });

  it("clears the new maps on sign-out", async () => {
    loadMonth.mockResolvedValue(month({ wordData: { 1: "w" }, sentenceData: { 1: "s" }, joyData: { 1: ["j"] } }));
    const { result, rerender } = renderHook(({ id }) => useEntries(id, 2026, 10, vi.fn()), { initialProps: { id: "u1" } });
    await waitFor(() => expect(result.current.wordData[1]).toBe("w"));
    rerender({ id: null });
    await waitFor(() => expect(result.current.wordData).toEqual({}));
    expect(result.current.sentenceData).toEqual({});
    expect(result.current.joyData).toEqual({});
  });

  it("ignores a late response for a month the user already left", async () => {
    let resolveOct;
    loadMonth.mockImplementation((_y, m) => m === 10
      ? new Promise(r => { resolveOct = r; })
      : Promise.resolve(month({ wordData: { 1: "nov" } })));
    const { result, rerender } = renderHook(({ m }) => useEntries("u1", 2026, m, vi.fn()), { initialProps: { m: 9 } });
    rerender({ m: 10 });
    await waitFor(() => expect(result.current.wordData[1]).toBe("nov"));
    await act(async () => resolveOct(month({ wordData: { 1: "oct", 2: "oct" } })));
    expect(result.current.wordData).toEqual({ 1: "nov" });
  });
});
