// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({ ents: vi.fn(), defs: vi.fn() }));
vi.mock("../supabase.js", async () => {
  const csvCell = v => { let s = v == null ? "" : String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return { csvCell, fetchEntriesInRange: h.ents, fetchDefinitions: h.defs };
});
const { default: ExportSheet } = await import("./ExportSheet.jsx");
const { exportFilename } = await import("../exportCsv.js");

const now = new Date();
const thisMonthEntry = { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate(), moods: [1], habits: [], journal_text: "hi" };

beforeEach(() => {
  h.ents.mockReset().mockResolvedValue({ entries: [thisMonthEntry] });
  h.defs.mockReset().mockResolvedValue({ moods: [{ mood_id: 1, name: "Joyful" }], habits: [] });
});
afterEach(cleanup);

describe("ExportSheet", () => {
  it("renders types and ranges with defaults", async () => {
    render(<ExportSheet onClose={() => {}} />);
    for (const t of ["This month", "Last 3 months", "This year", "Custom", "Daily Summary", "Habits Detail", "Mood Log"]) {
      expect(screen.getByText(t)).toBeTruthy();
    }
    expect(screen.getByText("This month").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("Daily Summary").closest("button").getAttribute("aria-pressed")).toBe("true");
    await screen.findByText(/1 row · 1 logged day/);
  });

  it("switching range/type does not refetch", async () => {
    render(<ExportSheet onClose={() => {}} />);
    await screen.findByText(/logged day/);
    fireEvent.click(screen.getByText("Mood Log"));
    fireEvent.click(screen.getByText("This year"));
    expect(h.ents).toHaveBeenCalledTimes(1);
    expect(h.defs).toHaveBeenCalledTimes(1);
  });

  it("disables Download for an empty range", async () => {
    h.ents.mockResolvedValue({ entries: [] });
    render(<ExportSheet onClose={() => {}} />);
    await screen.findByText(/nothing to export/);
    expect(screen.getByText("Download CSV").disabled).toBe(true);
  });

  it("blocks custom From after To", async () => {
    render(<ExportSheet onClose={() => {}} />);
    await screen.findByText(/logged day/);
    fireEvent.click(screen.getByText("Custom"));
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-05-02" } });
    fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-05-01" } });
    expect(screen.getByText(/must be on or before/)).toBeTruthy();
    expect(screen.getByText("Download CSV").disabled).toBe(true);
  });

  it("downloads a text/csv blob with the right filename", async () => {
    const create = vi.fn(() => "blob:x");
    URL.createObjectURL = create; URL.revokeObjectURL = vi.fn();
    let name;
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () { name = this.download; });
    render(<ExportSheet onClose={() => {}} />);
    await screen.findByText(/logged day/);
    fireEvent.click(screen.getByText("Download CSV"));
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][0].type).toBe("text/csv;charset=utf-8");
    expect(name).toBe(exportFilename("daily", new Date()));
    await screen.findByText(/Downloaded 1 row ✓/);
    click.mockRestore();
  });

  it("shows an error on fetch failure and keeps Download disabled", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    h.ents.mockResolvedValue({ error: { message: "boom" } });
    render(<ExportSheet onClose={() => {}} />);
    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/Couldn't prepare/));
    expect(screen.getByText("Download CSV").disabled).toBe(true);
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("closes on Escape and scrim click, not on inside click", async () => {
    const onClose = vi.fn();
    render(<ExportSheet onClose={onClose} />);
    await screen.findByText(/logged day/);
    fireEvent.click(screen.getByRole("dialog"));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("dialog").parentElement);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("lists the One-liners type", async () => {
    render(<ExportSheet onClose={() => {}} />);
    expect(screen.getByText("One-liners")).toBeTruthy();
    await screen.findByText(/logged day/);
  });

  it("honours initialType and initialRange", async () => {
    render(<ExportSheet onClose={() => {}} initialType="oneliners" initialRange="year" />);
    expect(screen.getByText("One-liners").closest("button").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("This year").getAttribute("aria-pressed")).toBe("true");
    await waitFor(() => expect(h.ents).toHaveBeenCalled());
  });

  it("One-liners counts only days with a sentence — switching type needs no refetch", async () => {
    h.ents.mockResolvedValue({ entries: [
      { ...thisMonthEntry, journal_sentence: "A line." },
      { ...thisMonthEntry, day: 1, journal_text: "free only" },
    ] });
    render(<ExportSheet onClose={() => {}} />);
    await screen.findByText(/2 logged days/);
    fireEvent.click(screen.getByText("One-liners"));
    await screen.findByText(/1 row · 1 day with a one-liner ·/);
    expect(h.ents).toHaveBeenCalledTimes(1);
  });

  it("pluralises the whole phrase: '2 days with a one-liner', not '2 day with a one-liners'", async () => {
    h.ents.mockResolvedValue({ entries: [
      { ...thisMonthEntry, journal_sentence: "A." }, { ...thisMonthEntry, day: 1, journal_sentence: "B." },
    ] });
    render(<ExportSheet onClose={() => {}} initialType="oneliners" />);
    await screen.findByText(/2 rows · 2 days with a one-liner ·/);
  });

  it("a range with entries but no sentences blocks One-liners with its own message", async () => {
    render(<ExportSheet onClose={() => {}} initialType="oneliners" />);     // default sample entry has no sentence
    await screen.findByText("No one-liners in this range — nothing to export.");
    expect(screen.getByText("Download CSV").disabled).toBe(true);
  });

  it("downloads with the one-liners file name", async () => {
    h.ents.mockResolvedValue({ entries: [{ ...thisMonthEntry, journal_sentence: "A line." }] });
    const create = vi.fn(() => "blob:x"); URL.createObjectURL = create; URL.revokeObjectURL = vi.fn();
    let downloaded;
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () { downloaded = this.download; });
    render(<ExportSheet onClose={() => {}} initialType="oneliners" />);
    await screen.findByText(/1 row/);
    fireEvent.click(screen.getByText("Download CSV"));
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][0].type).toBe("text/csv;charset=utf-8");
    expect(downloaded).toBe(exportFilename("oneliners", now));
    click.mockRestore();
  });
});
