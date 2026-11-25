// Fixed bottom tab bar (icon + label). The weather tab only exists for the current month.
// Overlays (journal entry z-index 100, sheets 9998) stay above this (z-index 50).
const ICONS = {
  mood:    <><circle cx="12" cy="12" r="9" /><path d="M8 14s1.5 2 4 2 4-2 4-2" /><path d="M9 9.5h.01M15 9.5h.01" /></>,
  habits:  <><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><path d="M8 12.5l3 3 5-6" /></>,
  journal: <><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4z" /><path d="M9 9h6M9 13h4" /></>,
  weather: <path d="M7 18a4 4 0 0 1-.5-8A5.5 5.5 0 0 1 17 9.5a4 4 0 0 1 0 8.5H7z" />,
  stats:   <path d="M5 20V11M12 20V5M19 20v-7" />,
};

export default function TabBar({ tab, onTabChange, accent, textColor, showWeather }) {
  const tabs = ["mood", "habits", "journal", ...(showWeather ? ["weather"] : []), "stats"];
  // Month-coloured label that stays readable in dark mode (see tokens.css).
  const activeColor = `color-mix(in srgb, ${textColor || accent} var(--vt-month-text-weight), var(--vt-text-primary))`;
  return (
    <nav aria-label="Sections" style={{
      position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 50,
      display: "flex", justifyContent: "center",
      padding: "6px 6px calc(8px + env(safe-area-inset-bottom, 0px))",
      background: "color-mix(in srgb, var(--vt-bg-primary) 84%, transparent)",
      backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)",
      borderTop: "1px solid color-mix(in srgb, var(--vt-border) 70%, transparent)",
    }}>
      <style>{`
        .vt-tab:active .vt-tab-ic { transform: scale(0.92); }
        @media (prefers-reduced-motion: reduce) { .vt-tab-ic { transition: none !important; } }
      `}</style>
      <div style={{ display: "flex", width: "100%", maxWidth: "520px" }}>
        {tabs.map(t => {
          const on = tab === t;
          return (
            <button key={t} className="vt-tab" onClick={() => onTabChange(t)} aria-current={on ? "page" : undefined} style={{
              flex: 1, border: "none", background: "none", cursor: "pointer", padding: "2px 0",
              display: "flex", flexDirection: "column", alignItems: "center", gap: "3px",
              fontFamily: "'DM Sans', sans-serif", fontSize: "10px", fontWeight: "500", textTransform: "capitalize",
              color: on ? activeColor : "var(--vt-text-tertiary)", transition: "color 0.2s ease",
            }}>
              <span className="vt-tab-ic" style={{
                width: "46px", height: "28px", borderRadius: "14px", display: "grid", placeItems: "center",
                background: on ? `color-mix(in srgb, ${accent} 17%, transparent)` : "transparent",
                transition: "background 0.25s ease, transform 0.2s ease",
              }}>
                <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false"
                  fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  {ICONS[t]}
                </svg>
              </span>
              {t}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
