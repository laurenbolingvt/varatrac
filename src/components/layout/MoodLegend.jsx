import { resolveMoodColor } from "../shapes/index.jsx";

// Fixed bottom bar showing each mood's colour swatch and name.
export default function MoodLegend({ userMoods }) {
  return (
    <div style={{
      position: "fixed", bottom: 0, left: 0, right: 0,
      background: "var(--vt-bg-primary)",
      backdropFilter: "blur(14px)",
      borderTop: "1px solid var(--vt-border)",
      padding: "10px 14px",
      display: "flex", justifyContent: "center",
      gap: "clamp(4px, 1.5vw, 12px)", overflowX: "auto", scrollbarWidth: "none",
    }}>
      {userMoods.map(m => (
        <div key={m.mood_id} style={{ display: "flex", alignItems: "center", gap: "4px", flexShrink: 0 }}>
          <div style={{ width: "9px", height: "9px", borderRadius: "2px", background: resolveMoodColor(m.color) }} />
          <span style={{ fontSize: "10px", color: "var(--vt-text-tertiary)", whiteSpace: "nowrap" }}>{m.name}</span>
        </div>
      ))}
    </div>
  );
}
