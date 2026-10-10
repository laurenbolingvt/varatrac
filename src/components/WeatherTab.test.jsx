// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({ serverCount: 0 }));

vi.mock("../supabase.js", () => ({
  supabase: {
    // weather_generation_counts lookup: .select().eq().maybeSingle()
    from: () => {
      const c = { select: () => c, eq: () => c, maybeSingle: () => Promise.resolve({ data: { count: h.serverCount }, error: null }) };
      return c;
    },
    auth: { getSession: () => Promise.resolve({ data: { session: { access_token: "t" } } }) },
  },
}));

const { default: WeatherTab } = await import("./WeatherTab.jsx");

const savedReport = {
  report: "A calm front moved through.",
  answers: { q0: "a", q1: "b", q2: "c", q3: "d", q4: null, q5: null },
  freeText: {},
  generation_count: 1,
};

beforeEach(() => { h.serverCount = 0; });
afterEach(cleanup);

describe("WeatherTab", () => {
  it("Redo persists the clear (so a reload doesn't bring the old report back)", async () => {
    const onSave = vi.fn();
    render(<WeatherTab year={2026} month={10} day={9} dayData={{ weather_report: savedReport }} onSave={onSave} />);
    expect(screen.getByText("A calm front moved through.")).toBeTruthy();

    fireEvent.click(screen.getByText("Redo"));
    fireEvent.click(screen.getByText("Start over"));

    expect(onSave).toHaveBeenCalledWith({ weather_report: null });
    expect(screen.queryByText("A calm front moved through.")).toBeNull();
  });

  it("takes the daily count from the server, not from the saved entry", async () => {
    h.serverCount = 2; // spent today (possibly on a different day's entry)
    const onSave = vi.fn();
    render(<WeatherTab year={2026} month={10} day={9}
      dayData={{ weather_report: { ...savedReport, generation_count: 0 } }} onSave={onSave} />);
    await waitFor(() => expect(screen.getByText(/used both of today's reports/i)).toBeTruthy());
  });

  it("shows no limit notice when the server says nothing was used", async () => {
    h.serverCount = 0;
    render(<WeatherTab year={2026} month={10} day={9} dayData={{ weather_report: null }} onSave={vi.fn()} />);
    await new Promise(r => setTimeout(r, 20));
    expect(screen.queryByText(/limited to 2 per day|used both/i)).toBeNull();
  });
});
