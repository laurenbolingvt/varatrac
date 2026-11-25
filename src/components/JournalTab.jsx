import { useState, useEffect, useRef } from "react";
import { resolveMoodColor } from "./shapes/index.jsx";
import ExportSheet from "./ExportSheet.jsx";
import {
  JOY_MAX, JOY_TARGET, SENTENCE_MAX, WORD_MAX,
  normalizeJoys, hasJournal, journalDots,
} from "../journalParts.js";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const RED = "#C05050";                       // same constant ExportSheet uses
const SAVE_DELAY = 800;                      // ms of quiet before a part autosaves
const JOY_PLACEHOLDERS = ["Something small…", "Someone, somewhere…", "A moment you'd keep…", "Anything else?", "One more?"];

// Month-coloured text needs the weight token (raw month.text is 1.3–2.3:1 on dark).
const monthText = month => `color-mix(in srgb, ${month.text} var(--vt-month-text-weight), var(--vt-text-primary))`;
// A joy list always shows at least three lines (blank ones are UI-only and dropped on save).
const padJoys = joys => { const r = [...(joys || [])].slice(0, JOY_MAX); while (r.length < JOY_TARGET) r.push(""); return r; };
const charCount = s => Array.from(s).length;
// The 30px word in the month accent: 2.5–2.9:1 on the light page for March/June/Aug/Sep, so mix
// 30% toward the text colour → ≥3.9:1 light and ≥5:1 dark for all twelve months (≥3:1 is the large-text bar).
const wordColor = month => `color-mix(in srgb, ${month.accent} 70%, var(--vt-text-primary))`;

function SectionLabel({ title, hint, hintColor }) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: "6px" }}>
      <b style={{ fontSize: "10.5px", letterSpacing: "0.14em", textTransform: "uppercase", color: "var(--vt-text-secondary)", fontWeight: 600 }}>{title}</b>
      <span style={{ fontSize: "10.5px", color: hintColor || "var(--vt-text-tertiary)" }}>{hint}</span>
    </div>
  );
}

