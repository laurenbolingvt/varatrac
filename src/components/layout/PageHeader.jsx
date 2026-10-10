import { SHAPES } from "../shapes/index.jsx";

export default function PageHeader({ month, year, logged }) {
  const Shape = SHAPES[month.shape];
  return (
    <div style={{ padding: "18px 24px 8px", textAlign: "center" }}>
      <div style={{ display: "flex", justifyContent: "center", marginBottom: "6px", opacity: 0.5 }}>
        <Shape filled={false} fillColor={month.accent} accent={month.accent} size={22} />
      </div>
      <h1 style={{ fontFamily: "'Lora', serif", fontSize: "clamp(26px, 5.5vw, 40px)", fontWeight: "600", color: month.text, margin: "0 0 4px", letterSpacing: "-0.5px" }}>
        {month.name} {year}
      </h1>
      <p style={{ color: "var(--vt-text-tertiary)", fontSize: "12px", margin: 0 }}>
        {logged} of {month.days} days logged
      </p>
    </div>
  );
}
