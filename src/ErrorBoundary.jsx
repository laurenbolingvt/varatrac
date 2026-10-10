import { Component } from "react";

// Last-resort catch for render errors so a bug shows a message instead of a
// blank white screen. Entries are saved as you go, so a reload is safe.
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error("Unhandled render error:", error, info?.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" style={{
        minHeight: "100vh", display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center", gap: "12px",
        padding: "24px", textAlign: "center", fontFamily: "'DM Sans', sans-serif",
        color: "var(--vt-text-primary)", background: "var(--vt-bg-primary)",
      }}>
        <div style={{ fontSize: "32px" }}>🌧️</div>
        <h1 style={{ fontFamily: "'Lora', serif", fontSize: "22px", fontWeight: 600 }}>Something went wrong</h1>
        <p style={{ fontSize: "14px", color: "var(--vt-text-tertiary)", maxWidth: "300px" }}>
          Your saved entries are safe. Reloading usually fixes it.
        </p>
        <button onClick={() => window.location.reload()} style={{
          padding: "10px 22px", borderRadius: "20px", border: "none", cursor: "pointer",
          background: "var(--vt-accent)", color: "var(--vt-accent-text)", fontSize: "14px", fontWeight: 500,
        }}>Reload</button>
      </div>
    );
  }
}
