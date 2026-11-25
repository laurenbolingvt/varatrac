// Transient error banner. Click to dismiss.
export default function Toast({ message, onDismiss }) {
  if (!message) return null;
  return (
    <div role="alert" onClick={onDismiss} style={{
      position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: "calc(84px + env(safe-area-inset-bottom, 0px))",
      maxWidth: "min(92vw, 420px)", padding: "10px 16px", borderRadius: "12px",
      background: "#7a2a2a", color: "#fff", fontSize: "13px", lineHeight: 1.4,
      boxShadow: "0 4px 18px rgba(0,0,0,0.25)", zIndex: 300, cursor: "pointer",
      fontFamily: "'DM Sans', sans-serif",
    }}>{message}</div>
  );
}
