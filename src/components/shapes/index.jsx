// ── resolveMoodColor ──────────────────────────────────────────────────────────
// Resolves a CSS custom property string like "var(--vt-mood-joy)" to a real
// hex value. Required for drop-shadow filters and SVG attributes, which cannot
// evaluate CSS variables. Falls back to a neutral color if resolution fails.
// Hex values (the new standard after Guide 03) pass through unchanged.
export function resolveMoodColor(color) {
  if (!color || !color.startsWith("var(")) return color;
  try {
    const varName = color.replace("var(", "").replace(")", "").trim();
    const resolved = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
    return resolved || "#8BADC0";
  } catch {
    return "#8BADC0";
  }
}

// ── Snowflake (January) ───────────────────────────────────────────────────────
export function Snowflake({ filled, fillColor, accent, size = 44 }) {
  const col = filled ? fillColor : (accent || "#5E8EB5");
  const shadowCol = resolveMoodColor(col);
  const op = filled ? 0.9 : 0.4;
  const items = [];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const x1 = 20 + 16 * Math.cos(a), y1 = 20 + 16 * Math.sin(a);
    items.push(<line key={`l${i}`} x1={20} y1={20} x2={x1} y2={y1} style={{ stroke: col }} strokeWidth="2.2" strokeLinecap="round" opacity={op} />);
    const mx = 20 + 8 * Math.cos(a), my = 20 + 8 * Math.sin(a);
    for (const d of [1, -1]) {
      const ba = a + d * Math.PI / 3;
      items.push(<line key={`b${i}${d}`} x1={mx} y1={my} x2={mx + 5 * Math.cos(ba)} y2={my + 5 * Math.sin(ba)} style={{ stroke: col }} strokeWidth="1.5" strokeLinecap="round" opacity={op} />);
    }
  }
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" style={{ display: "block", filter: filled ? `drop-shadow(0 2px 5px ${shadowCol}70)` : "none", transition: "filter 0.3s" }}>
      {items}
      <circle cx="20" cy="20" r="2.5" style={{ fill: col }} opacity={op} />
    </svg>
  );
}

// ── Heart (February) ──────────────────────────────────────────────────────────
export function Heart({ filled, fillColor, accent, size = 44 }) {
  const col = filled ? fillColor : (accent || "#B56E8E");
  const shadowCol = resolveMoodColor(col);
  return (
    <svg width={size} height={size * 0.88} viewBox="0 0 40 35" style={{ display: "block", filter: filled ? `drop-shadow(0 2px 5px ${shadowCol}70)` : "none", transition: "filter 0.3s" }}>
      <path d="M20 32C20 32 2.5 20 2.5 11.5C2.5 6.5 6.8 2 12 2C15.2 2 18 3.7 20 6.2C22 3.7 24.8 2 28 2C33.2 2 37.5 6.5 37.5 11.5C37.5 20 20 32 20 32Z"
        style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" opacity={filled ? 0.9 : 0.42} />
      {filled && <path d="M13 10C13 10 9 13 9 17" stroke="rgba(255,255,255,0.4)" strokeWidth="2" strokeLinecap="round" fill="none" />}
    </svg>
  );
}

// ── Clover (March) ────────────────────────────────────────────────────────────
export function Clover({ filled, fillColor, accent, size = 44 }) {
  const col = filled ? fillColor : (accent || "#4EA870");
  const shadowCol = resolveMoodColor(col);
  const op = filled ? 0.88 : 0.42;
  return (
    <svg width={size} height={size * 1.18} viewBox="0 0 44 54" style={{ display: "block", filter: filled ? `drop-shadow(0 2px 5px ${shadowCol}70)` : "none", transition: "filter 0.3s" }}>
      <circle cx="22" cy="12" r="11" style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth={filled ? 0 : 2} opacity={op} />
      <circle cx="32" cy="22" r="11" style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth={filled ? 0 : 2} opacity={op} />
      <circle cx="22" cy="32" r="11" style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth={filled ? 0 : 2} opacity={op} />
      <circle cx="12" cy="22" r="11" style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth={filled ? 0 : 2} opacity={op} />
      {filled && <circle cx="22" cy="21" r="5" fill="rgba(255,255,255,0.22)" />}
      <path d="M22 33 Q25 42 27 52" style={{ stroke: col }} strokeWidth="2.5" fill="none" strokeLinecap="round" opacity={op} />
    </svg>
  );
}

