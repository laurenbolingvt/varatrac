import { useState } from "react";
import { supabase } from "../supabase.js";

// Shown when the user arrives via a password-recovery email link.
// Supabase already establishes a session at that point — we gate the app
// behind this screen so a recovery link can't be used to just browse in
// without actually setting a new password.
export default function ResetPasswordScreen({ onDone }) {
  const [password,        setPassword]        = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading,         setLoading]         = useState(false);
  const [error,           setError]           = useState("");

  async function handleSubmit() {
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
    const { error } = await supabase.auth.updateUser({ password: password.trim() });
    setLoading(false);
    if (error) { setError(error.message); return; }
    onDone();
  }

  const inputStyle = {
    width: "100%", padding: "14px 16px", borderRadius: "14px",
    border: "1.5px solid var(--vt-border)", fontSize: "15px",
    fontFamily: "'DM Sans', sans-serif", outline: "none",
    background: "var(--vt-bg-primary)", marginBottom: "10px",
    color: "var(--vt-text-primary)", boxSizing: "border-box",
  };

  const disabled = loading || !password.trim() || !confirmPassword.trim();
  // A real <form> lets iOS Keychain / password managers offer to save the new password.
  function onFormSubmit(e) { e.preventDefault(); if (!disabled) handleSubmit(); }

  return (
    <div style={{
      minHeight: "100vh", display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
      background: "radial-gradient(ellipse at 30% 20%, var(--vt-bg-secondary), transparent 60%), var(--vt-bg-primary)",
      fontFamily: "'DM Sans', sans-serif", padding: "24px",
    }}>
      <div style={{ fontSize: "40px", marginBottom: "16px" }}>🔑</div>
      <h1 style={{ fontFamily: "'Lora', serif", fontSize: "28px", fontWeight: "600", color: "var(--vt-text-primary)", marginBottom: "8px", textAlign: "center" }}>
        Set a new password
      </h1>
      <p style={{ color: "var(--vt-text-tertiary)", fontSize: "14px", marginBottom: "32px", textAlign: "center", maxWidth: "280px" }}>
        Choose a new password for your account.
      </p>

      <form onSubmit={onFormSubmit} noValidate style={{ width: "100%", maxWidth: "320px" }}>
        <input
          type="password"
          name="new-password"
          autoComplete="new-password"
          placeholder="new password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          style={inputStyle}
        />
        <input
          type="password"
          name="confirm-password"
          autoComplete="new-password"
          placeholder="confirm new password"
          value={confirmPassword}
          onChange={e => setConfirmPassword(e.target.value)}
          style={inputStyle}
        />

        {error && (
          <p style={{ color: "#C05050", fontSize: "12px", margin: "0 0 10px" }}>{error}</p>
        )}

        <button
          type="submit"
          disabled={disabled}
          style={{
            width: "100%", padding: "14px", borderRadius: "14px", border: "none",
            background: disabled ? "var(--vt-bg-tertiary)" : "var(--vt-accent)",
            color: disabled ? "var(--vt-text-tertiary)" : "var(--vt-accent-text)",
            fontSize: "15px", fontWeight: "500", cursor: disabled ? "not-allowed" : "pointer",
            fontFamily: "'DM Sans', sans-serif", transition: "background 0.2s",
            boxSizing: "border-box",
          }}
        >
          {loading ? "Saving…" : "Save new password"}
        </button>
      </form>
    </div>
  );
}
