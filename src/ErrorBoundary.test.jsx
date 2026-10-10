// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import ErrorBoundary from "./ErrorBoundary.jsx";

afterEach(cleanup);

function Boom() { throw new Error("render failed"); }

describe("ErrorBoundary", () => {
  it("renders children normally", () => {
    render(<ErrorBoundary><p>all good</p></ErrorBoundary>);
    expect(screen.getByText("all good")).toBeTruthy();
  });

  it("shows a recovery screen instead of a blank page when a child throws", () => {
    vi.spyOn(console, "error").mockImplementation(() => {}); // React logs the caught error
    render(<ErrorBoundary><Boom /></ErrorBoundary>);
    expect(screen.getByRole("alert").textContent).toMatch(/something went wrong/i);
    expect(screen.getByRole("button", { name: "Reload" })).toBeTruthy();
  });
});
