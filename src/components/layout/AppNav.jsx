import { useRef, useEffect } from "react";
import { MONTH_DATA } from "../../constants.js";
import AccountMenu from "./AccountMenu.jsx";

// Year pill + account avatar on top, scrolling month pills beneath.
export default function AppNav({ year, monthIdx, accent, email, onYearChange, onMonthChange, onAccount, onSignOut }) {
  const navRef = useRef(null);

  // Keep the selected month in view (only for the current calendar year).
  useEffect(() => {
    if (year === new Date().getFullYear()) {
      navRef.current?.children[monthIdx]?.scrollIntoView?.({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  }, [monthIdx, year]);

  const step = {
    width: "30px", height: "30px", border: "none", background: "transparent", borderRadius: "50%",
    cursor: "pointer", fontSize: "16px", lineHeight: 1, color: "var(--vt-text-secondary)",
  };
  // Edge fades are a mask, not overlays, so they work over any page background (incl. the month glow).
  const edgeFade = "linear-gradient(90deg, transparent, #000 22px, #000 calc(100% - 22px), transparent)";

  return (
    <>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px 0" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "2px", background: "var(--vt-bg-secondary)", borderRadius: "999px", padding: "2px" }}>
          <button onClick={() => onYearChange(year - 1)} style={step} aria-label="Previous year">‹</button>
          <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "13px", fontWeight: "500", letterSpacing: "0.04em", padding: "0 6px", fontVariantNumeric: "tabular-nums", color: "var(--vt-text-primary)" }}>{year}</span>
          <button onClick={() => onYearChange(year + 1)} style={step} aria-label="Next year">›</button>
        </div>
        <AccountMenu email={email} onAccount={onAccount} onSignOut={onSignOut} />
      </div>

      <div style={{ position: "relative", marginTop: "12px" }}>
        <div ref={navRef} style={{
          display: "flex", gap: "4px", padding: "4px 16px 8px", overflowX: "auto",
          scrollbarWidth: "none", WebkitOverflowScrolling: "touch", scrollSnapType: "x proximity",
          maskImage: edgeFade, WebkitMaskImage: edgeFade,
        }}>
          {MONTH_DATA.map((m, i) => (
            <button key={i} onClick={() => onMonthChange(i)} aria-pressed={monthIdx === i} style={{
              scrollSnapAlign: "center",
              padding: "6px 13px", borderRadius: "999px", border: "none",
              background: monthIdx === i ? accent : "transparent",
              color: monthIdx === i ? "#fff" : "var(--vt-text-tertiary)",
              boxShadow: monthIdx === i ? `0 2px 8px color-mix(in srgb, ${accent} 35%, transparent)` : "none",
              fontFamily: "'DM Sans', sans-serif", fontSize: "13px",
              fontWeight: monthIdx === i ? "500" : "400",
              cursor: "pointer", whiteSpace: "nowrap", transition: "all 0.2s ease", flexShrink: 0,
            }}>{m.short}</button>
          ))}
        </div>
      </div>
    </>
  );
}