// ── Raindrop (April) ──────────────────────────────────────────────────────────
export function Raindrop({ filled, fillColor, accent, size = 44 }) {
  const col = filled ? fillColor : (accent || "#5E7EB5");
  const shadowCol = resolveMoodColor(col);
  return (
    <svg width={size * 0.72} height={size} viewBox="0 0 29 40" style={{ display: "block", filter: filled ? `drop-shadow(0 2px 5px ${shadowCol}70)` : "none", transition: "filter 0.3s" }}>
      <path d="M14.5 1.5 C14.5 1.5 2 16 2 25 C2 32.8 7.6 38.5 14.5 38.5 C21.4 38.5 27 32.8 27 25 C27 16 14.5 1.5 14.5 1.5Z"
        style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" opacity={filled ? 0.9 : 0.42} />
      {filled && <path d="M10 10C10 10 7 17 7 21" stroke="rgba(255,255,255,0.5)" strokeWidth="2" strokeLinecap="round" fill="none" />}
    </svg>
  );
}

// ── Tulip (May) ───────────────────────────────────────────────────────────────
export function Tulip({ filled, fillColor, accent, size = 44 }) {
  const fc = filled ? fillColor : (accent || "#C46898");
  const gc = filled ? "#5A9B55" : fc;
  const shadowCol = resolveMoodColor(fc);
  const op = filled ? 0.9 : 0.42;
  return (
    <svg width={size * 0.82} height={size * 1.18} viewBox="0 0 34 48" style={{ display: "block", filter: filled ? `drop-shadow(0 2px 5px ${shadowCol}70)` : "none", transition: "filter 0.3s" }}>
      <line x1="17" y1="31" x2="17" y2="46" style={{ stroke: gc }} strokeWidth="2.5" strokeLinecap="round" opacity={op} />
      <path d="M17 42 Q4 37 3 28 Q11 32 17 38 Z" style={{ fill: filled ? gc : "none", stroke: filled ? "none" : gc }} strokeWidth="1.4" opacity={op} />
      <path d="M17 42 Q30 37 31 28 Q23 32 17 38 Z" style={{ fill: filled ? gc : "none", stroke: filled ? "none" : gc }} strokeWidth="1.4" opacity={op} />
      <path d="M8 31 Q6 19 10 12 Q14 6 17 5 Q20 6 24 12 Q28 19 26 31 Z" style={{ fill: filled ? fc : "none", stroke: filled ? "none" : fc }} strokeWidth="1.5" strokeLinejoin="round" opacity={op} />
      {filled && <>
        <path d="M10 12 Q17 18 17 31" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" fill="none" />
        <path d="M24 12 Q17 18 17 31" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" fill="none" />
        <line x1="8" y1="31" x2="26" y2="31" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
      </>}
    </svg>
  );
}

