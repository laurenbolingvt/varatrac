// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";

const auth = vi.hoisted(() => ({ updateUser: vi.fn() }));
vi.mock("../supabase.js", () => ({ supabase: { auth } }));

import ResetPasswordScreen from "./ResetPasswordScreen.jsx";

afterEach(cleanup);
beforeEach(() => { auth.updateUser.mockReset().mockResolvedValue({ error: null }); });

function fill(pw, confirm) {
  fireEvent.change(screen.getByPlaceholderText("new password"), { target: { value: pw } });
  fireEvent.change(screen.getByPlaceholderText("confirm new password"), { target: { value: confirm } });
}

describe("ResetPasswordScreen", () => {
  it("is a real form whose fields iOS / password managers treat as a new password", () => {
    render(<ResetPasswordScreen onDone={() => {}} />);
    for (const ph of ["new password", "confirm new password"]) {
      const input = screen.getByPlaceholderText(ph);
      expect(input.closest("form")).not.toBeNull();
      expect(input.getAttribute("autocomplete")).toBe("new-password");
    }
  });

  it("submitting the form (Enter) saves the password and finishes", async () => {
    const onDone = vi.fn();
    render(<ResetPasswordScreen onDone={onDone} />);
    fill("longenough1", "longenough1");
    fireEvent.submit(screen.getByPlaceholderText("new password").closest("form"));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(auth.updateUser).toHaveBeenCalledWith({ password: "longenough1" });
  });

  it("rejects mismatched passwords without calling Supabase", async () => {
    const onDone = vi.fn();
    render(<ResetPasswordScreen onDone={onDone} />);
    fill("longenough1", "different22");
    fireEvent.click(screen.getByText("Save new password"));
    expect(await screen.findByText("Passwords don't match.")).toBeTruthy();
    expect(auth.updateUser).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });
});
