import { useState, useEffect, useRef } from "react";
import { SHAPES, CLASSIC_KEYS, STICKER_KEYS, shapeLabel, resolveMoodColor } from "./shapes/index.jsx";
import Card from "./layout/Card.jsx";
import MoodLegend from "./layout/MoodLegend.jsx";

// ── Animation keyframes ───────────────────────────────────────────────────────
const ANIM = `
@keyframes popIn { from { opacity:0; transform:scale(0.88) translateY(6px); } to { opacity:1; transform:scale(1) translateY(0); } }
@keyframes slideUp { from { transform:translateY(100%); } to { transform:translateY(0); } }
@keyframes stripeReveal { from { transform:scaleY(0); } to { transform:scaleY(1); } }
@keyframes todayPulse { 0%,100% { box-shadow:0 0 0 0 rgba(200,169,110,0.35); } 50% { box-shadow:0 0 0 3px rgba(200,169,110,0.12); } }
@keyframes inkFill { from { clip-path:inset(100% 0 0 0); } to { clip-path:inset(0% 0 0 0); } }
@keyframes shapeBounce { 0%,100% { transform:scale(1); } 50% { transform:scale(1.08); } }
@keyframes headerGlow { 0%,100% { filter:drop-shadow(0 0 0px rgba(200,169,110,0)); } 50% { filter:drop-shadow(0 0 10px rgba(200,169,110,0.8)); } }
.dc:hover { opacity:0.82; transform:scale(1.04); }
.dc { transition:transform 0.13s ease; }
`;

// ── StackedCell ───────────────────────────────────────────────────────────────
function StackedCell({ moods, userMoods, isToday, isFuture, isPastEmpty, accent, onClick, onDoubleClick }) {
  const isFilled = moods.length > 0;

  let border;
  if (isToday)       border = `1.5px solid ${accent}`;
  else if (isFuture) border = "1.5px solid transparent";
  else if (isPastEmpty) border = "1.5px dashed var(--vt-border)";
  else               border = "1.5px solid var(--vt-border)";

  return (
    <div
      onClick={isFuture ? undefined : onClick}
      onDoubleClick={isFuture ? undefined : onDoubleClick}
      style={{
        width: "40px", height: "40px", borderRadius: "8px",
        border,
        overflow: "hidden",
        opacity: isFuture ? 0.3 : isPastEmpty ? 0.45 : 1,
        cursor: isFuture ? "default" : "pointer",
        pointerEvents: isFuture ? "none" : "auto",
        position: "relative",
        background: "var(--vt-bg-secondary)",
        animation: isToday ? "todayPulse 2.4s ease-in-out infinite" : "none",
        flexShrink: 0,
      }}
    >
      {isFilled && moods.map((moodId, i) => {
        const m = userMoods.find(x => x.mood_id === moodId);
        const color = resolveMoodColor(m?.color) || "#8BADC0";
        const pct = 100 / moods.length;
        return (
          <div
            key={`${moodId}-${i}`}
            style={{
              position: "absolute", left: 0, right: 0,
              top: `${i * pct}%`,
              height: `${pct}%`,
              background: color,
              transformOrigin: "top",
              animation: `stripeReveal 0.3s cubic-bezier(0.34,1.56,0.64,1) ${i * 120}ms both`,
              transition: "top 0.2s ease, height 0.2s ease",
            }}
          />
        );
      })}
    </div>
  );
}

