import "./stickers.css";
import { resolveMoodColor } from "./resolveMoodColor.js";

// ── Sticker shapes (Guide 08b) ────────────────────────────────────────────────
// Every *.svg in src/assets/shapes/ becomes a shape whose key is the file name.
// Art contract: see src/assets/shapes/README.md (zone-1/2/3 = mood colours).
// The SVGs are first-party files bundled at build time (?raw) — never user input.
const files = import.meta.glob("../../assets/shapes/*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
});

// Per-sticker options chosen in the Guide 08b prototype. Everything else is global.
//   glow        — soft coloured drop-shadow when filled
//   tintExtras  — colour the #extras shapes (stem, handle, trunk…) with mood 1
const DEFAULT_OPTIONS = { glow: false, tintExtras: true };
export const STICKER_OPTIONS = {
  "christmas-tree":   { glow: true },
  ghost:              { glow: true, tintExtras: false },
  "watermelon-slice": { glow: true, tintExtras: false },
  rainbow:            { tintExtras: false },
  snowman:            { tintExtras: false },
};

export const STICKER_SIZE = 45;
const EMPTY_OPACITY = 0.53;
const EMPTY_SATURATION = 0.33;

// The files use ids ("zone-1", "fills", …) that would collide when the markup is
// inlined once per grid cell. Turn the structural ids into classes, drop the rest.
export function prepareSvg(raw) {
  return raw
    .replace(/<title>[^<]*<\/title>/, "")
    .replace(/id="(fills|extras|details)"/g, 'class="$1"')
    .replace(/id="zone-(\d)"/g, 'class="z$1"')
    .replace(/\s+id="[^"]*"/g, "")
    .replace(/<svg /, '<svg aria-hidden="true" focusable="false" ');
}

// 1 mood colours all three zones; 2 moods: zone 1, then zones 2+3 together; 3: one each.
export function zoneColors(colors) {
  const c = colors.filter(Boolean);
  if (c.length >= 3) return c.slice(0, 3);
  if (c.length === 2) return [c[0], c[1], c[1]];
  if (c.length === 1) return [c[0], c[0], c[0]];
  return [];
}

function makeSticker(key, raw) {
  const markup = { __html: prepareSvg(raw) };
  const { glow, tintExtras } = { ...DEFAULT_OPTIONS, ...STICKER_OPTIONS[key] };

  // Same prop API as the classic shapes, plus `fillColors` (one colour per mood).
  function Sticker({ filled, fillColor, fillColors, accent, size = STICKER_SIZE }) {
    const zones = filled
      ? zoneColors((fillColors?.length ? fillColors : [fillColor]).map(resolveMoodColor))
      : [];
    const isFilled = zones.length > 0;

    const style = { width: size, height: size, transition: "filter 0.3s" };
    if (isFilled) {
      zones.forEach((c, i) => { style[`--st-c${i + 1}`] = c; });
      style["--st-ink"] = "var(--vt-sticker-ink)";
      style.filter = glow ? `drop-shadow(0 2px 5px ${zones[0]}70)` : "none";
    } else {
      style["--st-ink"] = accent || "var(--vt-accent)";
      style.opacity = EMPTY_OPACITY;
      style.filter = `saturate(${EMPTY_SATURATION})`;
    }

    return (
      <div
        className={`vt-sticker ${isFilled ? "is-filled" : "is-empty"}${tintExtras ? " tint-extras" : ""}`}
        style={style}
        dangerouslySetInnerHTML={markup}
      />
    );
  }
  Sticker.displayName = `Sticker(${key})`;
  Sticker.defaultSize = STICKER_SIZE;
  return Sticker;
}

export const STICKERS = Object.fromEntries(
  Object.entries(files)
    .map(([path, raw]) => [path.split("/").pop().replace(/\.svg$/, ""), raw])
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, raw]) => [key, makeSticker(key, raw)])
);
