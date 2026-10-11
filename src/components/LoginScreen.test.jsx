// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";

const auth = vi.hoisted(() => ({
  signInWithPassword: vi.fn(), signUp: vi.fn(), signInWithOtp: vi.fn(), resetPasswordForEmail: vi.fn(),
}));
vi.mock("../supabase.js", () => ({ supabase: { auth } }));

afterEach(cleanup);
beforeEach(() => {
  Object.values(auth).forEach(f => f.mockReset().mockResolvedValue({ data: { session: null }, error: null }));
  vi.resetModules();
});

async function mountWithSiteKey(key) {
  vi.stubEnv("VITE_TURNSTILE_SITE_KEY", key);
  const { default: LoginScreen } = await import("./LoginScreen.jsx");
  return render(<LoginScreen />);
}

describe("LoginScreen human check", () => {
  it("works with no site key: no captcha token is sent", async () => {
    await mountWithSiteKey("");
    fireEvent.change(screen.getByPlaceholderText("your@email.com"), { target: { value: "a@b.co" } });
    fireEvent.change(screen.getByPlaceholderText("password"), { target: { value: "hunter22" } });
    fireEvent.click(screen.getAllByText("Sign In").pop()); // last one is the submit button
    await waitFor(() => expect(auth.signInWithPassword).toHaveBeenCalled());
    expect(auth.signInWithPassword.mock.calls[0][0].options).toEqual({});
  });

  it("with a site key, the submit button stays disabled until a token exists", async () => {
    window.turnstile = { render: vi.fn(), remove: vi.fn() };
    await mountWithSiteKey("test-site-key");
    fireEvent.change(screen.getByPlaceholderText("your@email.com"), { target: { value: "a@b.co" } });
    fireEvent.change(screen.getByPlaceholderText("password"), { target: { value: "hunter22" } });
    const submit = screen.getAllByText("Sign In").pop();
    expect(submit.disabled).toBe(true);
    await waitFor(() => expect(window.turnstile.render).toHaveBeenCalled());

    // Cloudflare calls back with a token → enabled, and the token is forwarded to Supabase.
    window.turnstile.render.mock.calls[0][1].callback("tok-123");
    await waitFor(() => expect(submit.disabled).toBe(false));
    fireEvent.click(submit);
    await waitFor(() => expect(auth.signInWithPassword).toHaveBeenCalled());
    expect(auth.signInWithPassword.mock.calls[0][0].options).toEqual({ captchaToken: "tok-123" });
    delete window.turnstile;
  });
});

describe("LoginScreen form", () => {
  it("puts the fields in a real form with password-manager autocomplete hints", async () => {
    await mountWithSiteKey("");
    const email = screen.getByPlaceholderText("your@email.com");
    expect(email.closest("form")).not.toBeNull();
    expect(email.getAttribute("autocomplete")).toBe("username");
    expect(screen.getByPlaceholderText("password").getAttribute("autocomplete")).toBe("current-password");

    fireEvent.click(screen.getByText("Sign Up"));
    expect(screen.getByPlaceholderText(/choose a password/).getAttribute("autocomplete")).toBe("new-password");
    expect(screen.getByPlaceholderText("confirm password").getAttribute("autocomplete")).toBe("new-password");

    fireEvent.click(screen.getByText("Magic Link"));
    expect(screen.getByPlaceholderText("your@email.com").getAttribute("autocomplete")).toBe("email");
  });

  it("submitting the form (Enter) signs in", async () => {
    await mountWithSiteKey("");
    fireEvent.change(screen.getByPlaceholderText("your@email.com"), { target: { value: "a@b.co" } });
    fireEvent.change(screen.getByPlaceholderText("password"), { target: { value: "hunter22" } });
    fireEvent.submit(screen.getByPlaceholderText("password").closest("form"));
    await waitFor(() => expect(auth.signInWithPassword).toHaveBeenCalledTimes(1));
  });

  it("'Forgot password?' sends a reset email without submitting the sign-in form", async () => {
    await mountWithSiteKey("");
    fireEvent.change(screen.getByPlaceholderText("your@email.com"), { target: { value: "a@b.co" } });
    fireEvent.change(screen.getByPlaceholderText("password"), { target: { value: "hunter22" } });
    fireEvent.click(screen.getByText("Forgot password?"));
    await waitFor(() => expect(auth.resetPasswordForEmail).toHaveBeenCalled());
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it("does not sign in on submit while the button is disabled (captcha pending)", async () => {
    window.turnstile = { render: vi.fn(), remove: vi.fn() };
    await mountWithSiteKey("test-site-key");
    fireEvent.change(screen.getByPlaceholderText("your@email.com"), { target: { value: "a@b.co" } });
    fireEvent.change(screen.getByPlaceholderText("password"), { target: { value: "hunter22" } });
    fireEvent.submit(screen.getByPlaceholderText("password").closest("form"));
    await new Promise(r => setTimeout(r, 20));
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
    delete window.turnstile;
  });
});
