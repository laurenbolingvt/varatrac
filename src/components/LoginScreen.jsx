import { useState } from "react";
import { supabase } from "../supabase.js";

export default function LoginScreen() {
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [mode,     setMode]     = useState("password"); // "password" | "magic"
  const [sent,     setSent]     = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState("");

  async function handlePassword() {
    if (!email.trim() || !password.trim()) return;
    setLoading(true);
    setError("");
    const { error } = await supabase.auth.signInWithPassword({
      email:    email.trim(),
      password: password.trim(),
    });
    setLoading(false);
    if (error) setError(error.message);
  }

  async function handleMagicLink() {
    if (!email.trim()) return;
    setLoading(true);
    setError("");
    const { error } = await supabase.auth.signInWithOtp({
      email:   email.trim(),
      options: { emailRedirectTo: window.location.origin },
    });
    setLoading(false);
    if (error) { setError(error.message); return; }
    setSent(true);
  }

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

      {sent ? (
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
            {[["password", "Password"], ["magic", "Magic Link"]].map(([val, label]) => (
              <button key={val} onClick={() => { setMode(val); setError(""); }} style={{
                flex: 1, padding: "7px", borderRadius: "9px", border: "none",
                background: mode === val ? "var(--vt-bg-primary)" : "transparent",
                color: mode === val ? "var(--vt-text-primary)" : "var(--vt-text-tertiary)",
                fontSize: "13px", fontWeight: mode === val ? "500" : "400",
                cursor: "pointer", fontFamily: "'DM Sans', sans-serif",
                boxShadow: mode === val ? "0 1px 4px rgba(0,0,0,0.08)" : "none",
                transition: "all 0.15s ease",
              }}>{label}</button>
            ))}
          </div>

          {/* Email */}
          <input
            type="email"
            placeholder="your@email.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            onKeyDown={e => e.key === "Enter" && (mode === "password" ? handlePassword() : handleMagicLink())}
            style={{
              width: "100%", padding: "14px 16px", borderRadius: "14px",
              border: "1.5px solid var(--vt-border)", fontSize: "15px",
              fontFamily: "'DM Sans', sans-serif", outline: "none",
              background: "var(--vt-bg-primary)", marginBottom: "10px",
              color: "var(--vt-text-primary)", boxSizing: "border-box",
            }}
          />

          {/* Password — only in password mode */}
          {mode === "password" && (
            <input
              type="password"
              placeholder="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handlePassword()}
              style={{
                width: "100%", padding: "14px 16px", borderRadius: "14px",
                border: "1.5px solid var(--vt-border)", fontSize: "15px",
                fontFamily: "'DM Sans', sans-serif", outline: "none",
                background: "var(--vt-bg-primary)", marginBottom: "10px",
                color: "var(--vt-text-primary)", boxSizing: "border-box",
              }}
            />
          )}

          {error && (
            <p style={{ color: "#C05050", fontSize: "12px", margin: "0 0 10px" }}>{error}</p>
          )}

          {/* Submit */}
          <button
            onClick={mode === "password" ? handlePassword : handleMagicLink}
            disabled={loading || !email.trim() || (mode === "password" && !password.trim())}
            style={{
              width: "100%", padding: "14px", borderRadius: "14px", border: "none",
              background: (loading || !email.trim() || (mode === "password" && !password.trim()))
                ? "var(--vt-bg-tertiary)" : "var(--vt-accent)",
              color: (loading || !email.trim() || (mode === "password" && !password.trim()))
                ? "var(--vt-text-tertiary)" : "var(--vt-accent-text)",
              fontSize: "15px", fontWeight: "500", cursor: "pointer",
              fontFamily: "'DM Sans', sans-serif", transition: "background 0.2s",
              boxSizing: "border-box",
            }}
          >
            {loading ? "Signing in…" : mode === "password" ? "Sign In" : "Send Magic Link ✨"}
          </button>

          <p style={{ color: "var(--vt-text-tertiary)", fontSize: "11px", textAlign: "center", marginTop: "16px" }}>
            {mode === "password"
              ? "Use the password set up for your account."
              : "No password needed — we'll email you a link."}
          </p>
        </div>
      )}
    </div>
  );
}