// ── IllustratedCell ───────────────────────────────────────────────────────────
function IllustratedCell({ day, moods, userMoods, Shape, month, isToday, isFuture, isPastEmpty, onClick, onDoubleClick }) {
  const primaryMood = userMoods.find(m => m.mood_id === moods[0]);
  const isFilled = moods.length > 0;
  // Stickers colour one zone per mood; classic shapes ignore this and use fillColor.
  const moodColors = moods.map(id => userMoods.find(m => m.mood_id === id)?.color).filter(Boolean);

  return (
    <div
      onClick={isFuture ? undefined : onClick}
      onDoubleClick={isFuture ? undefined : onDoubleClick}
      style={{
        display: "flex", flexDirection: "column", alignItems: "center", gap: "2px",
        opacity: isFuture ? 0.3 : isPastEmpty ? 0.5 : 1,
        cursor: isFuture ? "default" : "pointer",
        pointerEvents: isFuture ? "none" : "auto",
      }}
    >
      {/* ink-fill wrapper — remounts when fill state changes to replay animation */}
      <div
        key={`ink-${day}-${isFilled ? "on" : "off"}`}
        style={{ animation: isFilled ? "inkFill 0.5s ease forwards" : "none" }}
      >
        <div style={{ animation: isFilled ? "shapeBounce 0.5s cubic-bezier(0.34,1.56,0.64,1)" : "none" }}>
          <Shape
            filled={isFilled}
            fillColor={primaryMood?.color || month.accent}
            fillColors={moodColors}
            accent={month.accent}
            size={Shape.defaultSize ?? 40}
          />
        </div>
      </div>
      {moods.length > 1 && (
        <div style={{ display: "flex", gap: "2px", justifyContent: "center" }}>
          {moods.map(mid => {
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
}

// ── ShapeSection ──────────────────────────────────────────────────────────────
function ShapeSection({ title, keys, pending, setPending, accent, extra }) {
  return (
    <>
      <div style={{ fontSize: "10px", letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--vt-text-tertiary)", margin: "14px 0 6px" }}>
        {title}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "8px" }}>
        {keys.map(key => {
          const S = SHAPES[key];
          const sel = pending === key;
          return (
            <button
              key={key}
              onClick={() => setPending(key)}
              style={{
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                padding: "10px 4px 8px", borderRadius: "12px",
                border: `2px solid ${sel ? "#C8A96E" : "transparent"}`,
                background: sel ? "rgba(200,169,110,0.13)" : "var(--vt-bg-secondary)",
                cursor: "pointer", gap: "5px",
              }}
            >
              <S filled={false} accent={accent} size={32} />
              <span style={{ fontSize: "9px", color: "var(--vt-text-tertiary)", textTransform: "capitalize", letterSpacing: "0.04em" }}>
                {shapeLabel(key)}
              </span>
            </button>
          );
        })}
        {extra}
      </div>
    </>
  );
}

// ── ShapePickerSheet ──────────────────────────────────────────────────────────
function ShapePickerSheet({ month, currentShape, onDone, onClose }) {
  const [pending, setPending] = useState(currentShape);

  return (
    <div
      style={{
        position: "fixed", inset: 0, zIndex: 9998,
        background: "rgba(0,0,0,0.42)",
        display: "flex", alignItems: "flex-end",
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: "100%",
          background: "var(--vt-bg-primary)",
          borderRadius: "20px 20px 0 0",
          padding: "20px 16px 36px",
          maxHeight: "88vh", overflowY: "auto",
          animation: "slideUp 0.28s cubic-bezier(0.34,1.56,0.64,1)",
        }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "18px" }}>
          <span style={{ fontFamily: "'Lora', serif", fontSize: "17px", fontWeight: "600", color: "var(--vt-text-primary)" }}>
            {month.name} — shape
          </span>
          <button
            onClick={() => { onDone(pending); onClose(); }}
            style={{
              background: month.accent, color: "#fff", border: "none",
              borderRadius: "20px", padding: "7px 20px",
              fontFamily: "'DM Sans', sans-serif", fontSize: "13px", fontWeight: "600",
              cursor: "pointer",
            }}
          >
            Done
          </button>
        </div>

        <ShapeSection title="Classic" keys={CLASSIC_KEYS} pending={pending} setPending={setPending} accent={month.accent} />
        <ShapeSection
          title="Stickers" keys={STICKER_KEYS} pending={pending} setPending={setPending} accent={month.accent}
          extra={
            /* Stacked Grid tile — always last */
            <button
              onClick={() => setPending("stacked")}
              style={{
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                padding: "10px 4px 8px", borderRadius: "12px",
                border: `2px solid ${pending === "stacked" ? "#C8A96E" : "transparent"}`,
                background: pending === "stacked" ? "rgba(200,169,110,0.13)" : "var(--vt-bg-secondary)",
                cursor: "pointer", gap: "5px",
              }}
            >
              <div style={{ width: "32px", height: "32px", borderRadius: "6px", overflow: "hidden", display: "flex", flexDirection: "column" }}>
                <div style={{ flex: 1, background: "#B07A8A" }} />
                <div style={{ flex: 1, background: "#7AAA8A" }} />
                <div style={{ flex: 1, background: "#5E8EB5" }} />
              </div>
              <span style={{ fontSize: "9px", color: "var(--vt-text-tertiary)", letterSpacing: "0.04em" }}>grid</span>
            </button>
          }
        />
      </div>
    </div>
  );
}

// ── MoodPicker ────────────────────────────────────────────────────────────────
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
  const atCap = moods.length >= 3;

  return (
    <div ref={ref} style={{
      position: "fixed", top, left, zIndex: 9999,
      background: "var(--vt-bg-primary)", borderRadius: "20px",
      boxShadow: "0 16px 56px rgba(0,0,0,0.18), 0 4px 16px rgba(0,0,0,0.10)",
      padding: "14px 12px", width: "216px",
      animation: "popIn 0.18s cubic-bezier(0.34, 1.56, 0.64, 1)",
    }}>
      <p style={{ margin: "0 0 10px", fontSize: "11px", color: "var(--vt-text-tertiary)", textAlign: "center", letterSpacing: "0.7px", textTransform: "uppercase" }}>
        Day {day} · {atCap ? "3 max reached" : "select all that apply"}
      </p>

      {userMoods.map(m => {
        const sel = moods.includes(m.mood_id);
        const resolvedColor = resolveMoodColor(m.color);
        const disabled = atCap && !sel;
        return (
          <button key={m.mood_id} onClick={() => !disabled && onToggle(m.mood_id)} style={{
            display: "flex", alignItems: "center", gap: "10px",
            width: "100%", padding: "8px 10px", marginBottom: "3px", borderRadius: "10px",
            border: `2px solid ${sel ? resolvedColor : "transparent"}`,
            background: sel ? `${resolvedColor}22` : "transparent",
            cursor: disabled ? "not-allowed" : "pointer",
            opacity: disabled ? 0.32 : 1,
            transition: "all 0.15s ease", fontFamily: "'DM Sans', sans-serif",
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
        {moods.length > 0 ? `Done  ·  ${moods.length} / 3` : "Nothing logged"}
      </button>
    </div>
  );
}

// ── MoodTab ───────────────────────────────────────────────────────────────────
// Props:
//   month, monthIdx, year        — current month context
//   moodData                     — { [day]: [mood_id, ...] }
//   userMoods                    — [{ mood_id, name, color }]
//   moodsLoading, moodsError     — fetch state
//   toggleMood(day, mood_id)     — add/remove mood (capped at 3 in App)
//   removeLastMood(day)          — removes most-recent mood (double-click)
//   onEditMoods()                — opens MoodDrawer
//   monthShape                   — "stacked" | shape key (from user_settings)
//   onShapeChange(key)           — saves shape selection for this month
export default function MoodTab({
  month, monthIdx, year,
  moodData, userMoods,
  moodsLoading, moodsError,
  toggleMood, removeLastMood,
  onEditMoods,
  monthShape, onShapeChange,
}) {
  const [picker,    setPicker]    = useState(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const today          = new Date();
  const isCurrentMonth = today.getMonth() === monthIdx && today.getFullYear() === year;
  const todayDay       = isCurrentMonth ? today.getDate() : null;

  const isStacked = !monthShape || monthShape === "stacked";
  const Shape     = !isStacked && SHAPES[monthShape] ? SHAPES[monthShape] : null;

  const loggedCount = Object.keys(moodData).length;
  const allFilled   = loggedCount === month.days;

  return (
    <div>
      <style>{ANIM}</style>

      <Card accent={month.accent}>
      {/* Tab header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "14px" }}>
        <button
          onClick={() => setSheetOpen(true)}
          style={{
            background: "none", border: "none", cursor: "pointer", padding: "2px 0",
            fontFamily: "'Lora', serif", fontSize: "15px", fontWeight: "600",
            color: "var(--vt-text-secondary)",
            letterSpacing: "-0.3px",
            animation: allFilled ? "headerGlow 2.2s ease-in-out infinite" : "none",
          }}
        >
          {month.name} ↓
        </button>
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
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(48px, 1fr))", gap: "6px" }}>
        {Array.from({ length: month.days }, (_, i) => i + 1).map(day => {
          const moodIds    = (moodData[day] || []).slice(0, 3);
          const isToday    = day === todayDay;
          const isFuture   = isCurrentMonth && day > (todayDay ?? 0);
          const isPastEmpty = !isToday && !isFuture && moodIds.length === 0;

          const handleClick = e => {
            const r = e.currentTarget.getBoundingClientRect();
            setPicker({ day, rect: { x: r.left + r.width / 2, y: r.top } });
          };
          const handleDblClick = () => removeLastMood(day);

          return (
            <div
              key={day}
              className="dc"
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "3px" }}
            >
              {isStacked || !Shape ? (
                <StackedCell
                  moods={moodIds} userMoods={userMoods}
                  isToday={isToday} isFuture={isFuture} isPastEmpty={isPastEmpty}
                  accent={month.accent}
                  onClick={handleClick} onDoubleClick={handleDblClick}
                />
              ) : (
                <IllustratedCell
                  day={day} moods={moodIds} userMoods={userMoods}
                  Shape={Shape} month={month}
                  isToday={isToday} isFuture={isFuture} isPastEmpty={isPastEmpty}
                  onClick={handleClick} onDoubleClick={handleDblClick}
                />
              )}
              <span style={{
                fontSize: "10px",
                color: isToday ? month.accent : "var(--vt-text-tertiary)",
                fontWeight: isToday ? "600" : "400",
              }}>
                {day}
              </span>
            </div>
          );
        })}
      </div>

      <MoodLegend userMoods={userMoods} />
      </Card>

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

      {/* Shape picker sheet */}
      {sheetOpen && (
        <ShapePickerSheet
          month={month}
          currentShape={monthShape || "stacked"}
          onDone={onShapeChange}
          onClose={() => setSheetOpen(false)}
        />
      )}
    </div>
  );
}
