import { SHAPES } from "../shapes/index.jsx";

// Month shape in a tinted halo, the title, and a slim "days logged" progress bar.
export default function PageHeader({ month, year, logged }) {
  const Shape = SHAPES[month.shape];
  const days = month.days || 0;
  const pct = days > 0 ? Math.min(100, Math.max(0, Math.round((logged / days) * 100))) : 0;
  return (
    <div style={{ padding: "10px 24px 18px", textAlign: "center" }}>
      <style>{`@media (prefers-reduced-motion: reduce) { .vt-progress-fill { transition: none !important; } }`}</style>
      <div style={{
        width: "64px", height: "64px", margin: "0 auto 10px", borderRadius: "50%", position: "relative",
        display: "grid", placeItems: "center",
        background: `radial-gradient(circle at 35% 30%, color-mix(in srgb, ${month.accent} 26%, transparent), color-mix(in srgb, ${month.accent} 8%, transparent) 70%)`,
      }}>
        <div aria-hidden="true" style={{
          position: "absolute", inset: "-5px", borderRadius: "50%",
          border: `1px dashed color-mix(in srgb, ${month.accent} 40%, transparent)`,
        }} />
        <Shape filled={false} fillColor={month.accent} accent={month.accent} size={30} />
      </div>
      {/* month.text is unreadable in dark mode; the weight token fades it to the normal text colour there. */}
      <h1 style={{
        fontFamily: "'Lora', serif", fontSize: "clamp(28px, 6vw, 38px)", fontWeight: "600",
        color: `color-mix(in srgb, ${month.text} var(--vt-month-text-weight), var(--vt-text-primary))`,
        margin: "0 0 10px", letterSpacing: "-0.5px",
      }}>
        {month.name} {year}
      </h1>
      <div style={{ display: "flex", alignItems: "center", gap: "10px", maxWidth: "230px", margin: "0 auto" }}>
        <div
          role="progressbar" aria-label="Days logged"
          aria-valuemin={0} aria-valuemax={days} aria-valuenow={Math.min(logged, days)}
          style={{ flex: 1, height: "4px", borderRadius: "4px", overflow: "hidden", background: `color-mix(in srgb, ${month.accent} 18%, transparent)` }}
        >
          <div className="vt-progress-fill" style={{ height: "100%", width: `${pct}%`, borderRadius: "4px", background: month.accent, transition: "width 0.6s ease" }} />
        </div>
        <span style={{ fontSize: "11px", color: "var(--vt-text-tertiary)", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
          {logged} of {days} days
        </span>
      </div>
    </div>
  );
}
