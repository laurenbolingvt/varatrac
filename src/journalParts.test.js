import { describe, it, expect } from "vitest";
import {
  normalizeWord, normalizeSentence, normalizeJoys, hasJournal, journalDots, joinJoys,
  WORD_MAX, SENTENCE_MAX, JOY_MAX, JOY_ITEM_MAX,
} from "./journalParts.js";

// A string is valid UTF-16 if it has no lone surrogate halves (Postgres rejects those).
const wellFormed = s => !/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(s);

describe("normalizeWord", () => {
  it("removes spaces, tabs and newlines — inside and around", () => {
    expect(normalizeWord("  Stea dy\t\n")).toBe("Steady");
  });
  it("keeps hyphens and apostrophes", () => {
    expect(normalizeWord("Half-asleep")).toBe("Half-asleep");
  });
  it("cuts at 24 characters", () => {
    expect(normalizeWord("a".repeat(40))).toHaveLength(WORD_MAX);
  });
  it("never splits an emoji at the boundary", () => {
    const out = normalizeWord("a".repeat(23) + "😀😀");
    expect(Array.from(out)).toHaveLength(WORD_MAX);
    expect(wellFormed(out)).toBe(true);
  });
  it("treats null / undefined as empty", () => {
    expect(normalizeWord(null)).toBe("");
    expect(normalizeWord(undefined)).toBe("");
  });
});

describe("normalizeSentence", () => {
  it("turns line breaks into single spaces and trims", () => {
    expect(normalizeSentence("  one\n\ntwo\r\nthree  ")).toBe("one two three");
  });
  it("cuts at 200 code points without splitting an emoji", () => {
    const out = normalizeSentence("x".repeat(199) + "😀😀😀");
    expect(Array.from(out)).toHaveLength(SENTENCE_MAX);
    expect(wellFormed(out)).toBe(true);
  });
  it("leaves a normal sentence alone", () => {
    expect(normalizeSentence("A quiet, useful day.")).toBe("A quiet, useful day.");
  });
});

describe("normalizeJoys", () => {
  it("drops blanks, trims and collapses inner whitespace", () => {
    expect(normalizeJoys(["  tea ", "", "   ", "the  good   bread"])).toEqual(["tea", "the good bread"]);
  });
  it("keeps order and doesn't collapse gaps between filled rows", () => {
    expect(normalizeJoys(["a", "", "c"])).toEqual(["a", "c"]);
  });
  it("caps the list at 5 and each item at 120 characters", () => {
    expect(normalizeJoys(["1", "2", "3", "4", "5", "6", "7"])).toHaveLength(JOY_MAX);
    expect(Array.from(normalizeJoys(["y".repeat(300)])[0])).toHaveLength(JOY_ITEM_MAX);
  });
  it("treats anything that isn't an array as empty", () => {
    expect(normalizeJoys(null)).toEqual([]);
    expect(normalizeJoys("tea")).toEqual([]);
  });
});

describe("hasJournal", () => {
  it("counts each part alone — including a single joy", () => {
    expect(hasJournal({ word: "Steady" })).toBe(true);
    expect(hasJournal({ sentence: "A line." })).toBe(true);
    expect(hasJournal({ joys: ["tea"] })).toBe(true);
    expect(hasJournal({ text: "free" })).toBe(true);
  });
  it("is false for empty and whitespace-only", () => {
    expect(hasJournal({})).toBe(false);
    expect(hasJournal()).toBe(false);
    expect(hasJournal({ word: "", sentence: "", joys: [], text: "  \n " })).toBe(false);
  });
});

describe("journalDots", () => {
  it("lights the joy dot at three, not before", () => {
    expect(journalDots({ joys: ["a", "b"] })[2]).toBe(false);
    expect(journalDots({ joys: ["a", "b", "c"] })[2]).toBe(true);
  });
  it("is [word, sentence, joys, free write]", () => {
    expect(journalDots({ word: "w", text: "t" })).toEqual([true, false, false, true]);
    expect(journalDots({})).toEqual([false, false, false, false]);
  });
});

describe("joinJoys", () => {
  it("joins with ' | ' (joys are free text and may hold semicolons)", () => {
    expect(joinJoys(["Soup; hot", "Dogs"])).toBe("Soup; hot | Dogs");
  });
  it("is empty for null / non-arrays", () => {
    expect(joinJoys(null)).toBe("");
    expect(joinJoys([])).toBe("");
  });
});
