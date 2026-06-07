import { useState, useEffect, useRef } from "react";
import { SHAPES, resolveMoodColor } from "./shapes/index.jsx";

// ── MoodPicker ────────────────────────────────────────────────────────────────
// The popover that appears when a user taps a day cell.
// userMoods: array of { mood_id, name, color } from Supabase (not the old MOODS constant).
function MoodPicker({ day, rect, currentMoods, userMoods, onToggle, onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    const fn = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
    document.addEventListener("pointerdown", fn, true);
    return () => document.removeEventListener("pointerdown", fn, true);
  }, [onClose]);

  const left  = Math.max(8, Math.min((rect.x || 160) - 104, window.innerWidth - 228));
  const top   = Math.max(60, (rect.y || 300) - 260);
  const moods = currentMoods || [];

  return (
    <div ref={ref} style={{
      position: "fixed", top, left, zIndex: 9999,
      background: "var(--vt-bg-primary)", borderRadius: "20px",
      boxShadow: "0 16px 56px rgba(0,0,0,0.18), 0 4px 16px rgba(0,0,0,0.10)",
      padding: "14px 12px", width: "216px",
      animation: "popIn 0.18s cubic-bezier(0.34, 1.56, 0.64, 1)",
    }}>
      <style>{`@keyframes popIn { from { opacity:0; transform:scale(0.88) translateY(6px); } to { opacity:1; transform:scale(1) translateY(0); } }`}</style>
      <p style={{ margin: "0 0 10px", fontSize: "11px", color: "var(--vt-text-tertiary)", textAlign: "center", letterSpacing: "0.7px", textTransform: "uppercase" }}>
        Day {day} · select all that apply
      </p>

      {userMoods.map(m => {
        const sel = moods.includes(m.mood_id);
        const resolvedColor = resolveMoodColor(m.color);
        return (
          <button key={m.mood_id} onClick={() => onToggle(m.mood_id)} style={{
            display: "flex", alignItems: "center", gap: "10px",
            width: "100%", padding: "8px 10px", marginBottom: "3px", borderRadius: "10px",
            border: `2px solid ${sel ? resolvedColor : "transparent"}`,
            background: sel ? `${resolvedColor}22` : "transparent",
            cursor: "pointer", transition: "all 0.15s ease", fontFamily: "'DM Sans', sans-serif",
          }}>
            <div style={{ width: "14px", height: "14px", borderRadius: "3px", background: resolvedColor, flexShrink: 0 }} />
            <span style={{ fontSize: "13px", color: "var(--vt-text-secondary)", flex: 1, textAlign: "left" }}>{m.name}</span>
            {sel && <span style={{ fontSize: "12px", color: resolvedColor, fontWeight: "600" }}>✓</span>}
          </button>
        );
      })}

      <button onClick={onClose} style={{
        width: "100%", marginTop: "8px", padding: "8px", border: "none", borderRadius: "10px",
        background: moods.length > 0 ? "var(--vt-bg-secondary)" : "transparent",
        color: moods.length > 0 ? "var(--vt-text-secondary)" : "var(--vt-text-tertiary)",
        fontSize: "12px", cursor: "pointer", fontFamily: "'DM Sans', sans-serif", fontWeight: "500",
      }}>
        {moods.length > 0 ? `Done  ·  ${moods.length} selected` : "Nothing logged"}
      </button>
    </div>
  );
}

// ── MoodTab ───────────────────────────────────────────────────────────────────
// Props:
//   month, monthIdx, year       — current month context
//   moodData                    — { [day]: [mood_id, ...] }
//   userMoods                   — array from Supabase: [{ mood_id, name, color }]
//   moodsLoading, moodsError    — fetch state
//   toggleMood(day, mood_id)    — called when user selects/deselects a mood
//   onEditMoods()               — opens the MoodDrawer
export default function MoodTab({ month, monthIdx, year, moodData, userMoods, moodsLoading, moodsError, toggleMood, onEditMoods }) {
  const [picker, setPicker] = useState(null);
  const Shape   = SHAPES[month.shape];
  const today   = new Date();
  const todayDay = today.getMonth() === monthIdx && today.getFullYear() === year ? today.getDate() : null;

  return (
    <div>
      <style>{`.dc:hover { background: var(--vt-bg-secondary) !important; transform: scale(1.04); } .dc { transition: all 0.13s ease; }`}</style>

      {/* Tab header with Edit button */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", marginBottom: "12px" }}>
        <button onClick={onEditMoods} style={{
          display: "flex", alignItems: "center", gap: "6px",
          background: "var(--accent-dim, rgba(200,169,126,0.15))",
          border: "1px solid rgba(200,169,126,0.25)",
          color: "var(--vt-accent)",
          fontFamily: "'DM Sans', sans-serif",
          fontSize: "12px", fontWeight: "500",
          padding: "6px 12px", borderRadius: "20px",
          cursor: "pointer", letterSpacing: "0.02em",
        }}>
          ✦ Edit
        </button>
      </div>

      {/* Loading / error states */}
      {moodsLoading && (
        <p style={{ fontSize: "12px", color: "var(--vt-text-tertiary)", textAlign: "center", padding: "8px 0" }}>
          Loading moods…
        </p>
      )}
      {moodsError && (
        <p style={{ fontSize: "12px", color: "#e07070", textAlign: "center", padding: "8px 0" }}>
          {moodsError}
        </p>
      )}

      {/* Day grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(58px, 1fr))", gap: "4px" }}>
        {Array.from({ length: month.days }, (_, i) => i + 1).map(day => {
          const moodIds    = moodData[day] || [];
          const primaryMood = userMoods.find(m => m.mood_id === moodIds[0]);
          const isToday    = day === todayDay;

          return (
            <div key={day} className="dc"
              onClick={e => {
                const r = e.currentTarget.getBoundingClientRect();
                setPicker({ day, rect: { x: r.left + r.width / 2, y: r.top } });
              }}
              style={{
                display: "flex", flexDirection: "column", alignItems: "center", gap: "2px",
                padding: "8px 4px 5px", borderRadius: "12px", cursor: "pointer",
                border: isToday ? `1.5px solid ${month.accent}55` : "1.5px solid transparent",
                background: isToday ? `${month.accent}0C` : "transparent",
              }}>
              <Shape
                filled={moodIds.length > 0}
                fillColor={primaryMood?.color || month.accent}
                accent={month.accent}
                size={40}
              />
              <span style={{ fontSize: "10px", color: isToday ? month.accent : "var(--vt-text-tertiary)", fontWeight: isToday ? "600" : "400" }}>
                {day}
              </span>
              {/* Multi-mood dots */}
              {moodIds.length > 1 && (
                <div style={{ display: "flex", gap: "2px", justifyContent: "center" }}>
                  {moodIds.map(mid => {
                    const m = userMoods.find(x => x.mood_id === mid);
                    return (
                      <div key={mid} style={{
                        width: "5px", height: "5px", borderRadius: "50%",
                        background: resolveMoodColor(m?.color) || "var(--vt-border)",
                      }} />
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Mood picker popover */}
      {picker && (
        <MoodPicker
          day={picker.day}
          rect={picker.rect}
          currentMoods={moodData[picker.day] || []}
          userMoods={userMoods}
          onToggle={id => toggleMood(picker.day, id)}
          onClose={() => setPicker(null)}
        />
      )}
    </div>
  );
}