// ── JournalEntry ──────────────────────────────────────────────────────────────
// Full-screen overlay for one day: one word, one sentence, a joy list (3–5) and
// the free write. Every part autosaves on its own, through its own column
// (onSavePart("word" | "sentence" | "joys", value) / onSave(text) for free write).
function JournalEntry({
  day, monthIdx, year, month, text, onSave, onBack, moodData, habitData, userMoods, userHabits, dayData, onOpenWeather,
  word = "", sentence = "", joys = [], onSavePart = () => {},
}) {
  const [wordVal, setWordVal] = useState(word || "");
  const [sentVal, setSentVal] = useState(sentence || "");
  const [joyRows, setJoyRows] = useState(() => padJoys(joys));
  const [freeVal, setFreeVal] = useState(text || "");
  const [wordHint, setWordHint] = useState(false);
  const [status,   setStatus]   = useState("");          // "" | "saving" | "saved" | "error"

  const wordRef = useRef(null), sentRef = useRef(null), freeRef = useRef(null);
  const joyRefs = useRef([]);
  const focusJoy = useRef(null);

  // ── autosave: one debounce + one pending value per part ───────────────────
  // Pending = typed but not yet sent. Everything pending is flushed on unmount so
  // closing the overlay by any route (sign-out, tab switch…) doesn't drop an edit.
  const timers  = useRef({});
  const pending = useRef({});
  const inflight = useRef(0);
  const failedParts = useRef(new Set());
  const mounted = useRef(true);
  const saveFns = useRef({});
  saveFns.current = { onSave, onSavePart };

  function send(part) {
    clearTimeout(timers.current[part]); delete timers.current[part];
    if (!(part in pending.current)) return;
    const value = pending.current[part]; delete pending.current[part];
    const { onSave: saveText, onSavePart: savePart } = saveFns.current;
    inflight.current += 1;
    Promise.resolve(part === "text" ? saveText(value) : savePart(part, value))
      .then(res => { res?.error ? failedParts.current.add(part) : failedParts.current.delete(part); },
            () => { failedParts.current.add(part); })
      .then(() => {
        inflight.current -= 1;
        if (mounted.current && inflight.current === 0) setStatus(failedParts.current.size ? "error" : "saved");
      });
  }
  function queue(part, value) {
    pending.current[part] = value;
    setStatus("saving");
    clearTimeout(timers.current[part]);
    timers.current[part] = setTimeout(() => send(part), SAVE_DELAY);
  }
  const flushAll = () => Object.keys(pending.current).forEach(send);
  const flushRef = useRef(flushAll); flushRef.current = flushAll;

  useEffect(() => {
    mounted.current = true;
    // Only auto-focus the word when there's nothing there yet — don't pop the
    // keyboard over an entry the user opened to read.
    const t = setTimeout(() => { if (!word && !sentence) wordRef.current?.focus(); }, 280);
    return () => { clearTimeout(t); mounted.current = false; flushRef.current(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // After "+ Add another" / Enter on the last joy, focus the new row once it exists.
  useEffect(() => {
    if (focusJoy.current != null) { joyRefs.current[focusJoy.current]?.focus(); focusJoy.current = null; }
  }, [joyRows.length]);

  // ── handlers ──────────────────────────────────────────────────────────────
  function onWord(e) {
    const raw = e.target.value, clean = raw.replace(/\s+/g, "");
    setWordHint(clean !== raw);
    setWordVal(clean);
    queue("word", clean);
  }
  function onSentence(e) {
    const v = e.target.value.replace(/[\r\n]+/g, " ");
    setSentVal(v);
    queue("sentence", v);
  }
  function onSentenceKey(e) {
    if (e.key === "Enter") { e.preventDefault(); joyRefs.current[0]?.focus(); }
  }
  function setJoy(i, v) {
    const next = joyRows.map((r, k) => (k === i ? v : r));
    setJoyRows(next); queue("joys", next);
  }
  function removeJoy(i) {
    const next = joyRows.filter((_, k) => k !== i);
    setJoyRows(next); queue("joys", next);
  }
  function addJoy() {
    if (joyRows.length >= JOY_MAX) return;
    focusJoy.current = joyRows.length;
    setJoyRows([...joyRows, ""]);
  }
  function onJoyKey(e, i) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (i < joyRows.length - 1) joyRefs.current[i + 1]?.focus();
    else if (joyRows.length < JOY_MAX && joyRows[i].trim()) addJoy();
    else freeRef.current?.focus();
  }
  function onFree(e) {
    const v = e.target.value;
    setFreeVal(v);
    queue("text", v);
  }
  function done() { flushAll(); onBack(); }

  // ── derived ───────────────────────────────────────────────────────────────
  // Resolve mood objects for this day using userMoods (not the old MOODS constant)
  const dayMoods   = (moodData[day] || []).map(id => userMoods.find(m => m.mood_id === id)).filter(Boolean);
  const habitCount = (habitData[day] || []).length;
  const trimmedFree = freeVal.trim();
  const wordCount  = trimmedFree === "" ? 0 : trimmedFree.split(/\s+/).length;
  const joyFilled  = normalizeJoys(joyRows).length;
  const dots       = journalDots({ word: wordVal, sentence: sentVal.trim(), joys: normalizeJoys(joyRows), text: freeVal });
  const sentLen    = charCount(sentVal);
  const lineHeight = 32;
  const weatherReportData = dayData?.weather_report;
  const weatherText = typeof weatherReportData === "string"
    ? weatherReportData
    : weatherReportData?.report || null;
  // The Weather tab only exists for the current month, so only offer the jump there.
  const now = new Date();
  const canOpenWeather = !!onOpenWeather && year === now.getFullYear() && monthIdx === now.getMonth();

  // formatEntryDate needs year — passed as prop now (was broken in old file using module-scope var)
  function formatEntryDate() {
    return new Date(year, monthIdx, day).toLocaleDateString("en-US", {
      weekday: "long", month: "long", day: "numeric",
    });
  }

  const sec = { padding: "16px 28px 4px 72px", position: "relative", zIndex: 1 };
  const statusText = status === "saving" ? "Saving…" : status === "saved" ? "Saved ✓" : status === "error" ? "Not saved" : "";

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 100,
      background: `radial-gradient(ellipse at 20% 10%, color-mix(in srgb, ${month.bg} 18%, transparent), transparent 50%), var(--vt-journal-bg)`,
      display: "flex", flexDirection: "column",
      fontFamily: "'DM Sans', sans-serif",
      animation: "slideUp 0.22s cubic-bezier(0.34,1.2,0.64,1)",
    }}>
      <style>{`
        @keyframes slideUp { from { opacity:0; transform:translateY(18px); } to { opacity:1; transform:translateY(0); } }
        .journal-textarea::placeholder, .journal-field::placeholder { color: var(--vt-text-tertiary); opacity: 0.8; font-weight: 400; }
        .journal-textarea:focus, .journal-field:focus { outline: none; }
        .journal-field:focus { border-bottom-color: var(--jf-accent) !important; }
        @media (prefers-reduced-motion: reduce) { .journal-anim { animation: none !important; } }
      `}</style>

      {/* Header bar */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "14px 20px 10px",
        borderBottom: "1px solid var(--vt-border)",
        background: "var(--vt-journal-bg)",
        backdropFilter: "blur(10px)", flexShrink: 0,
      }}>
        <button onClick={done} style={{ display: "flex", alignItems: "center", gap: "6px", border: "none", background: "transparent", cursor: "pointer", color: month.accent, fontFamily: "'DM Sans', sans-serif", fontSize: "14px", fontWeight: "500", padding: "4px 0" }}>
          <span style={{ fontSize: "18px", lineHeight: 1 }}>‹</span>{month.name}
        </button>
        <span role="status" aria-live="polite" style={{ fontSize: "11px", color: status === "error" ? RED : "var(--vt-text-tertiary)", letterSpacing: "0.3px" }}>
          {statusText}
        </span>
        <button onClick={done} style={{ border: "none", background: month.accent, color: "#fff", borderRadius: "12px", padding: "6px 14px", cursor: "pointer", fontFamily: "'DM Sans', sans-serif", fontSize: "12px", fontWeight: "500" }}>
          Done
        </button>
      </div>

      {/* Mood/habit strip */}
      {(dayMoods.length > 0 || habitCount > 0) && (
        <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 22px", background: `${month.accent}0C`, borderBottom: "1px solid var(--vt-border)", flexShrink: 0, flexWrap: "wrap" }}>
          {dayMoods.length > 0 && (
            <div style={{ display: "flex", gap: "5px", alignItems: "center" }}>
              <span style={{ fontSize: "10px", color: "var(--vt-text-tertiary)", textTransform: "uppercase", letterSpacing: "0.4px" }}>Feeling</span>
              {dayMoods.map(m => {
                const resolvedColor = resolveMoodColor(m.color);
                return (
                  <span key={m.mood_id} style={{ fontSize: "11px", padding: "2px 8px", borderRadius: "10px", background: `${resolvedColor}25`, color: resolvedColor, fontWeight: "500", border: `1px solid ${resolvedColor}40` }}>
                    {m.name}
                  </span>
                );
              })}
            </div>
          )}
          {habitCount > 0 && (
            <span style={{ fontSize: "11px", color: "var(--vt-text-tertiary)", marginLeft: "auto" }}>
              {habitCount}/{userHabits.length} habits ✓
            </span>
          )}
        </div>
      )}

      {/* Weather strip */}
      {weatherText && (
        <div style={{
          padding: "16px 20px", flexShrink: 0,
          background: "var(--vt-surface)", borderBottom: "1px solid var(--vt-border)",
          borderTop: "1px solid var(--vt-border)",
        }}>
          <div style={{
            display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6,
          }}>
            <span style={{
              fontSize: "10px", letterSpacing: "0.18em", textTransform: "uppercase",
              color: "var(--vt-text-secondary)",
            }}>
              Internal Weather
            </span>
            {canOpenWeather && (
              <button onClick={onOpenWeather} style={{
                border: "none", background: "transparent", padding: 0, cursor: "pointer",
                fontFamily: "'DM Sans', sans-serif", fontSize: "11px", color: "var(--vt-accent)",
              }}>
                View in Weather →
              </button>
            )}
          </div>
          <div style={{
            fontFamily: "'Lora', serif", fontStyle: "italic",
            fontSize: 14, color: "var(--vt-text-secondary)", lineHeight: 1.7,
            whiteSpace: "pre-wrap",
          }}>
            {weatherText}
          </div>
        </div>
      )}

      {/* Notebook page */}
      <div style={{ flex: 1, overflowY: "auto", position: "relative", "--jf-accent": month.accent }}>
        <div style={{ maxWidth: "680px", margin: "0 auto", padding: "0 0 120px", position: "relative" }}>
          {/* Margin line only — runs full height */}
          <div style={{ position: "absolute", top: 0, bottom: 0, left: "54px", width: "1.5px", background: "var(--vt-journal-margin)", opacity: 0.55, pointerEvents: "none" }} />

          {/* Date header — no rules behind it */}
          <div style={{ padding: "28px 52px 6px 72px", fontFamily: "'Lora', serif", position: "relative", zIndex: 1 }}>
            <div style={{ fontSize: "11px", color: month.accent, letterSpacing: "0.8px", textTransform: "uppercase", marginBottom: "4px", opacity: 0.7 }}>{year}</div>
            <h2 style={{ fontSize: "28px", fontWeight: "600", color: monthText(month), margin: 0, lineHeight: 1.2 }}>{formatEntryDate()}</h2>
          </div>

          {/* Which parts are filled */}
          <div role="img" aria-label={`${dots.filter(Boolean).length} of 4 parts written`} style={{ display: "flex", alignItems: "center", gap: "6px", padding: "6px 28px 0 72px", position: "relative", zIndex: 1 }}>
            {dots.map((on, i) => (
              <span key={i} style={{ width: "8px", height: "8px", borderRadius: "50%", background: on ? month.accent : "var(--vt-bg-tertiary)", transition: "background 0.2s" }} />
            ))}
            <span style={{ marginLeft: "4px", fontSize: "11px", color: "var(--vt-text-tertiary)" }}>{dots.filter(Boolean).length} of 4</span>
          </div>

          {/* One word */}
          <div style={sec}>
            <SectionLabel title="One word" hint={wordHint ? "just one word — no spaces" : "for today"} hintColor={wordHint ? RED : undefined} />
            <input
              ref={wordRef} className="journal-field" aria-label="One word to describe the day"
              value={wordVal} onChange={onWord} maxLength={WORD_MAX} placeholder="e.g. Steady"
              autoComplete="off" autoCapitalize="words" autoCorrect="off" spellCheck={false} enterKeyHint="next"
              onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); sentRef.current?.focus(); } }}
              style={{
                width: "100%", boxSizing: "border-box", border: "none", borderBottom: "1.5px solid var(--vt-border)", background: "transparent",
                fontFamily: "'Lora', serif", fontSize: "30px", fontWeight: 600, lineHeight: 1.3, padding: "2px 0 4px", color: wordColor(month),
              }}
            />
          </div>

          {/* One sentence */}
          <div style={sec}>
            <SectionLabel title="One sentence" hint={`${sentLen} / ${SENTENCE_MAX}`} hintColor={sentLen >= SENTENCE_MAX - 20 ? RED : undefined} />
            <textarea
              ref={sentRef} className="journal-field" aria-label="One sentence about the day" rows={2}
              value={sentVal} onChange={onSentence} onKeyDown={onSentenceKey}
              maxLength={SENTENCE_MAX} placeholder="If today were a line in a book…"
              autoCapitalize="sentences" enterKeyHint="next"
              style={{
                display: "block", width: "100%", boxSizing: "border-box", border: "none", borderBottom: "1.5px solid var(--vt-border)", background: "transparent",
                resize: "none", fontFamily: "'Lora', serif", fontStyle: "italic", fontSize: "17px", lineHeight: 1.5, padding: "2px 0 6px",
                color: "var(--vt-journal-text)",
              }}
            />
          </div>

          {/* Joy list */}
          <div style={sec}>
            <SectionLabel
              title="Joy list"
              hint={joyFilled >= JOY_MAX ? "full list ✓" : joyFilled >= JOY_TARGET ? `${joyFilled} of ${JOY_MAX} ✓` : `${joyFilled} of ${JOY_TARGET} to start`}
              hintColor={joyFilled >= JOY_TARGET ? month.accent : undefined}
            />
            <p style={{ margin: "0 0 6px", fontFamily: "'Lora', serif", fontStyle: "italic", fontSize: "12.5px", lineHeight: 1.4, color: "var(--vt-text-tertiary)" }}>
              What brought you joy today? Three to five things, big or tiny.
            </p>
            <div role="group" aria-label="Joy list">
              {joyRows.map((v, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "2px" }}>
                  <span aria-hidden="true" style={{
                    width: "20px", height: "20px", borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center",
                    fontSize: "11px", fontWeight: 600,
                    background: v.trim() ? month.accent : `color-mix(in srgb, ${month.accent} 14%, transparent)`,
                    color: v.trim() ? "#fff" : month.accent,
                  }}>{i + 1}</span>
                  <input
                    ref={el => { joyRefs.current[i] = el; }} className="journal-field" aria-label={`Joy ${i + 1}`}
                    value={v} onChange={e => setJoy(i, e.target.value)} onKeyDown={e => onJoyKey(e, i)}
                    maxLength={120} placeholder={JOY_PLACEHOLDERS[i]} autoComplete="off" enterKeyHint="next"
                    style={{
                      flex: 1, minWidth: 0, border: "none", borderBottom: "1px solid var(--vt-journal-rule)", background: "transparent",
                      fontFamily: "'Lora', serif", fontSize: "16px", lineHeight: 1.4, padding: "7px 0", color: "var(--vt-journal-text)", // 16px: iOS zooms smaller inputs
                    }}
                  />
                  {i >= JOY_TARGET && (
                    <button type="button" aria-label={`Remove joy ${i + 1}`} onClick={() => removeJoy(i)}
                      style={{ border: "none", background: "none", cursor: "pointer", color: "var(--vt-text-tertiary)", fontSize: "18px", padding: "2px 4px" }}>×</button>
                  )}
                </div>
              ))}
            </div>
            {joyRows.length < JOY_MAX && (
              <button type="button" onClick={addJoy}
                style={{ margin: "6px 0 0 30px", border: "none", background: "none", cursor: "pointer", color: month.accent, fontFamily: "'DM Sans', sans-serif", fontSize: "12.5px", padding: "4px 0" }}>
                + Add another
              </button>
            )}
          </div>

          {/* Free write */}
          <div style={{ ...sec, paddingBottom: 0 }}>
            <SectionLabel title="Free write" hint={wordCount > 0 ? `${wordCount} word${wordCount !== 1 ? "s" : ""}` : ""} />
          </div>
          {/* Ruled area — starts exactly where the textarea starts */}
          <div style={{
            position: "relative",
            backgroundImage: `repeating-linear-gradient(var(--vt-journal-rule), var(--vt-journal-rule) 1px, transparent 1px, transparent ${lineHeight}px)`,
          }}>
            <textarea
              ref={freeRef}
              className="journal-textarea"
              aria-label="Free write"
              value={freeVal}
              onChange={onFree}
              placeholder="What's on your mind today?"
              style={{
                position: "relative", zIndex: 1,
                width: "100%", minHeight: "280px",
                padding: `0 48px 60px 72px`, boxSizing: "border-box",
                background: "transparent", border: "none", resize: "none",
                fontFamily: "'Lora', serif", fontSize: "16px",
                lineHeight: `${lineHeight}px`,
                color: "var(--vt-journal-text)", letterSpacing: "0.1px",
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

// ── OneLiners ─────────────────────────────────────────────────────────────────
// Read-only list of the shown month's sentences, newest first.
function OneLiners({ month, monthIdx, year, sentenceData, wordData, moodData, userMoods, onOpenEntry, onExport }) {
  const days = Object.keys(sentenceData).map(Number).sort((a, b) => b - a);
  if (days.length === 0) {
    return (
      <p style={{ textAlign: "center", color: "var(--vt-text-tertiary)", fontSize: "13px", lineHeight: 1.6, padding: "40px 20px", margin: 0 }}>
        No one-liners yet this month.<br />Open a day and write one sentence about it.
      </p>
    );
  }
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px", fontSize: "12px", color: "var(--vt-text-tertiary)" }}>
        <span>{days.length} one-liner{days.length !== 1 ? "s" : ""} in {month.name}</span>
        <button type="button" onClick={onExport} style={{ border: "1px solid var(--vt-border)", background: "var(--vt-bg-secondary)", color: "var(--vt-text-primary)", borderRadius: "8px", padding: "5px 10px", cursor: "pointer", fontFamily: "'DM Sans', sans-serif", fontSize: "12px" }}>
          Export ›
        </button>
      </div>
      {days.map(day => {
        const dayMoods = (moodData[day] || []).map(id => userMoods.find(m => m.mood_id === id)).filter(Boolean);
        const date = new Date(year, monthIdx, day).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
        return (
          <button key={day} type="button" onClick={() => onOpenEntry(day)} style={{
            display: "block", width: "100%", textAlign: "left", cursor: "pointer", marginBottom: "8px", padding: "12px 14px", borderRadius: "14px",
            border: "1px solid var(--vt-border)", background: "var(--vt-surface)", color: "var(--vt-text-primary)", fontFamily: "inherit",
          }}>
            <span style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "5px", fontSize: "11px", color: "var(--vt-text-tertiary)" }}>
              <span>{date}</span>
              {dayMoods.map(m => <span key={m.mood_id} style={{ width: "6px", height: "6px", borderRadius: "50%", background: resolveMoodColor(m.color) }} />)}
              {wordData[day] && (
                <b style={{ marginLeft: "auto", fontSize: "11.5px", fontWeight: 600, padding: "1px 8px", borderRadius: "10px", color: monthText(month), background: `color-mix(in srgb, ${month.accent} 14%, transparent)` }}>{wordData[day]}</b>
              )}
            </span>
            <span style={{ display: "block", fontFamily: "'Lora', serif", fontStyle: "italic", fontSize: "15px", lineHeight: 1.5 }}>{sentenceData[day]}</span>
          </button>
        );
      })}
    </div>
  );
}

