// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, cleanup, waitFor, fireEvent } from "@testing-library/react";

// Capture the auth callback so tests can emit sign-in / sign-out / refresh events.
const h = vi.hoisted(() => ({ authCb: null, session: null }));
const { loadMonth, upsertDay } = vi.hoisted(() => ({ loadMonth: vi.fn(), upsertDay: vi.fn() }));

vi.mock("./supabase.js", () => {
  // Every table query resolves to "nothing there"; seeding calls are no-ops.
  const chain = () => {
    const c = {};
    for (const m of ["select", "eq", "is", "order", "upsert", "insert", "update", "in"]) c[m] = vi.fn(() => c);
    c.maybeSingle = vi.fn(() => Promise.resolve({ data: { moods_seeded: true }, error: null }));
    c.then = (ok, bad) => Promise.resolve({ data: [], count: 1, error: null }).then(ok, bad);
    return c;
  };
  return {
    supabase: {
      from: vi.fn(() => chain()),
      auth: {
        getSession: vi.fn(() => Promise.resolve({ data: { session: h.session } })),
        onAuthStateChange: vi.fn((cb) => { h.authCb = cb; return { data: { subscription: { unsubscribe() {} } } }; }),
        signOut: vi.fn(),
      },
    },
    loadMonth,
    upsertDay,
  };
});

const { default: App } = await import("./App.jsx");

const sessionFor = (id) => ({ user: { id } });
const emit = (event, session) => act(async () => { h.authCb(event, session); });

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  h.session = sessionFor("userA");
  loadMonth.mockReset().mockResolvedValue({
    moodData: { 1: [1], 2: [1] }, habitData: {}, sleepData: {}, journalData: {}, weatherData: {},
  });
  upsertDay.mockReset().mockResolvedValue({ error: null });
});
afterEach(cleanup);

describe("App auth handling", () => {
  it("signing out doesn't throw and clears the previous user's data before the next user loads", async () => {
    render(<App />);
    await screen.findByText(/2 of \d+ days logged/);

    await emit("SIGNED_OUT", null); // old code threw here (user.id on null) and skipped cleanup
    expect(screen.getByText("My Tracker")).toBeTruthy();

    // Next user signs in on the same tab; their month hasn't loaded yet.
    loadMonth.mockReturnValue(new Promise(() => {}));
    await emit("SIGNED_IN", sessionFor("userB"));
    await screen.findByText(/0 of \d+ days logged/);
  });

  it("token refreshes for the same user don't refetch or reload anything", async () => {
    render(<App />);
    await screen.findByText(/2 of \d+ days logged/);
    const calls = loadMonth.mock.calls.length;

    await emit("TOKEN_REFRESHED", sessionFor("userA"));
    await emit("SIGNED_IN", sessionFor("userA"));
    await emit("INITIAL_SESSION", sessionFor("userA"));

    expect(loadMonth.mock.calls.length).toBe(calls);
    expect(screen.getByText(/2 of \d+ days logged/)).toBeTruthy();
  });

  it("shows an error instead of silently showing an empty month when loading fails", async () => {
    loadMonth.mockResolvedValue({ error: { message: "network" } });
    render(<App />);
    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/couldn't load this month/i));
  });
});

describe("journal -> weather link", () => {
  it("opens the Weather tab on the journal entry's day, not today", async () => {
    const t = new Date();
    const day = t.getDate() === 1 ? 2 : 1;                       // any day that isn't today
    const dateStr = new Date(t.getFullYear(), t.getMonth(), day)
      .toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
    loadMonth.mockResolvedValue({
      moodData: {}, habitData: {}, sleepData: {}, journalData: {},
      weatherData: { [day]: { report: "Fog lifted by noon.", answers: {}, freeText: {} } },
    });

    render(<App />);
    await screen.findByText(/days logged/);
    fireEvent.click(screen.getByRole("button", { name: "journal" }));
    fireEvent.click(await screen.findByText(String(day), { selector: "div,span,button" }));

    fireEvent.click(await screen.findByText(/View in Weather/));

    // Weather tab is showing that day's saved report, titled with that day's date.
    expect(await screen.findByText(dateStr)).toBeTruthy();
    expect(screen.getByText("Fog lifted by noon.")).toBeTruthy();
  });
});
