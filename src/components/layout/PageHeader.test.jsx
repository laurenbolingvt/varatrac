// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import PageHeader from "./PageHeader.jsx";
import { MONTH_DATA } from "../../constants.js";

afterEach(cleanup);

const nov = { ...MONTH_DATA[10], days: 30 };

describe("PageHeader", () => {
  it("shows the month and year", () => {
    render(<PageHeader month={nov} year={2026} logged={5} />);
    expect(screen.getByRole("heading", { name: "November 2026" })).toBeTruthy();
  });

  it("exposes progress as a progressbar and as text", () => {
    render(<PageHeader month={nov} year={2026} logged={12} />);
    const bar = screen.getByRole("progressbar", { name: "Days logged" });
    expect(bar.getAttribute("aria-valuenow")).toBe("12");
    expect(bar.getAttribute("aria-valuemax")).toBe("30");
    expect(screen.getByText("12 of 30 days")).toBeTruthy();
    expect(bar.firstChild.style.width).toBe("40%");
  });

  it("handles nothing logged and a full month without NaN or overflow", () => {
    const { rerender } = render(<PageHeader month={nov} year={2026} logged={0} />);
    expect(screen.getByRole("progressbar").firstChild.style.width).toBe("0%");
    expect(screen.getByText("0 of 30 days")).toBeTruthy();
    rerender(<PageHeader month={nov} year={2026} logged={30} />);
    expect(screen.getByRole("progressbar").firstChild.style.width).toBe("100%");
  });

  it("does not divide by zero if a month has no days yet", () => {
    render(<PageHeader month={{ ...nov, days: 0 }} year={2026} logged={0} />);
    expect(screen.getByRole("progressbar").firstChild.style.width).toBe("0%");
  });

  it("colours the title with the dark-mode-safe weight token, not raw month.text", () => {
    render(<PageHeader month={nov} year={2026} logged={1} />);
    expect(screen.getByRole("heading").getAttribute("style")).toContain("var(--vt-month-text-weight)");
  });
});
