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
