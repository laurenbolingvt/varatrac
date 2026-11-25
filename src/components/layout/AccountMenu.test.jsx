// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import AccountMenu from "./AccountMenu.jsx";

afterEach(cleanup);

const setup = (props = {}) => {
  const onAccount = vi.fn(), onSignOut = vi.fn();
  render(<AccountMenu email="lauren@example.com" onAccount={onAccount} onSignOut={onSignOut} {...props} />);
  return { onAccount, onSignOut, button: screen.getByRole("button", { name: "Account menu" }) };
};

describe("AccountMenu", () => {
  it("shows the first letter of the email, upper-cased, and a fallback when there is none", () => {
    setup();
    expect(screen.getByRole("button", { name: "Account menu" }).textContent).toBe("L");
    cleanup();
    render(<AccountMenu onAccount={() => {}} onSignOut={() => {}} />);
    expect(screen.getByRole("button", { name: "Account menu" }).textContent).toBe("•");
  });

  it("is closed by default and opens on click", () => {
    const { button } = setup();
    expect(screen.queryByRole("menu")).toBeNull();
    expect(button.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(button);
    expect(screen.getByRole("menu")).toBeTruthy();
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("menuitem", { name: "Account" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "Sign out" })).toBeTruthy();
  });

  it("Account fires its handler and closes the menu", () => {
    const { button, onAccount, onSignOut } = setup();
    fireEvent.click(button);
    fireEvent.click(screen.getByRole("menuitem", { name: "Account" }));
    expect(onAccount).toHaveBeenCalledTimes(1);
    expect(onSignOut).not.toHaveBeenCalled();
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("Sign out fires its handler and closes the menu", () => {
    const { button, onAccount, onSignOut } = setup();
    fireEvent.click(button);
    fireEvent.click(screen.getByRole("menuitem", { name: "Sign out" }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
    expect(onAccount).not.toHaveBeenCalled();
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("closes on Escape and on a press outside, but not on a press inside", () => {
    const { button } = setup();
    fireEvent.click(button);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();

    fireEvent.click(button);
    fireEvent.pointerDown(screen.getByRole("menu"));
    expect(screen.getByRole("menu")).toBeTruthy();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("menu")).toBeNull();
  });
});