// ── JournalTab ────────────────────────────────────────────────────────────────
// Props:
//   month, monthIdx, year    — current month context
//   journalData              — { [day]: string }   free write
//   wordData / sentenceData  — { [day]: string }
//   joyData                  — { [day]: string[] }
//   moodData                 — { [day]: [mood_id, ...] }
//   userMoods                — [{ mood_id, name, color }] from Supabase
//   onOpenEntry(day)         — called when user taps a day cell
export default function JournalTab({ month, monthIdx, year, journalData, wordData = {}, sentenceData = {}, joyData = {}, moodData, userMoods, onOpenEntry }) {
  const [view, setView] = useState("cal");                 // "cal" | "lines"
  const [showExport, setShowExport] = useState(false);
  const firstDow = new Date(year, monthIdx, 1).getDay();
  const today    = new Date();
  const todayDay = today.getMonth() === monthIdx && today.getFullYear() === year ? today.getDate() : null;

  const cells = [];
  for (let b = 0; b < firstDow; b++) cells.push(null);
  for (let d = 1; d <= month.days; d++) cells.push(d);

  const partsFor = d => ({ word: wordData[d], sentence: sentenceData[d], joys: joyData[d], text: journalData[d] });
  const entryCount = Array.from({ length: month.days }, (_, i) => i + 1).filter(d => hasJournal(partsFor(d))).length;

  const seg = on => ({
    border: "none", cursor: "pointer", padding: "7px", borderRadius: "8px", fontFamily: "'DM Sans', sans-serif", fontSize: "12.5px",
    background: on ? "var(--vt-surface)" : "transparent",
    color: on ? "var(--vt-text-primary)" : "var(--vt-text-secondary)",
    fontWeight: on ? 600 : 400,
    boxShadow: on ? "0 1px 3px rgba(0,0,0,0.08)" : "none",
  });

  return (
    <div>
      <style>{`
        .jday:hover { transform: translateY(-1px) scale(1.02); box-shadow: 0 4px 12px color-mix(in srgb, var(--jday-accent) 18%, transparent) !important; }
        .jday { transition: all 0.12s ease; }
        @media (prefers-reduced-motion: reduce) { .jday { transition: none; } .jday:hover { transform: none; } }
      `}</style>

      {/* Calendar / One-liners switch */}
      <div role="group" aria-label="Journal view" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", background: "var(--vt-bg-secondary)", borderRadius: "10px", padding: "3px", marginBottom: "12px" }}>
        <button type="button" aria-pressed={view === "cal"}   style={seg(view === "cal")}   onClick={() => setView("cal")}>Calendar</button>
        <button type="button" aria-pressed={view === "lines"} style={seg(view === "lines")} onClick={() => setView("lines")}>One-liners</button>
      </div>

      {view === "lines" ? (
        <OneLiners
          month={month} monthIdx={monthIdx} year={year}
          sentenceData={sentenceData} wordData={wordData} moodData={moodData} userMoods={userMoods}
          onOpenEntry={onOpenEntry} onExport={() => setShowExport(true)}
        />
      ) : (
        <>
          {/* Day-of-week headers */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", marginBottom: "6px" }}>
            {DAY_NAMES.map(d => (
              <div key={d} style={{ textAlign: "center", fontSize: "10px", color: "var(--vt-text-tertiary)", letterSpacing: "0.4px", padding: "4px 0", textTransform: "uppercase" }}>{d}</div>
            ))}
          </div>

          {/* Calendar grid */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "4px" }}>
            {cells.map((day, idx) => {
              if (!day) return <div key={`blank-${idx}`} />;
              const parts    = partsFor(day);
              const hasEntry = hasJournal(parts);
              // Label: the word; else a short preview of the sentence; else of the free write.
              const preview  = parts.word ? null : (parts.sentence || parts.text || "").trim().replace(/\s+/g, " ").slice(0, 42) || null;
              const dots     = journalDots(parts);
              const isToday  = day === todayDay;
              // Use userMoods for colored dots — not the old MOODS constant
              const dayMoods = (moodData[day] || []).map(id => userMoods.find(m => m.mood_id === id)).filter(Boolean);

              return (
                <div key={day} className="jday" onClick={() => onOpenEntry(day)} style={{
                  "--jday-accent": month.accent,
                  borderRadius: "12px", padding: "8px 6px 7px", cursor: "pointer", minHeight: "76px",
                  border: isToday
                    ? `1.5px solid ${month.accent}`
                    : hasEntry
                      ? `1px solid color-mix(in srgb, ${month.accent} 28%, transparent)`
                      : "1px solid color-mix(in srgb, var(--vt-border) 70%, transparent)",
                  background: hasEntry ? `color-mix(in srgb, ${month.accent} 9%, var(--vt-surface))` : "var(--vt-surface)",
                  boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
                  display: "flex", flexDirection: "column", gap: "4px", overflow: "hidden",
                }}>
                  <div style={{
                    fontSize: "12px", fontWeight: isToday ? "600" : "400", lineHeight: 1,
                    color: isToday ? month.accent
                      : hasEntry ? monthText(month)
                      : "var(--vt-text-tertiary)",
                  }}>{day}</div>
                  {dayMoods.length > 0 && (
                    <div style={{ display: "flex", gap: "2px", flexWrap: "wrap" }}>
                      {dayMoods.map(m => (
                        <div key={m.mood_id} style={{ width: "5px", height: "5px", borderRadius: "50%", background: resolveMoodColor(m.color), flexShrink: 0 }} />
                      ))}
                    </div>
                  )}
                  {parts.word && (
                    <div style={{ fontSize: "10px", fontWeight: 600, lineHeight: 1.15, color: monthText(month), overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{parts.word}</div>
                  )}
                  {preview && (
                    <p style={{ margin: 0, fontSize: "9px", color: "var(--vt-text-tertiary)", lineHeight: "1.4", overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", fontFamily: "'Lora', serif", fontStyle: "italic" }}>{preview}</p>
                  )}
                  {hasEntry && (
                    <div data-testid="journal-dots" style={{ display: "flex", gap: "2px", marginTop: "auto" }}>
                      {dots.map((on, i) => (
                        <i key={i} data-on={on ? "1" : "0"} style={{ width: "5px", height: "5px", borderRadius: "50%", background: on ? month.accent : "var(--vt-bg-tertiary)" }} />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <p style={{ textAlign: "center", fontSize: "11px", color: "var(--vt-text-tertiary)", marginTop: "20px" }}>
            {entryCount} {entryCount === 1 ? "entry" : "entries"} this month
          </p>
        </>
      )}

      {showExport && (
        <ExportSheet accent={month.accent} initialType="oneliners" initialRange="year" onClose={() => setShowExport(false)} />
      )}
    </div>
  );
}

// Re-export JournalEntry so App.jsx can render it as an overlay
export { JournalEntry };
