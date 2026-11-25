import { describe, it, expect, vi } from "vitest";

vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({}) }));
const { rangeBounds, isLogged, buildCsv, countRows, exportFilename, parseLocalDate, formatDate } = await import("./exportCsv.js");

const ymd = d => formatDate(d);
const today = new Date(2026, 10, 5); // 5 Nov 2026

describe("rangeBounds", () => {
  it("presets anchor on today", () => {
    expect(rangeBounds("month", today).map(ymd)).toEqual(["2026-11-01", "2026-11-05"]);
    expect(rangeBounds("3mo", today).map(ymd)).toEqual(["2026-09-01", "2026-11-05"]);
    expect(rangeBounds("year", today).map(ymd)).toEqual(["2026-01-01", "2026-11-05"]);
  });
  it("3mo crosses a year boundary in January", () => {
    expect(rangeBounds("3mo", new Date(2026, 0, 10)).map(ymd)).toEqual(["2025-11-01", "2026-01-10"]);
  });
  it("year on 1 Jan is a single day", () => {
    expect(rangeBounds("year", new Date(2026, 0, 1)).map(ymd)).toEqual(["2026-01-01", "2026-01-01"]);
  });
  it("custom: valid, reversed, empty, invalid", () => {
    expect(rangeBounds("custom", today, { from: "2025-12-30", to: "2026-01-02" }).map(ymd)).toEqual(["2025-12-30", "2026-01-02"]);
    expect(rangeBounds("custom", today, { from: "2026-02-02", to: "2026-02-01" })).toBeNull();
    expect(rangeBounds("custom", today, { from: "", to: "2026-02-01" })).toBeNull();
    expect(rangeBounds("custom", today, { from: "2026-02-30", to: "2026-03-01" })).toBeNull();
  });
  it("parses custom dates as local, never shifting a day", () => {
    const d = parseLocalDate("2026-09-01");
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 8, 1, 0]);
  });
});

describe("isLogged", () => {
  it("counts each field alone, including sleep 0", () => {
    expect(isLogged({ moods: [1] })).toBe(true);
    expect(isLogged({ habits: ["a"] })).toBe(true);
    expect(isLogged({ sleep_hours: 0 })).toBe(true);
    expect(isLogged({ journal_text: "hi" })).toBe(true);
  });
  it("ignores weather-only and empty days", () => {
    expect(isLogged({ moods: [], habits: [], weather_report: { a: 1 } })).toBe(false);
    expect(isLogged({ moods: [], habits: [], sleep_hours: null, journal_text: "" })).toBe(false);
  });
});

const moods = [{ mood_id: 1, name: "Joyful" }, { mood_id: 3, name: "Low", deleted_at: "2026-01-01" }];
const habits = [
  { habit_id: "walk", name: "Walk", sort_order: 1 },
  { habit_id: "old", name: "Old habit", sort_order: 0, deleted_at: "2026-01-01" },
  { habit_id: "gone2", name: "Never used", sort_order: 5, deleted_at: "2026-01-01" },
  { habit_id: "meds", name: "Meds", sort_order: 2 },
];
const entries = [
  { year: 2026, month: 3, day: 7, moods: [3, 1], habits: ["walk", "old"], sleep_hours: 0, journal_text: "ok" },
  { year: 2026, month: 3, day: 8, moods: [99], habits: ["mystery"], sleep_hours: 7.5, journal_text: 'said "hi",\nbye' },
];

describe("buildCsv", () => {
  it("daily summary", () => {
    const lines = buildCsv("daily", { entries, moods, habits }).split("\n");
    expect(lines[0]).toBe("date,moods,habits_done,habits,sleep_hours,journal");
    expect(lines[1]).toBe("2026-03-07,Low; Joyful,2,Walk; Old habit,0,ok");
    expect(buildCsv("daily", { entries, moods, habits })).toContain('"said ""hi"",\nbye"');
    expect(buildCsv("daily", { entries, moods, habits })).toContain("99"); // unknown id falls back
    expect(buildCsv("daily", { entries, moods, habits })).toContain("mystery");
  });
  it("mood log keeps pick order", () => {
    const lines = buildCsv("moods", { entries, moods, habits }).split("\n");
    expect(lines[0]).toBe("date,order,mood,all_moods_that_day");
    expect(lines[1]).toBe("2026-03-07,1,Low,Low; Joyful");
    expect(lines[2]).toBe("2026-03-07,2,Joyful,Low; Joyful");
  });
  it("habits detail: deleted only when used, last; unknown ids included", () => {
    const csv = buildCsv("habits", { entries: [entries[0]], moods, habits });
    expect(csv.split("\n")).toEqual([
      "date,habit,completed",
      "2026-03-07,Walk,yes", "2026-03-07,Meds,no", "2026-03-07,Old habit,yes",
    ]);
    expect(csv).not.toContain("Never used");
    expect(buildCsv("habits", { entries: [entries[1]], moods, habits })).toContain("2026-03-08,mystery,yes");
  });
  it("neutralises formulas", () => {
    const e = [{ year: 2026, month: 1, day: 1, moods: [], habits: [], journal_text: "=HYPERLINK(\"x\")" },
               { year: 2026, month: 1, day: 2, moods: [], habits: [], journal_text: "-1+1" },
               { year: 2026, month: 1, day: 3, moods: [], habits: [], journal_text: "@SUM(A1)" }];
    const csv = buildCsv("daily", { entries: e, moods, habits });
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain("'-1+1");
    expect(csv).toContain("'@SUM(A1)");
  });
  it("countRows ignores newlines inside cells and header", () => {
    expect(countRows("daily", { entries, moods, habits })).toBe(2);
    expect(countRows("moods", { entries, moods, habits })).toBe(3);
  });
  it("header only for no entries", () => {
    expect(buildCsv("daily", { entries: [] })).toBe("date,moods,habits_done,habits,sleep_hours,journal");
  });
});

describe("exportFilename", () => {
  it("names all three types", () => {
    expect(exportFilename("daily", today)).toBe("varatrac-daily-2026-11-05.csv");
    expect(exportFilename("habits", today)).toBe("varatrac-habits-2026-11-05.csv");
    expect(exportFilename("moods", today)).toBe("varatrac-moods-2026-11-05.csv");
  });
});
