// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, within, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({ ents: vi.fn(), defs: vi.fn() }));
vi.mock("../supabase.js", async () => {
  const csvCell = v => { let s = v == null ? "" : String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return { csvCell, fetchEntriesInRange: h.ents, fetchDefinitions: h.defs };
});
const { default: JournalTab } = await import("./JournalTab.jsx");
const { MONTH_DATA } = await import("../constants.js");

const now = new Date();
const monthIdx = now.getMonth(), year = now.getFullYear();
const month = MONTH_DATA[monthIdx];
const userMoods = [{ mood_id: 1, name: "Happy", color: "#C8A96E" }, { mood_id: 2, name: "Sad", color: "#4A6080" }];

const props = (over = {}) => ({
  month, monthIdx, year, journalData: {}, wordData: {}, sentenceData: {}, joyData: {}, moodData: {}, userMoods,
  onOpenEntry: vi.fn(), ...over,
});
const cellOf = day => screen.getAllByText(String(day)).find(el => el.parentElement.classList.contains("jday")).parentElement;

beforeEach(() => {
  h.ents.mockReset().mockResolvedValue({ entries: [] });
  h.defs.mockReset().mockResolvedValue({ moods: [], habits: [] });
});
afterEach(cleanup);

describe("JournalTab — calendar cells", () => {
  it("shows the day's word", () => {
    render(<JournalTab {...props({ wordData: { 5: "Bright" } })} />);
    expect(within(cellOf(5)).getByText("Bright")).toBeTruthy();
  });

  it("without a word, previews the sentence; without a sentence, the free write", () => {
    render(<JournalTab {...props({ sentenceData: { 5: "A long walk in the cold sun." }, journalData: { 5: "ignored", 6: "Only free text here." } })} />);
    expect(within(cellOf(5)).getByText(/A long walk/)).toBeTruthy();
    expect(within(cellOf(5)).queryByText(/ignored/)).toBeNull();
    expect(within(cellOf(6)).getByText(/Only free text here/)).toBeTruthy();
  });

  it("four dots follow the parts: word, sentence, 3+ joys, free write", () => {
    render(<JournalTab {...props({ wordData: { 5: "W" }, sentenceData: { 5: "S." }, joyData: { 5: ["a", "b"] }, journalData: { 5: "t" } })} />);
    const on = [...within(cellOf(5)).getByTestId("journal-dots").children].map(i => i.dataset.on);
    expect(on).toEqual(["1", "1", "0", "1"]);                          // two joys: dot stays off
  });

  it("three joys light the joy dot", () => {
    render(<JournalTab {...props({ joyData: { 5: ["a", "b", "c"] } })} />);
    const on = [...within(cellOf(5)).getByTestId("journal-dots").children].map(i => i.dataset.on);
    expect(on).toEqual(["0", "0", "1", "0"]);
  });

  it("a day with nothing has no dots; an old free-write-only day still counts as an entry", () => {
    render(<JournalTab {...props({ journalData: { 3: "old entry" } })} />);
    expect(within(cellOf(4)).queryByTestId("journal-dots")).toBeNull();
    expect(within(cellOf(3)).getByTestId("journal-dots")).toBeTruthy();
    expect(screen.getByText("1 entry this month")).toBeTruthy();
  });

  it("counts any content — even a single joy — as an entry", () => {
    render(<JournalTab {...props({ joyData: { 2: ["tea"] }, wordData: { 3: "W" }, sentenceData: { 4: "S." }, journalData: { 5: "t" } })} />);
    expect(screen.getByText("4 entries this month")).toBeTruthy();
  });

  it("tapping a day opens it", () => {
    const p = props();
    render(<JournalTab {...p} />);
    fireEvent.click(cellOf(9));
    expect(p.onOpenEntry).toHaveBeenCalledWith(9);
  });
});

describe("JournalTab — One-liners view", () => {
  const withLines = () => props({
    sentenceData: { 5: "Long walk in the cold sun.", 12: "Too much coffee.", 9: "Full table." },
    wordData: { 5: "Bright", 9: "Held" },
    moodData: { 5: [1], 9: [2, 1] },
    joyData: { 20: ["a"] }, journalData: { 21: "free only" },      // no sentence → must not appear
  });
  const open = () => fireEvent.click(screen.getByText("One-liners"));

  it("defaults to the calendar and switches with aria-pressed", () => {
    render(<JournalTab {...withLines()} />);
    expect(screen.getByText("Calendar").getAttribute("aria-pressed")).toBe("true");
    open();
    expect(screen.getByText("One-liners").getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByText("Sun")).toBeNull();                      // calendar headers are gone
  });

  it("lists only days with a sentence, newest first, with the word", () => {
    render(<JournalTab {...withLines()} />);
    open();
    const sentences = screen.getAllByText(/Too much coffee|Full table|Long walk/).map(el => el.textContent);
    expect(sentences).toEqual(["Too much coffee.", "Full table.", "Long walk in the cold sun."]);
    expect(screen.getByText("Held")).toBeTruthy();
    expect(screen.queryByText("free only")).toBeNull();
    expect(screen.getByText(`3 one-liners in ${month.name}`)).toBeTruthy();
  });

  it("tapping a row opens that day", () => {
    const p = withLines();
    render(<JournalTab {...p} />);
    open();
    fireEvent.click(screen.getByText("Full table."));
    expect(p.onOpenEntry).toHaveBeenCalledWith(9);
  });

  it("shows a friendly empty state", () => {
    render(<JournalTab {...props()} />);
    open();
    expect(screen.getByText(/No one-liners yet this month/)).toBeTruthy();
  });

  it("Export › opens the export sheet on One-liners, This year", async () => {
    h.ents.mockResolvedValue({ entries: [{ year, month: monthIdx + 1, day: 1, moods: [], habits: [], journal_sentence: "Hello." }] });
    render(<JournalTab {...withLines()} />);
    open();
    fireEvent.click(screen.getByText("Export ›"));
    const sheet = screen.getByRole("dialog", { name: "Export data" });
    expect(within(sheet).getByText("One-liners").closest("button").getAttribute("aria-pressed")).toBe("true");
    expect(within(sheet).getByText("This year").getAttribute("aria-pressed")).toBe("true");
    await waitFor(() => expect(within(sheet).getByText(/1 row · 1 day with a one-liner/)).toBeTruthy());
    fireEvent.click(within(sheet).getByLabelText("Close"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
