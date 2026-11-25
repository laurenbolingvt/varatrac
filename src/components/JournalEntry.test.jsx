// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { JournalEntry } from "./JournalTab.jsx";

// JournalTab imports ExportSheet → supabase.js, which builds a Supabase client at load time and
// throws without VITE_SUPABASE_URL (as on CI, which has no .env.local). Nothing here needs the real one.
vi.mock("../supabase.js", () => ({ csvCell: v => String(v ?? ""), fetchEntriesInRange: vi.fn(), fetchDefinitions: vi.fn() }));
import { MONTH_DATA } from "../constants.js";

afterEach(cleanup);

const now = new Date();
const base = (over = {}) => ({
  day: 1, monthIdx: now.getMonth(), year: now.getFullYear(), month: MONTH_DATA[now.getMonth()],
  text: "", onSave: vi.fn(), onBack: vi.fn(), moodData: {}, habitData: {}, userMoods: [], userHabits: [],
  dayData: { weather_report: { report: "A calm front moved through." } },
  onOpenWeather: vi.fn(),
  ...over,
});

describe("JournalEntry weather link", () => {
  it("shows 'View in Weather' for a current-month entry with a report, and calls onOpenWeather", () => {
    const p = base();
    render(<JournalEntry {...p} />);
    fireEvent.click(screen.getByText(/View in Weather/));
    expect(p.onOpenWeather).toHaveBeenCalledTimes(1);
  });

  it("hides the link for other months (no Weather tab there)", () => {
    render(<JournalEntry {...base({ year: now.getFullYear() - 1 })} />);
    expect(screen.queryByText(/View in Weather/)).toBeNull();
    expect(screen.getByText("A calm front moved through.")).toBeTruthy(); // report still shown
  });

  it("hides the whole strip when there's no report", () => {
    render(<JournalEntry {...base({ dayData: { weather_report: null } })} />);
    expect(screen.queryByText(/Internal Weather/)).toBeNull();
    expect(screen.queryByText(/View in Weather/)).toBeNull();
  });
});
