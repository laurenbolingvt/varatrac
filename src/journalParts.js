// Pure helpers for the structured journal (Guide 12): one word, one sentence,
// a joy list and the free write. No React, no Supabase — everything that cleans
// or classifies user input lives here so the hook, the UI and the exports agree.

export const WORD_MAX = 24;
export const SENTENCE_MAX = 200;
export const JOY_MAX = 5;
export const JOY_ITEM_MAX = 120;
export const JOY_TARGET = 3;      // the joy dot lights (and the hint turns ✓) at three

// Cut by code points, never UTF-16 units: "😀".length is 2 but Postgres
// char_length counts 1, and .slice() can split an emoji in half — Postgres
// rejects the lone surrogate with an "invalid Unicode" error.
const cut = (s, n) => Array.from(s).slice(0, n).join("");

export const normalizeWord = s => cut(String(s ?? "").replace(/\s+/g, ""), WORD_MAX);

export const normalizeSentence = s =>
  cut(String(s ?? "").replace(/\s*[\r\n]+\s*/g, " ").trim(), SENTENCE_MAX);

export const normalizeJoys = arr =>
  (Array.isArray(arr) ? arr : [])
    .map(x => cut(String(x ?? "").replace(/\s+/g, " ").trim(), JOY_ITEM_MAX))
    .filter(Boolean)
    .slice(0, JOY_MAX);

// Any content at all → the day shows as an entry and is exported. (A day with
// one or two joys still counts; only the joy *dot* waits for three.)
export const hasJournal = ({ word, sentence, joys, text } = {}) =>
  !!word || !!sentence || (joys?.length ?? 0) > 0 || !!text?.trim();

// The four dots on a calendar cell / entry header: word, sentence, 3+ joys, free write.
export const journalDots = ({ word, sentence, joys, text } = {}) =>
  [!!word, !!sentence, (joys?.length ?? 0) >= JOY_TARGET, !!text?.trim()];

// " | " rather than "; " because joys are free text and may contain semicolons.
export const joinJoys = joys => (Array.isArray(joys) ? joys : []).join(" | ");