// ── IceCream (June) ───────────────────────────────────────────────────────────
export function IceCream({ filled, fillColor, accent, size = 44 }) {
  const col = filled ? fillColor : (accent || "#D87848");
  const shadowCol = resolveMoodColor(col);
  const op = filled ? 0.9 : 0.42;
  const coneC = filled ? "rgba(200,155,80,0.88)" : col;
  return (
    <svg width={size * 0.88} height={size * 1.05} viewBox="0 0 35 46" style={{ display: "block", filter: filled ? `drop-shadow(0 2px 5px ${shadowCol}70)` : "none", transition: "filter 0.3s" }}>
      <circle cx="17.5" cy="14" r="13" style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" opacity={op} />
      <path d="M6 24 L17.5 46 L29 24 Z" style={{ fill: filled ? coneC : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" strokeLinejoin="round" opacity={op} />
      {filled && <>
        <line x1="11.5" y1="26" x2="17" y2="43" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" />
        <line x1="17.5" y1="24" x2="23" y2="43" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" />
        <line x1="8" y1="30" x2="27" y2="30" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
        <circle cx="12" cy="10" r="3.5" fill="rgba(255,255,255,0.3)" />
      </>}
    </svg>
  );
}

// ── Star (July) ───────────────────────────────────────────────────────────────
export function Star({ filled, fillColor, accent, size = 44 }) {
  const col = filled ? fillColor : (accent || "#C05050");
  const shadowCol = resolveMoodColor(col);
  const pts = [];
  for (let i = 0; i < 5; i++) {
    const ao = (i * 4 * Math.PI) / 5 - Math.PI / 2;
    const ai = ((i * 4 + 2) * Math.PI) / 5 - Math.PI / 2;
    pts.push(`${20 + 16 * Math.cos(ao)},${20 + 16 * Math.sin(ao)}`);
    pts.push(`${20 + 6.5 * Math.cos(ai)},${20 + 6.5 * Math.sin(ai)}`);
  }
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" style={{ display: "block", filter: filled ? `drop-shadow(0 2px 5px ${shadowCol}70)` : "none", transition: "filter 0.3s" }}>
      <polygon points={pts.join(" ")} style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" strokeLinejoin="round" opacity={filled ? 0.9 : 0.42} />
    </svg>
  );
}

// ── Sun (August) ──────────────────────────────────────────────────────────────
export function Sun({ filled, fillColor, accent, size = 44 }) {
  const col = filled ? fillColor : (accent || "#C09828");
  const shadowCol = resolveMoodColor(col);
  const op = filled ? 0.9 : 0.42;
  const rays = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    rays.push(<line key={i} x1={20 + 11 * Math.cos(a)} y1={20 + 11 * Math.sin(a)} x2={20 + 18 * Math.cos(a)} y2={20 + 18 * Math.sin(a)} style={{ stroke: col }} strokeWidth="2.5" strokeLinecap="round" opacity={op} />);
  }
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" style={{ display: "block", filter: filled ? `drop-shadow(0 2px 5px ${shadowCol}70)` : "none", transition: "filter 0.3s" }}>
      {rays}
      <circle cx="20" cy="20" r="9" style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" opacity={op} />
    </svg>
  );
}

// ── MapleLeaf (September) ─────────────────────────────────────────────────────
export function MapleLeaf({ filled, fillColor, accent, size = 44 }) {
  const col = filled ? fillColor : (accent || "#4EA8BA");
  const shadowCol = resolveMoodColor(col);
  const op = filled ? 0.9 : 0.42;
  const path = "M22,3 L25,10 L31,7 L29,14 L37,14 L32,21 L39,25 L33,27 L36,35 L27,30 L25,44 L22,46 L19,44 L17,30 L8,35 L11,27 L5,25 L12,21 L7,14 L15,14 L13,7 L19,10 Z";
  return (
    <svg width={size} height={size * 1.1} viewBox="0 0 44 50" style={{ display: "block", filter: filled ? `drop-shadow(0 2px 5px ${shadowCol}70)` : "none", transition: "filter 0.3s" }}>
      <g transform="rotate(180, 22, 25)">
        <path d={path} style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" strokeLinejoin="round" opacity={op} />
        <line x1="22" y1="46" x2="22" y2="50" style={{ stroke: col }} strokeWidth="2.2" strokeLinecap="round" opacity={op} />
        {filled && <>
          <line x1="22" y1="40" x2="22" y2="10" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
          <line x1="22" y1="28" x2="33" y2="20" stroke="rgba(255,255,255,0.15)" strokeWidth="0.8" />
          <line x1="22" y1="28" x2="11" y2="20" stroke="rgba(255,255,255,0.15)" strokeWidth="0.8" />
        </>}
      </g>
    </svg>
  );
}

// ── Pumpkin (October) ─────────────────────────────────────────────────────────
export function Pumpkin({ filled, fillColor, accent, size = 44 }) {
  const col = filled ? fillColor : (accent || "#C07838");
  const shadowCol = resolveMoodColor(col);
  const stemCol = filled ? "#5A7A30" : col;
  const op = filled ? 0.9 : 0.42;
  return (
    <svg width={size} height={size * 1.05} viewBox="0 0 44 46" style={{ display: "block", filter: filled ? `drop-shadow(0 2px 5px ${shadowCol}70)` : "none", transition: "filter 0.3s" }}>
      <path d="M22 9 Q23 4 27 3 Q30 2 29 5" style={{ stroke: stemCol }} strokeWidth="2.5" fill="none" strokeLinecap="round" opacity={op} />
      <ellipse cx="15" cy="28" rx="10" ry="14" style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" opacity={filled ? 0.75 : op} />
      <ellipse cx="29" cy="28" rx="10" ry="14" style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" opacity={filled ? 0.75 : op} />
      <ellipse cx="22" cy="27" rx="12" ry="16" style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" opacity={op} />
      {filled && <>
        <path d="M22 11 Q16 20 16 27 Q16 35 22 42" stroke="rgba(255,255,255,0.22)" strokeWidth="1.4" fill="none" />
        <path d="M22 11 Q28 20 28 27 Q28 35 22 42" stroke="rgba(255,255,255,0.22)" strokeWidth="1.4" fill="none" />
      </>}
    </svg>
  );
}

