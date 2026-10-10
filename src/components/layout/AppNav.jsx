import { useRef, useEffect } from "react";
import { MONTH_DATA } from "../../constants.js";

const quietBtn = {
  padding: "6px 12px", borderRadius: "20px", border: "none", background: "transparent",
  color: "var(--vt-text-tertiary)", fontFamily: "'DM Sans', sans-serif", fontSize: "12px",
  cursor: "pointer", flexShrink: 0,
};

// Year stepper + scrolling month pills + Account / Sign out.
export default function AppNav({ year, monthIdx, accent, onYearChange, onMonthChange, onAccount, onSignOut }) {
  const navRef = useRef(null);

  // Keep the selected month in view (only for the current calendar year).
  useEffect(() => {
    if (year === new Date().getFullYear()) {
      navRef.current?.children[monthIdx]?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  }, [monthIdx, year]);

  const stepper = { background: "none", border: "none", cursor: "pointer", fontSize: "16px", color: "var(--vt-text-tertiary)", padding: "4px 8px", lineHeight: 1 };

  return (
    <>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "12px", padding: "14px 14px 0" }}>
        <button onClick={() => onYearChange(year - 1)} style={stepper} aria-label="Previous year">‹</button>
        <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "13px", fontWeight: "500", color: "var(--vt-text-tertiary)", letterSpacing: "0.08em", minWidth: "36px", textAlign: "center" }}>{year}</span>
        <button onClick={() => onYearChange(year + 1)} style={stepper} aria-label="Next year">›</button>
      </div>

      <div ref={navRef} style={{ display: "flex", gap: "2px", padding: "14px 14px 0", overflowX: "auto", scrollbarWidth: "none", WebkitOverflowScrolling: "touch" }}>
        {MONTH_DATA.map((m, i) => (
          <button key={i} onClick={() => onMonthChange(i)} style={{
            padding: "6px 13px", borderRadius: "20px", border: "none",
            background: monthIdx === i ? accent : "transparent",
            color: monthIdx === i ? "#fff" : "var(--vt-text-tertiary)",
            fontFamily: "'DM Sans', sans-serif", fontSize: "13px",
            fontWeight: monthIdx === i ? "500" : "400",
            cursor: "pointer", whiteSpace: "nowrap", transition: "all 0.2s ease", flexShrink: 0,
          }}>{m.short}</button>
        ))}
        <button onClick={onAccount} style={{ ...quietBtn, marginLeft: "auto" }}>Account</button>
        <button onClick={onSignOut} style={quietBtn}>Sign out</button>
      </div>
    </>
  );
}
