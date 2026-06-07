import { useState, useEffect } from "react";
import { HABITS } from "../constants.js";

export default function HabitsTab({ month, monthIdx, year, habitData, sleepData, toggleHabit, updateSleep }) {
  const today    = new Date();
  const todayDay = today.getMonth() === monthIdx && today.getFullYear() === year ? today.getDate() : null;
  const initWS   = todayDay ? Math.max(1, Math.min(todayDay - 3, month.days - 6)) : 1;
  const [ws, setWs] = useState(initWS);

  // Reset week start when month changes
  useEffect(() => {
    const init = todayDay ? Math.max(1, Math.min(todayDay - 3, month.days - 6)) : 1;
    setWs(init);
  }, [monthIdx]);

  const we   = Math.min(ws + 6, month.days);
  const days = Array.from({ length: we - ws + 1 }, (_, i) => ws + i);

  return (
    <div>
      <style>{`input[type=number]::-webkit-inner-spin-button,input[type=number]::-webkit-outer-spin-button{-webkit-appearance:none;}input[type=number]{-moz-appearance:textfield;}`}</style>

      {/* Week navigation */}
      <div style={{ display: "flex", alignItems: "center", marginBottom: "20px" }}>
        <button onClick={() => setWs(Math.max(1, ws - 7))} disabled={ws <= 1} style={{
          width: "38px", height: "38px", borderRadius: "50%", flexShrink: 0,
          border: `1.5px solid ${ws <= 1 ? "var(--vt-border)" : month.accent}`,
          background: "transparent", color: ws <= 1 ? "var(--vt-text-tertiary)" : month.accent,
          fontSize: "20px", cursor: ws <= 1 ? "default" : "pointer",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>‹</button>
        <span style={{ flex: 1, textAlign: "center", fontSize: "13px", color: "var(--vt-text-tertiary)" }}>
          {month.name} {ws}–{we}
        </span>
        <button onClick={() => setWs(Math.min(month.days - 6, ws + 7))} disabled={we >= month.days} style={{
          width: "38px", height: "38px", borderRadius: "50%", flexShrink: 0,
          border: `1.5px solid ${we >= month.days ? "var(--vt-border)" : month.accent}`,
          background: "transparent", color: we >= month.days ? "var(--vt-text-tertiary)" : month.accent,
          fontSize: "20px", cursor: we >= month.days ? "default" : "pointer",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>›</button>
      </div>

      <div style={{ overflowX: "auto" }}>
        <div style={{ minWidth: `${196 + days.length * 44}px` }}>

          {/* Day headers */}
          <div style={{ display: "grid", gridTemplateColumns: `196px repeat(${days.length}, 44px)`, marginBottom: "12px" }}>
            <div />
            {days.map(d => (
              <div key={d} style={{ textAlign: "center", fontSize: "12px", color: d === todayDay ? month.accent : "var(--vt-text-tertiary)", fontWeight: d === todayDay ? "600" : "400" }}>{d}</div>
            ))}
          </div>

          {/* Habit rows */}
          {HABITS.map(habit => (
            <div key={habit.id} style={{ display: "grid", gridTemplateColumns: `196px repeat(${days.length}, 44px)`, alignItems: "center", marginBottom: "10px" }}>
              <div style={{ fontSize: "13px", color: "var(--vt-text-secondary)", display: "flex", gap: "8px", paddingRight: "12px" }}>
                <span>{habit.icon}</span>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{habit.name}</span>
              </div>
              {days.map(day => {
                const done = (habitData[day] || []).includes(habit.id);
                return (
                  <div key={day} style={{ display: "flex", justifyContent: "center" }}>
                    <button onClick={() => toggleHabit(day, habit.id)} style={{
                      width: "30px", height: "30px", borderRadius: "50%",
                      border: `2px solid ${done ? month.accent : "var(--vt-border)"}`,
                      background: done ? month.accent : "transparent",
                      cursor: "pointer", transition: "all 0.18s ease",
                      display: "flex", alignItems: "center", justifyContent: "center", padding: 0, flexShrink: 0,
                    }}>
                      {done && <span style={{ color: "#fff", fontSize: "13px", lineHeight: 1 }}>✓</span>}
                    </button>
                  </div>
                );
              })}
            </div>
          ))}

          {/* Divider */}
          <div style={{ height: "1px", background: "var(--vt-border)", margin: "14px 0 16px" }} />

          {/* Sleep row */}
          <div style={{ display: "grid", gridTemplateColumns: `196px repeat(${days.length}, 44px)`, alignItems: "center" }}>
            <div style={{ fontSize: "13px", color: "var(--vt-text-secondary)", display: "flex", gap: "8px", paddingRight: "12px" }}>
              <span>🌙</span><span>Hours Sleep</span>
            </div>
            {days.map(day => {
              const val    = sleepData[day];
              const hasVal = val !== undefined && val !== null && String(val) !== "";
              return (
                <div key={day} style={{ display: "flex", justifyContent: "center" }}>
                  <input
                    type="number" min="0" max="24" step="0.5"
                    value={hasVal ? val : ""}
                    onChange={e => updateSleep(day, e.target.value === "" ? null : parseFloat(e.target.value))}
                    placeholder="—"
                    style={{
                      width: "36px", height: "30px", textAlign: "center",
                      border: `1.5px solid ${hasVal ? month.accent : "var(--vt-border)"}`,
                      borderRadius: "8px", fontSize: "11px",
                      background: hasVal ? `${month.accent}18` : "transparent",
                      color: hasVal ? month.text : "var(--vt-text-tertiary)",
                      outline: "none", fontFamily: "'DM Sans', sans-serif", padding: "0 2px",
                    }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
