import { useState } from "react";
import { supabase } from "../supabase.js";
import Turnstile, { TURNSTILE_SITE_KEY } from "./Turnstile.jsx";

export default function LoginScreen() {
  const [email,           setEmail]           = useState("");
  const [password,        setPassword]        = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [mode,             setMode]            = useState("password"); // "password" | "signup" | "magic"
  const [sent,             setSent]            = useState(false);      // magic link sent
  const [signupSent,       setSignupSent]      = useState(false);      // confirmation email sent
  const [resetSent,        setResetSent]       = useState(false);      // password-reset email sent
  const [loading,          setLoading]         = useState(false);
  const [error,            setError]           = useState("");

  // Human-check (Cloudflare Turnstile). Tokens are single-use, so every auth
  // attempt resets the widget by bumping captchaKey. No site key = check is off.
  const [captchaToken, setCaptchaToken] = useState(null);
  const [captchaKey,   setCaptchaKey]   = useState(0);
  const captchaRequired = !!TURNSTILE_SITE_KEY;
  const captchaOptions  = captchaRequired ? { captchaToken } : {};
  function resetCaptcha() { setCaptchaToken(null); setCaptchaKey(k => k + 1); }
  function onCaptchaToken(token, err) { setCaptchaToken(token); if (err) setError(err); }

  function switchMode(val) {
    setMode(val);
    setError("");
    setPassword("");
    setConfirmPassword("");
  }

  async function handlePassword() {
    if (!email.trim() || !password.trim()) return;
    setLoading(true);
    setError("");
    const { error } = await supabase.auth.signInWithPassword({
      email:    email.trim(),
      password: password.trim(),
      options:  captchaOptions,
    });
    setLoading(false);
    if (error) resetCaptcha();
    if (error) setError(error.message);
  }

  async function handleSignUp() {
    if (!email.trim() || !password.trim()) return;
    if (password.trim().length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords don't match.");
      return;
    }
    setLoading(true);
    setError("");
    const { data, error } = await supabase.auth.signUp({
      email:    email.trim(),
      password: password.trim(),
      options:  { emailRedirectTo: window.location.origin, ...captchaOptions },
    });
    setLoading(false);
    resetCaptcha();
    if (error) { setError(error.message); return; }
    // If email confirmation is off in the Supabase project, signUp returns an
    // active session immediately and onAuthStateChange (in App.jsx) takes it
    // from here. Otherwise there's a user but no session yet — show the
    // "check your email" screen.
    if (!data.session) setSignupSent(true);
  }

  async function handleMagicLink() {
    if (!email.trim()) return;
    setLoading(true);
    setError("");
    const { error } = await supabase.auth.signInWithOtp({
      email:   email.trim(),
      options: { emailRedirectTo: window.location.origin, ...captchaOptions },
    });
    setLoading(false);
    resetCaptcha();
    if (error) { setError(error.message); return; }
    setSent(true);
  }

  async function handleForgotPassword() {
    if (!email.trim()) {
      setError("Enter your email above first, then tap \"Forgot password?\" again.");
      return;
    }
    if (captchaRequired && !captchaToken) {
      setError("Please complete the human check first.");
      return;
    }
    setLoading(true);
    setError("");
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin,
      ...captchaOptions,
    });
    setLoading(false);
    resetCaptcha();
    if (error) { setError(error.message); return; }
    setResetSent(true);
  }

  const inputStyle = {
    width: "100%", padding: "14px 16px", borderRadius: "14px",
    border: "1.5px solid var(--vt-border)", fontSize: "15px",
    fontFamily: "'DM Sans', sans-serif", outline: "none",
    background: "var(--vt-bg-primary)", marginBottom: "10px",
    color: "var(--vt-text-primary)", boxSizing: "border-box",
  };

  const submit = mode === "password" ? handlePassword : mode === "signup" ? handleSignUp : handleMagicLink;
  // A real <form> lets password managers / iOS Keychain recognise the fields,
  // and makes Enter submit natively. Guarded by submitDisabled like the button.
  function onFormSubmit(e) { e.preventDefault(); if (!submitDisabled) submit(); }
  const submitDisabled =
    loading || !email.trim() || (captchaRequired && !captchaToken) ||
    (mode === "password" && !password.trim()) ||
    (mode === "signup" && (!password.trim() || !confirmPassword.trim()));
  const submitLabel = loading
    ? (mode === "signup" ? "Creating account…" : "Signing in…")
    : mode === "password" ? "Sign In"
    : mode === "signup"   ? "Create Account"
    : "Send Magic Link ✨";

  return (
    <div style={{
      minHeight: "100vh", display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
      background: "radial-gradient(ellipse at 30% 20%, var(--vt-bg-secondary), transparent 60%), var(--vt-bg-primary)",
      fontFamily: "'DM Sans', sans-serif", padding: "24px",
    }}>
      <div style={{ fontSize: "40px", marginBottom: "16px" }}>🌿</div>
      <h1 style={{ fontFamily: "'Lora', serif", fontSize: "28px", fontWeight: "600", color: "var(--vt-text-primary)", marginBottom: "8px", textAlign: "center" }}>
        My Tracker
      </h1>
      <p style={{ color: "var(--vt-text-tertiary)", fontSize: "14px", marginBottom: "32px", textAlign: "center", maxWidth: "280px" }}>
        Your personal mood, habit & journal companion
      </p>

      {resetSent ? (
        <div style={{ textAlign: "center", maxWidth: "300px" }}>
          <div style={{ fontSize: "32px", marginBottom: "12px" }}>📬</div>
          <p style={{ color: "var(--vt-accent)", fontWeight: "500", marginBottom: "8px" }}>Check your email!</p>
          <p style={{ color: "var(--vt-text-tertiary)", fontSize: "13px" }}>
            We sent a password reset link to <strong>{email}</strong>.
          </p>
          <button onClick={() => setResetSent(false)} style={{ marginTop: "16px", border: "none", background: "transparent", color: "var(--vt-text-tertiary)", fontSize: "12px", cursor: "pointer", textDecoration: "underline" }}>
            Back to sign in
          </button>
        </div>
      ) : signupSent ? (
        <div style={{ textAlign: "center", maxWidth: "300px" }}>
          <div style={{ fontSize: "32px", marginBottom: "12px" }}>📬</div>
          <p style={{ color: "var(--vt-accent)", fontWeight: "500", marginBottom: "8px" }}>Check your email!</p>
          <p style={{ color: "var(--vt-text-tertiary)", fontSize: "13px" }}>
            We sent a confirmation link to <strong>{email}</strong>. Click it to activate your account, then sign in.
          </p>
          <button onClick={() => { setSignupSent(false); switchMode("password"); }} style={{ marginTop: "16px", border: "none", background: "transparent", color: "var(--vt-text-tertiary)", fontSize: "12px", cursor: "pointer", textDecoration: "underline" }}>
            Back to sign in
          </button>
        </div>
      ) : sent ? (
        <div style={{ textAlign: "center", maxWidth: "300px" }}>
          <div style={{ fontSize: "32px", marginBottom: "12px" }}>📬</div>
          <p style={{ color: "var(--vt-accent)", fontWeight: "500", marginBottom: "8px" }}>Check your email!</p>
          <p style={{ color: "var(--vt-text-tertiary)", fontSize: "13px" }}>
            We sent a magic link to <strong>{email}</strong>. Click it to sign in.
          </p>
          <button onClick={() => setSent(false)} style={{ marginTop: "16px", border: "none", background: "transparent", color: "var(--vt-text-tertiary)", fontSize: "12px", cursor: "pointer", textDecoration: "underline" }}>
            Try a different method
          </button>
        </div>
      ) : (
        <div style={{ width: "100%", maxWidth: "320px" }}>

          {/* Mode toggle */}
          <div style={{ display: "flex", background: "var(--vt-bg-secondary)", borderRadius: "12px", padding: "3px", marginBottom: "20px" }}>
            {[["password", "Sign In"], ["signup", "Sign Up"], ["magic", "Magic Link"]].map(([val, label]) => (
              <button key={val} onClick={() => switchMode(val)} style={{
                flex: 1, padding: "7px 4px", borderRadius: "9px", border: "none",
                background: mode === val ? "var(--vt-bg-primary)" : "transparent",
                color: mode === val ? "var(--vt-text-primary)" : "var(--vt-text-tertiary)",
                fontSize: "12px", fontWeight: mode === val ? "500" : "400",
                cursor: "pointer", fontFamily: "'DM Sans', sans-serif",
                boxShadow: mode === val ? "0 1px 4px rgba(0,0,0,0.08)" : "none",
                transition: "all 0.15s ease",
              }}>{label}</button>
            ))}
          </div>

          <form onSubmit={onFormSubmit} noValidate>

          {/* Email */}
          <input
            type="email"
            name="email"
            autoComplete={mode === "magic" ? "email" : "username"}
            placeholder="your@email.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            style={inputStyle}
          />

          {/* Password — password and signup modes */}
          {(mode === "password" || mode === "signup") && (
            <input
              type="password"
              name="password"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              placeholder={mode === "signup" ? "choose a password (min. 8 characters)" : "password"}
              value={password}
              onChange={e => setPassword(e.target.value)}
              style={inputStyle}
            />
          )}

          {/* Confirm password — signup only */}
          {mode === "signup" && (
            <input
              type="password"
              name="confirm-password"
              autoComplete="new-password"
              placeholder="confirm password"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              style={inputStyle}
            />
          )}

          {/* Forgot password — password mode only */}
          {mode === "password" && (
            <div style={{ textAlign: "right", marginBottom: "10px" }}>
              <button
                type="button"
                onClick={handleForgotPassword}
                style={{ border: "none", background: "transparent", color: "var(--vt-text-tertiary)", fontSize: "12px", cursor: "pointer", textDecoration: "underline", padding: 0 }}
              >
                Forgot password?
              </button>
            </div>
          )}

          {/* Human check — shown only when VITE_TURNSTILE_SITE_KEY is set */}
          <Turnstile key={captchaKey} onToken={onCaptchaToken} />

          {error && (
            <p style={{ color: "#C05050", fontSize: "12px", margin: "0 0 10px" }}>{error}</p>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={submitDisabled}
            style={{
              width: "100%", padding: "14px", borderRadius: "14px", border: "none",
              background: submitDisabled ? "var(--vt-bg-tertiary)" : "var(--vt-accent)",
              color: submitDisabled ? "var(--vt-text-tertiary)" : "var(--vt-accent-text)",
              fontSize: "15px", fontWeight: "500", cursor: submitDisabled ? "not-allowed" : "pointer",
              fontFamily: "'DM Sans', sans-serif", transition: "background 0.2s",
              boxSizing: "border-box",
            }}
          >
            {submitLabel}
          </button>

          </form>

          <p style={{ color: "var(--vt-text-tertiary)", fontSize: "11px", textAlign: "center", marginTop: "16px" }}>
            {mode === "password"
              ? "Use the password set up for your account."
              : mode === "signup"
              ? "Anyone with the app URL can create their own private account."
              : "No password needed — we'll email you a link."}
          </p>
        </div>
      )}
    </div>
  );
}
