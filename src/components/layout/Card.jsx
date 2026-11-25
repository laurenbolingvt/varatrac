// The shared card surface (Guide 11): hairline border, soft month-tinted shadow.
export default function Card({ accent, style, children, ...rest }) {
  return (
    <div {...rest} style={{
      background: "var(--vt-surface)",
      border: "1px solid color-mix(in srgb, var(--vt-border) 70%, transparent)",
      borderRadius: "var(--vt-radius-lg)",
      padding: "14px", marginBottom: "14px",
      boxShadow: `0 1px 2px rgba(0,0,0,0.04), 0 6px 20px color-mix(in srgb, ${accent || "var(--vt-accent)"} 8%, transparent)`,
      ...style,
    }}>{children}</div>
  );
}
