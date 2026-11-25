// Regression test for Guide 11: `var(--vt-…)` with no definition does not
// error — it silently renders transparent/inherited. `--vt-surface` and
// `--vt-bg` were used in WeatherTab/JournalTab for months before anyone saw it.
// Every token referenced via var() under src/ (and index.html) must be defined
// in tokens.css.
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(__dirname, "..");

function walk(dir) {
  return readdirSync(dir).flatMap(name => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return walk(p);
    return /\.(jsx?|css)$/.test(name) && !/\.test\./.test(name) ? [p] : [];
  });
}

const tokensCss = readFileSync(join(ROOT, "src/tokens.css"), "utf8");
const defined = new Set([...tokensCss.matchAll(/(--vt-[a-z0-9-]+)\s*:/g)].map(m => m[1]));

// Set at runtime rather than in tokens.css. Keep this list short.
const RUNTIME = new Set([]);

describe("design tokens", () => {
  it("defines every --vt-* custom property that is read with var()", () => {
    const files = [...walk(join(ROOT, "src")), join(ROOT, "index.html")];
    const undefinedUses = [];
    for (const file of files) {
      if (file.endsWith("tokens.css")) continue;
      const text = readFileSync(file, "utf8");
      for (const m of text.matchAll(/var\(\s*(--vt-[a-z0-9-]+)/g)) {
        if (!defined.has(m[1]) && !RUNTIME.has(m[1])) {
          undefinedUses.push(`${file.replace(ROOT + "/", "")}: ${m[1]}`);
        }
      }
    }
    expect([...new Set(undefinedUses)]).toEqual([]);
  });

  it("defines every dark-mode override that light mode defines (no one-sided tokens)", () => {
    const [light, dark = ""] = tokensCss.split("@media (prefers-color-scheme: dark)");
    const lightNames = new Set([...light.matchAll(/(--vt-[a-z0-9-]+)\s*:/g)].map(m => m[1]));
    const darkNames = new Set([...dark.matchAll(/(--vt-[a-z0-9-]+)\s*:/g)].map(m => m[1]));
    // Tokens that are deliberately the same in both modes.
    const SAME_IN_BOTH = new Set([
      "--vt-border-strong", "--vt-accent", "--vt-accent-text", "--vt-accent-soft",
      "--vt-radius-sm", "--vt-radius-md", "--vt-radius-lg", "--vt-radius-xl",
      "--vt-sticker-ink", "--vt-journal-margin",
      "--vt-mood-joy", "--vt-mood-calm", "--vt-mood-anxious",
    ]);
    const missing = [...lightNames].filter(n => !darkNames.has(n) && !SAME_IN_BOTH.has(n));
    expect(missing).toEqual([]);
  });
});
