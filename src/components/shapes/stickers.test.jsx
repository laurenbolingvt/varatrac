// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import fs from "node:fs";
import path from "node:path";
import { SHAPES, CLASSIC_KEYS, STICKER_KEYS, shapeLabel } from "./index.jsx";
import { prepareSvg, zoneColors, STICKERS } from "./stickers.jsx";

const dir = path.resolve(__dirname, "../../assets/shapes");
const svgFiles = fs.readdirSync(dir).filter(f => f.endsWith(".svg"));

describe("zoneColors", () => {
  it("maps 0-3 moods onto the three zones", () => {
    expect(zoneColors([])).toEqual([]);
    expect(zoneColors(["a"])).toEqual(["a", "a", "a"]);
    expect(zoneColors(["a", "b"])).toEqual(["a", "b", "b"]);
    expect(zoneColors(["a", "b", "c"])).toEqual(["a", "b", "c"]);
    expect(zoneColors(["a", "b", "c", "d"])).toEqual(["a", "b", "c"]);
  });
  it("ignores missing colours", () => {
    expect(zoneColors([undefined, "a"])).toEqual(["a", "a", "a"]);
  });
});

describe("sticker art files", () => {
  it("every svg is registered under its file name", () => {
    expect(STICKER_KEYS).toEqual(svgFiles.map(f => f.replace(".svg", "")).sort());
    expect(STICKER_KEYS.length).toBeGreaterThan(0);
  });

  it.each(svgFiles)("%s follows the sticker contract and is inert", file => {
    const raw = fs.readFileSync(path.join(dir, file), "utf8");
    expect(raw).toContain('viewBox="0 0 120 120"');
    for (const z of [1, 2, 3]) expect(raw).toContain(`id="zone-${z}"`);
    expect(raw).not.toMatch(/<script|<foreignObject|<image|<style|href=|\son[a-z]+=|url\(|data:/i);
    const out = prepareSvg(raw);
    expect(out).not.toMatch(/\sid="/);         // ids would collide when inlined per cell
    expect(out).toMatch(/class="z1"/);
    expect(out).toMatch(/class="fills"/);
  });
});

describe("registry", () => {
  it("the sticker pumpkin replaces the classic one; other classics survive", () => {
    expect(SHAPES.pumpkin).toBe(STICKERS.pumpkin);
    expect(CLASSIC_KEYS).not.toContain("pumpkin");
    expect(CLASSIC_KEYS).toContain("snowflake");
    expect(SHAPES.snowflake).toBeDefined();
  });
  it("every month's default shape still resolves", async () => {
    const { MONTH_DATA } = await import("../../constants.js");
    for (const m of MONTH_DATA) expect(SHAPES[m.shape], m.name).toBeDefined();
  });
  it("labels", () => {
    expect(shapeLabel("icecream")).toBe("ice cream");
    expect(shapeLabel("hot-cocoa-mug")).toBe("hot cocoa mug");
  });
});

describe("Sticker rendering", () => {
  const Pumpkin = SHAPES.pumpkin;
  const root = c => c.querySelector(".vt-sticker");

  it("empty: faint, desaturated, inked with the month accent", () => {
    const { container } = render(<Pumpkin filled={false} accent="#C07838" />);
    const el = root(container);
    expect(el.className).toContain("is-empty");
    expect(el.style.opacity).toBe("0.53");
    expect(el.style.filter).toContain("saturate(0.33)");
    expect(el.style.getPropertyValue("--st-ink")).toBe("#C07838");
  });

  it("filled with 2 moods: zone 1 = mood 1, zones 2+3 = mood 2", () => {
    const { container } = render(<Pumpkin filled fillColor="#111111" fillColors={["#AA0000", "#00BB00"]} accent="#C07838" />);
    const el = root(container);
    expect(el.className).toContain("is-filled");
    expect(el.style.getPropertyValue("--st-c1")).toBe("#AA0000");
    expect(el.style.getPropertyValue("--st-c2")).toBe("#00BB00");
    expect(el.style.getPropertyValue("--st-c3")).toBe("#00BB00");
    expect(el.style.getPropertyValue("--st-ink")).toBe("var(--vt-sticker-ink)");
  });

  it("falls back to fillColor when no fillColors are given", () => {
    const { container } = render(<Pumpkin filled fillColor="#123456" accent="#C07838" />);
    expect(root(container).style.getPropertyValue("--st-c3")).toBe("#123456");
  });

  it("glow and tint follow the per-sticker options", () => {
    const g = render(<SHAPES.ghost filled fillColor="#123456" />);
    expect(root(g.container).style.filter).toContain("drop-shadow");
    expect(root(g.container).className).not.toContain("tint-extras");
    const m = render(<SHAPES.mitten filled fillColor="#123456" />);
    expect(root(m.container).style.filter).toBe("none");
    expect(root(m.container).className).toContain("tint-extras");
  });
});
