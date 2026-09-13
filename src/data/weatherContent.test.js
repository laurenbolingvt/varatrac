import { describe, it, expect } from "vitest";
import { canGenerateReport } from "./weatherContent.js";

describe("canGenerateReport", () => {
  it("blocks generation until the required number of questions are answered", () => {
    const result = canGenerateReport({ answeredCount: 3, loading: false, generationCount: 0, required: 4 });
    expect(result.canGenerate).toBe(false);
    expect(result.atLimit).toBe(false);
  });

  it("allows generation once enough questions are answered", () => {
    const result = canGenerateReport({ answeredCount: 4, loading: false, generationCount: 0, required: 4 });
    expect(result.canGenerate).toBe(true);
  });

  it("blocks generation while a request is already in flight", () => {
    const result = canGenerateReport({ answeredCount: 6, loading: true, generationCount: 0, required: 4 });
    expect(result.canGenerate).toBe(false);
  });

  // This is the client-side mirror of the server-side cap in
  // increment_weather_generation() (docs/sql/2026-09-weather-rate-limit.sql).
  // The server is the authoritative enforcement; this just keeps the UI honest.
  it("reports atLimit once generationCount reaches max, and blocks further generation", () => {
    const result = canGenerateReport({ answeredCount: 6, loading: false, generationCount: 2, required: 4, max: 2 });
    expect(result.atLimit).toBe(true);
    expect(result.canGenerate).toBe(false);
  });

  it("still allows one more generation exactly at max - 1", () => {
    const result = canGenerateReport({ answeredCount: 6, loading: false, generationCount: 1, required: 4, max: 2 });
    expect(result.atLimit).toBe(false);
    expect(result.canGenerate).toBe(true);
  });
});
