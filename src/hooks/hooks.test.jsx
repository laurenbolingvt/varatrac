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
