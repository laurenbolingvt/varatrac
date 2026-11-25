// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import TabBar from "./TabBar.jsx";

afterEach(cleanup);

const setup = (props = {}) => {
  const onTabChange = vi.fn();
  render(<TabBar tab="mood" onTabChange={onTabChange} accent="#688050" textColor="#283C18" showWeather {...props} />);
  return { onTabChange };
};
const names = () => screen.getAllByRole("button").map(b => b.textContent);

describe("TabBar", () => {
  it("shows all five tabs in order when the weather tab is available", () => {
    setup();
    expect(names()).toEqual(["mood", "habits", "journal", "weather", "stats"]);
  });

  it("hides the weather tab outside the current month", () => {
    setup({ showWeather: false });
    expect(names()).toEqual(["mood", "habits", "journal", "stats"]);
  });

  it("marks only the selected tab with aria-current", () => {
    setup({ tab: "journal" });
    const current = screen.getAllByRole("button").filter(b => b.getAttribute("aria-current") === "page");
    expect(current.map(b => b.textContent)).toEqual(["journal"]);
  });

  it("gives each button exactly its tab name (the icons are decorative)", () => {
    setup();
    for (const t of ["mood", "habits", "journal", "weather", "stats"]) {
      expect(screen.getByRole("button", { name: t })).toBeTruthy();
    }
  });

  it("calls onTabChange with the tab key", () => {
    const { onTabChange } = setup();
    fireEvent.click(screen.getByRole("button", { name: "stats" }));
    expect(onTabChange).toHaveBeenCalledWith("stats");
  });

  it("is a labelled navigation landmark above page content but below overlays", () => {
    setup();
    const nav = screen.getByRole("navigation", { name: "Sections" });
    expect(nav.style.position).toBe("fixed");
    // Overlays (journal entry 100, sheets 9998) must stay above the bar.
    expect(Number(nav.style.zIndex)).toBeLessThan(100);
  });
});

// The fixed bar must sit under every overlay. A MoodDrawer at z-index 40 once would have
// been half-covered by it, so pin the actual numbers rather than trusting a comment.
describe("TabBar stacking", () => {
  it("is below every full-screen overlay's z-index", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const bar = Number(render(<TabBar tab="mood" onTabChange={() => {}} accent="#000" showWeather />)
      .container.querySelector("nav").style.zIndex);
    const root = join(__dirname, "..");
    // Overlay files and the z-index of their backdrop (the lowest one in the file that is a fixed full-screen layer).
    for (const f of ["MoodDrawer.jsx", "HabitDrawer.jsx", "JournalTab.jsx", "ExportSheet.jsx", "AccountPanel.jsx"]) {
      const zs = [...readFileSync(join(root, f), "utf8").matchAll(/zIndex:\s*(\d+)/g)].map(m => Number(m[1]));
      const overlay = Math.max(...zs.filter(z => z > 1), 0);
      expect(overlay, `${f} z-index ${overlay} must be above the tab bar (${bar})`).toBeGreaterThan(bar);
    }
  });
});
