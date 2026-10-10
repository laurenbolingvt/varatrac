import { describe, it, expect } from "vitest";
import { daysInMonth } from "./constants.js";

describe("daysInMonth", () => {
  it("handles leap and non-leap Februaries", () => {
    expect(daysInMonth(2028, 1)).toBe(29);
    expect(daysInMonth(2026, 1)).toBe(28);
    expect(daysInMonth(2100, 1)).toBe(28);
    expect(daysInMonth(2000, 1)).toBe(29);
  });
  it("handles 30/31-day months", () => {
    expect(daysInMonth(2026, 0)).toBe(31);
    expect(daysInMonth(2026, 8)).toBe(30);
  });
});