// ── Tree (November) ───────────────────────────────────────────────────────────
export function Tree({ filled, fillColor, accent, size = 44 }) {
  const col = filled ? fillColor : (accent || "#688050");
  const shadowCol = resolveMoodColor(col);
  const op = filled ? 0.9 : 0.42;
  return (
    <svg width={size} height={size * 1.05} viewBox="0 0 44 46" style={{ display: "block", filter: filled ? `drop-shadow(0 2px 5px ${shadowCol}70)` : "none", transition: "filter 0.3s" }}>
      <polygon points="22,16 3,36 41,36" style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" strokeLinejoin="round" opacity={op} />
      <polygon points="22,8 7,27 37,27" style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" strokeLinejoin="round" opacity={filled ? 0.82 : op} />
      <polygon points="22,2 12,18 32,18" style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" strokeLinejoin="round" opacity={filled ? 0.68 : op} />
      <rect x="18" y="36" width="8" height="8" rx="2" style={{ fill: filled ? "rgba(130,85,45,0.85)" : col, stroke: filled ? "none" : col }} strokeWidth="1.5" opacity={op} />
    </svg>
  );
}

// ── GingerbreadMan (December) ─────────────────────────────────────────────────
export function GingerbreadMan({ filled, fillColor, accent, size = 44 }) {
  const col = filled ? fillColor : (accent || "#C84040");
  const shadowCol = resolveMoodColor(col);
  const op = filled ? 0.9 : 0.42;
  const sp = {
    style: { fill: filled ? col : "none", stroke: filled ? "none" : col },
    strokeWidth: "1.8", strokeLinejoin: "round", strokeLinecap: "round", opacity: op,
  };
  return (
    <svg width={size} height={size * 1.18} viewBox="0 0 44 54" style={{ display: "block", filter: filled ? `drop-shadow(0 2px 5px ${shadowCol}70)` : "none", transition: "filter 0.3s" }}>
      <circle cx="22" cy="10" r="9" {...sp} />
      <path d="M14 19 Q10 25 11 34 Q12 42 18 45 Q22 47 22 47 Q22 47 26 45 Q32 42 33 34 Q34 25 30 19 Q27 17 22 17 Q17 17 14 19 Z" {...sp} />
      <path d="M15 23 Q6 20 4 27 Q5 30 10 29 L15 26" {...sp} />
      <path d="M29 23 Q38 20 40 27 Q39 30 34 29 L29 26" {...sp} />
      <path d="M18 45 Q15 48 13 52 Q16 53 19 51 L21 47" {...sp} />
      <path d="M26 45 Q29 48 31 52 Q28 53 25 51 L23 47" {...sp} />
      {filled && <>
        <circle cx="22" cy="26" r="1.5" fill="rgba(255,255,255,0.45)" />
        <circle cx="22" cy="33" r="1.5" fill="rgba(255,255,255,0.45)" />
        <circle cx="22" cy="40" r="1.5" fill="rgba(255,255,255,0.45)" />
      </>}
    </svg>
  );
}

// ── SHAPES lookup map ─────────────────────────────────────────────────────────
export const SHAPES = {
  snowflake:   Snowflake,
  heart:       Heart,
  clover:      Clover,
  raindrop:    Raindrop,
  tulip:       Tulip,
  icecream:    IceCream,
  star:        Star,
  sun:         Sun,
  mapleleaf:   MapleLeaf,
  pumpkin:     Pumpkin,
  tree:        Tree,
  gingerbread: GingerbreadMan,
};
