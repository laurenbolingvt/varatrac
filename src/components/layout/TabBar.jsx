// Segmented tab selector. The weather tab only exists for the current month.
export default function TabBar({ tab, onTabChange, accent, showWeather }) {
  const tabs = ["mood", "habits", "journal", ...(showWeather ? ["weather"] : []), "stats"];
  return (
    <div style={{ display: "flex", justifyContent: "center", padding: "10px 24px 18px" }}>
      {tabs.map((t, i, arr) => (
        <button key={t} onClick={() => onTabChange(t)} style={{
          padding: "8px 16px",
          border: `1.5px solid ${tab === t ? accent : "var(--vt-border)"}`,
          background: tab === t ? accent : "var(--vt-bg-primary)",
          color: tab === t ? "#fff" : "var(--vt-text-tertiary)",
          fontFamily: "'DM Sans', sans-serif", fontSize: "12px", fontWeight: "500",
          cursor: "pointer", textTransform: "capitalize",
          borderRadius: i === 0 ? "20px 0 0 20px" : i === arr.length - 1 ? "0 20px 20px 0" : "0",
          marginLeft: i > 0 ? "-1.5px" : 0, transition: "all 0.2s ease",
        }}>{t}</button>
      ))}
    </div>
  );
}
