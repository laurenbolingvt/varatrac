import { useState, useEffect, useRef } from "react";
import { resolveMoodColor } from "./shapes/index.jsx";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// ── JournalEntry ──────────────────────────────────────────────────────────────
// Full-screen overlay for writing a single day's journal entry.
function JournalEntry({ day, monthIdx, year, month, text, onSave, onBack, moodData, habitData, userMoods, userHabits, dayData, onOpenWeather }) {
  const [value, setValue] = useState(text || "");
  const timerRef          = useRef(null);
  const textareaRef       = useRef(null);

  useEffect(() => { setTimeout(() => textareaRef.current?.focus(), 120); }, []);
  // Pending = typed but not yet autosaved. Flushed on unmount so closing the
  // overlay by any route (sign-out, tab switch…) doesn't drop the last edit.
  const pendingRef = useRef(null);
  const onSaveRef  = useRef(onSave);
  onSaveRef.current = onSave;
  useEffect(() => () => {
    clearTimeout(timerRef.current);
    if (pendingRef.current !== null) onSaveRef.current(pendingRef.current);
  }, []);

  function handleChange(e) {
    const text = e.target.value;
    setValue(text);
    pendingRef.current = text;
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => { pendingRef.current = null; onSave(text); }, 900);
  }

  // Resolve mood objects for this day using userMoods (not the old MOODS constant)
  const dayMoods   = (moodData[day] || []).map(id => userMoods.find(m => m.mood_id === id)).filter(Boolean);
  const habitCount = (habitData[day] || []).length;
  const wordCount  = value.trim() === "" ? 0 : value.trim().split(/\s+/).length;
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
        .journal-textarea::placeholder { color: var(--vt-text-tertiary); }
        .journal-textarea:focus { outline: none; }
      `}</style>

      {/* Header bar */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "14px 20px 10px",
        borderBottom: "1px solid var(--vt-border)",
        background: "var(--vt-journal-bg)",
        backdropFilter: "blur(10px)", flexShrink: 0,
      }}>
        <button onClick={onBack} style={{ display: "flex", alignItems: "center", gap: "6px", border: "none", background: "transparent", cursor: "pointer", color: month.accent, fontFamily: "'DM Sans', sans-serif", fontSize: "14px", fontWeight: "500", padding: "4px 0" }}>
          <span style={{ fontSize: "18px", lineHeight: 1 }}>‹</span>{month.name}
        </button>
        <span style={{ fontSize: "11px", color: "var(--vt-text-tertiary)", letterSpacing: "0.3px" }}>
          {wordCount > 0 ? `${wordCount} word${wordCount !== 1 ? "s" : ""}` : "start writing…"}
        </span>
        <button onClick={() => { clearTimeout(timerRef.current); pendingRef.current = null; onSave(value); onBack(); }} style={{ border: "none", background: month.accent, color: "#fff", borderRadius: "12px", padding: "6px 14px", cursor: "pointer", fontFamily: "'DM Sans', sans-serif", fontSize: "12px", fontWeight: "500" }}>
          Save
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

      {/* Notebook writing area */}
      <div style={{ flex: 1, overflowY: "auto", position: "relative" }}>
        <div style={{ maxWidth: "680px", margin: "0 auto", padding: "0 0 120px", position: "relative" }}>
          {/* Margin line only — runs full height */}
          <div style={{ position: "absolute", top: 0, bottom: 0, left: "54px", width: "1.5px", background: "var(--vt-journal-margin)", opacity: 0.55, pointerEvents: "none" }} />
          {/* Date header — no rules behind it */}
          <div style={{ padding: "28px 52px 16px 72px", fontFamily: "'Lora', serif", position: "relative", zIndex: 1 }}>
            <div style={{ fontSize: "11px", color: month.accent, letterSpacing: "0.8px", textTransform: "uppercase", marginBottom: "4px", opacity: 0.7 }}>{year}</div>
            <h2 style={{ fontSize: "28px", fontWeight: "600", color: month.text, margin: 0, lineHeight: 1.2 }}>{formatEntryDate()}</h2>
          </div>
          {/* Ruled area — starts exactly where textarea starts */}
          <div style={{
            position: "relative",
            backgroundImage: `repeating-linear-gradient(var(--vt-journal-rule), var(--vt-journal-rule) 1px, transparent 1px, transparent ${lineHeight}px)`,
          }}>
            <textarea
              ref={textareaRef}
              className="journal-textarea"
              value={value}
              onChange={handleChange}
              placeholder="What's on your mind today?"
              style={{
                position: "relative", zIndex: 1,
                width: "100%", minHeight: "calc(100vh - 260px)",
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

// ── JournalTab ────────────────────────────────────────────────────────────────
// Props:
//   month, monthIdx, year    — current month context
//   journalData              — { [day]: string }
//   moodData                 — { [day]: [mood_id, ...] }
//   userMoods                — [{ mood_id, name, color }] from Supabase
//   onOpenEntry(day)         — called when user taps a day cell
export default function JournalTab({ month, monthIdx, year, journalData, moodData, userMoods, onOpenEntry }) {
  const firstDow = new Date(year, monthIdx, 1).getDay();
  const today    = new Date();
  const todayDay = today.getMonth() === monthIdx && today.getFullYear() === year ? today.getDate() : null;

  const cells = [];
  for (let b = 0; b < firstDow; b++) cells.push(null);
  for (let d = 1; d <= month.days; d++) cells.push(d);

  return (
    <div>
      <style>{`
        .jday:hover { transform: translateY(-1px) scale(1.02); box-shadow: 0 4px 12px color-mix(in srgb, var(--jday-accent) 18%, transparent) !important; }
        .jday { transition: all 0.12s ease; }
        @media (prefers-reduced-motion: reduce) { .jday { transition: none; } .jday:hover { transform: none; } }
      `}</style>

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
          const entry    = journalData[day];
          const hasEntry = entry && entry.trim().length > 0;
          const preview  = hasEntry ? entry.trim().replace(/\s+/g, " ").slice(0, 42) : null;
          const isToday  = day === todayDay;
          // Use userMoods for colored dots — not the old MOODS constant
          const dayMoods = (moodData[day] || []).map(id => userMoods.find(m => m.mood_id === id)).filter(Boolean);

          return (
            <div key={day} className="jday" onClick={() => onOpenEntry(day)} style={{
              "--jday-accent": month.accent,
              borderRadius: "12px", padding: "8px 6px 7px", cursor: "pointer", minHeight: "72px",
              border: isToday
                ? `1.5px solid ${month.accent}`
                : hasEntry
                  ? `1px solid color-mix(in srgb, ${month.accent} 28%, transparent)`
                  : "1px solid color-mix(in srgb, var(--vt-border) 70%, transparent)",
              background: hasEntry ? `color-mix(in srgb, ${month.accent} 9%, var(--vt-surface))` : "var(--vt-surface)",
              boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
              display: "flex", flexDirection: "column", gap: "4px",
            }}>
              <div style={{
                fontSize: "12px", fontWeight: isToday ? "600" : "400", lineHeight: 1,
                color: isToday ? month.accent
                  : hasEntry ? `color-mix(in srgb, ${month.text} var(--vt-month-text-weight), var(--vt-text-primary))`
                  : "var(--vt-text-tertiary)",
              }}>{day}</div>
              {dayMoods.length > 0 && (
                <div style={{ display: "flex", gap: "2px", flexWrap: "wrap" }}>
                  {dayMoods.map(m => (
                    <div key={m.mood_id} style={{ width: "5px", height: "5px", borderRadius: "50%", background: resolveMoodColor(m.color), flexShrink: 0 }} />
                  ))}
                </div>
              )}
              {preview && (
                <p style={{ margin: 0, fontSize: "9px", color: "var(--vt-text-tertiary)", lineHeight: "1.4", overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", fontFamily: "'Lora', serif", fontStyle: "italic" }}>{preview}</p>
              )}
            </div>
          );
        })}
      </div>

      <p style={{ textAlign: "center", fontSize: "11px", color: "var(--vt-text-tertiary)", marginTop: "20px" }}>
        {Object.values(journalData).filter(e => e && e.trim()).length} entries this month
      </p>
    </div>
  );
}

// Re-export JournalEntry so App.jsx can render it as an overlay
export { JournalEntry };
