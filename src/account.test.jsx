// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({ pages: {}, calls: [], failTable: null, rpc: vi.fn(), signOut: vi.fn() }));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    // Paged query builder: .select().order()...range(from,to) -> next page for that table.
    from: (table) => {
      const chain = {
        select: () => chain, order: () => chain, gte: () => chain, lte: () => chain,
        range: (from, to) => {
          h.calls.push({ table, from, to });
          if (h.failTable === table) return Promise.resolve({ data: null, error: { message: "boom" } });
          const all = h.pages[table] ?? [];
          return Promise.resolve({ data: all.slice(from, to + 1), error: null });
        },
      };
      return chain;
    },
    rpc: h.rpc,
    auth: { signOut: h.signOut },
  }),
}));

const { exportAllData, entriesToCsv, deleteMyAccount } = await import("./supabase.js");
const { default: AccountPanel } = await import("./components/AccountPanel.jsx");

beforeEach(() => {
  h.pages = {}; h.calls = []; h.failTable = null;
  h.rpc.mockReset().mockResolvedValue({ error: null });
  h.signOut.mockReset().mockResolvedValue({});
});
afterEach(cleanup);

describe("exportAllData", () => {
  it("pages past Supabase's 1000-row limit instead of truncating", async () => {
    h.pages.entries = Array.from({ length: 2300 }, (_, i) => ({ year: 2020, month: 1, day: 1, n: i }));
    const { data, error } = await exportAllData();
    expect(error).toBeUndefined();
    expect(data.entries).toHaveLength(2300);
    expect(h.calls.filter(c => c.table === "entries").map(c => c.from)).toEqual([0, 1000, 2000]);
  });

  it("returns an error (not a partial export) if any table fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    h.pages.entries = [{ year: 2026, month: 1, day: 1 }];
    h.failTable = "user_moods";
    const res = await exportAllData();
    expect(res.error).toBeTruthy();
    expect(res.data).toBeUndefined();
  });
});

describe("entriesToCsv", () => {
  const moods = [{ mood_id: 1, name: "Happy" }, { mood_id: 2, name: "Tired" }];
  const habits = [{ habit_id: "meds", name: "Meds" }];

  it("resolves ids to names, pads dates, keeps a 0-hour sleep", () => {
    const csv = entriesToCsv({
      moods, habits,
      entries: [{ year: 2026, month: 3, day: 7, moods: [1, 2], habits: ["meds", "gone"], sleep_hours: 0, journal_text: "ok" }],
    });
    expect(csv.split("\n")[1]).toBe("2026-03-07,Happy; Tired,Meds; gone,0,ok,,,");
  });

  it("appends word, sentence and joys (joys joined with ' | ')", () => {
    const csv = entriesToCsv({
      moods, habits,
      entries: [{ year: 2026, month: 11, day: 9, moods: [], habits: [], journal_word: "Held", journal_sentence: "Full table.", journal_joys: ["Mom's soup", "Dogs"] }],
    });
    const [header, row] = csv.split("\n");
    expect(header).toBe("date,moods,habits,sleep_hours,journal,word,sentence,joys");
    expect(row).toBe("2026-11-09,,,,,Held,Full table.,Mom's soup | Dogs");
  });

  it("neutralises a formula-looking sentence or joy", () => {
    const csv = entriesToCsv({ moods, habits, entries: [{ year: 2026, month: 1, day: 1, moods: [], habits: [], journal_sentence: "=HYPERLINK(\"x\")", journal_joys: ["-1+1"] }] });
    expect(csv).toContain("'=HYPERLINK");
    expect(csv).toContain("'-1+1");
  });

  it("quotes commas, quotes and newlines", () => {
    const csv = entriesToCsv({ moods, habits, entries: [{ year: 2026, month: 1, day: 1, moods: [], habits: [], journal_text: 'said "hi",\nbye' }] });
    expect(csv).toContain('"said ""hi"",\nbye"');
  });

  it("neutralises spreadsheet formulas in user text", () => {
    const csv = entriesToCsv({ moods, habits, entries: [{ year: 2026, month: 1, day: 1, moods: [], habits: [], journal_text: '=HYPERLINK("http://evil")' }] });
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"")"`);
  });
});

describe("deleteMyAccount", () => {
  it("calls the RPC, then drops the local session without a server round-trip", async () => {
    expect((await deleteMyAccount()).error).toBeNull();
    expect(h.rpc).toHaveBeenCalledWith("delete_my_account");
    expect(h.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("does NOT sign the user out if deletion failed", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    h.rpc.mockResolvedValue({ error: { message: "boom" } });
    expect((await deleteMyAccount()).error).toBeTruthy();
    expect(h.signOut).not.toHaveBeenCalled();
  });
});

describe("AccountPanel", () => {
  it("requires typing DELETE exactly before the destructive button works", async () => {
    render(<AccountPanel user={{ email: "a@b.co" }} onClose={() => {}} />);
    expect(screen.queryByText("Delete forever")).toBeNull(); // not even shown until armed
    fireEvent.click(screen.getByText("Delete my account…"));

    const go = screen.getByText("Delete forever");
    expect(go.disabled).toBe(true);
    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value: "delete" } });   // wrong case
    expect(go.disabled).toBe(true);
    fireEvent.click(go);
    expect(h.rpc).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "DELETE" } });
    expect(go.disabled).toBe(false);
    fireEvent.click(go);
    await waitFor(() => expect(h.rpc).toHaveBeenCalledWith("delete_my_account"));
  });

  it("shows an error and keeps the account if deletion fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    h.rpc.mockResolvedValue({ error: { message: "boom" } });
    render(<AccountPanel user={{ email: "a@b.co" }} onClose={() => {}} />);
    fireEvent.click(screen.getByText("Delete my account…"));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "DELETE" } });
    fireEvent.click(screen.getByText("Delete forever"));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/nothing was removed/i));
  });
});
