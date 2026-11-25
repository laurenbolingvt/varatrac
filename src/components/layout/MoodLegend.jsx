import { resolveMoodColor } from "../shapes/index.jsx";

// Each mood's colour dot and name as small pills. Lives inside the Mood tab's
// card (it used to be a fixed bottom bar, which now belongs to the tab bar).
export default function MoodLegend({ userMoods }) {
  if (!userMoods?.length) return null;
  return (
    <div aria-label="Mood legend" style={{
      display: "flex", flexWrap: "wrap", gap: "5px",
      marginTop: "12px", paddingTop: "12px",
      borderTop: "1px solid color-mix(in srgb, var(--vt-border) 70%, transparent)",
    }}>
      {userMoods.map(m => (
        <div key={m.mood_id} style={{
          display: "flex", alignItems: "center", gap: "5px", padding: "3px 9px 3px 7px",
          borderRadius: "999px", background: "var(--vt-bg-secondary)",
          fontSize: "10.5px", color: "var(--vt-text-secondary)", fontFamily: "'DM Sans', sans-serif",
        }}>
          <div style={{ width: "9px", height: "9px", borderRadius: "50%", background: resolveMoodColor(m.color) }} />
          <span style={{ whiteSpace: "nowrap" }}>{m.name}</span>
        </div>
      ))}
    </div>
  );
}
