import { useState, useEffect } from "react";
import HabitDrawer from "./HabitDrawer.jsx";
import Card from "./layout/Card.jsx";

export default function HabitsTab({ month, monthIdx, year, habitData, sleepData, toggleHabit, updateSleep, userHabits, onHabitsChange, currentUser }) {
  const today    = new Date();
  const todayDay = today.getMonth() === monthIdx && today.getFullYear() === year ? today.getDate() : null;
  const initWS   = todayDay ? Math.max(1, Math.min(todayDay - 3, month.days - 6)) : 1;
  const [ws, setWs] = useState(initWS);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const init = todayDay ? Math.max(1, Math.min(todayDay - 3, month.days - 6)) : 1;
    setWs(init);
  }, [monthIdx]);

  const we   = Math.min(ws + 6, month.days);
  const days = Array.from({ length: we - ws + 1 }, (_, i) => ws + i);
  const totalCols = days.length; // always 7
  const COL_W_NUM = Math.max(44, Math.min(72, Math.floor((window.innerWidth - 190) / totalCols)));
  const COL_W = `${COL_W_NUM}px`;

  const ROW_H   = "44px";
  const TODAY_TINT = `color-mix(in srgb, ${month.accent} 9%, transparent)`;
  const LABEL_W = "130px";

  const rowStyle = {
    display: "flex",
    height: ROW_H,
    alignItems: "center",
  };

  const labelCellStyle = {
  height: "44px",        // ← add this
  width: LABEL_W,
  flexShrink: 0,
  fontSize: "13px",
  color: "var(--vt-text-secondary)",
  display: "flex",
  gap: "8px",
  alignItems: "center",
  paddingRight: "8px",
  overflow: "hidden",
};

  return (
    <div>
      <style>{`
        input[type=number]::-webkit-inner-spin-button,
        input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; }
        input[type=number] { -moz-appearance: textfield; }
        .habits-scroll::-webkit-scrollbar { display: none; }
        .habits-scroll { scrollbar-width: none; }
      `}</style>

      <Card accent={month.accent}>
      {/* Week navigation */}
      <div style={{ display: "flex", alignItems: "center", marginBottom: "14px" }}>
        <button onClick={() => setWs(Math.max(1, ws - 7))} disabled={ws <= 1} style={{
          width: "34px", height: "34px", borderRadius: "50%", flexShrink: 0, border: "none",
          background: "var(--vt-bg-secondary)", color: "var(--vt-text-secondary)", opacity: ws <= 1 ? 0.4 : 1,
          fontSize: "20px", cursor: ws <= 1 ? "default" : "pointer",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>‹</button>
        <span style={{ flex: 1, textAlign: "center", fontSize: "13px", color: "var(--vt-text-secondary)", fontVariantNumeric: "tabular-nums" }}>
          {month.name} {ws}–{we}
        </span>
        <button onClick={() => setWs(Math.min(month.days - 6, ws + 7))} disabled={we >= month.days} style={{
          width: "34px", height: "34px", borderRadius: "50%", flexShrink: 0, border: "none",
          background: "var(--vt-bg-secondary)", color: "var(--vt-text-secondary)", opacity: we >= month.days ? 0.4 : 1,
          fontSize: "20px", cursor: we >= month.days ? "default" : "pointer",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>›</button>
      </div>

      {/* Grid — label col fixed left, day cols scroll right */}
      <div style={{ display: "flex", justifyContent: "center" }}>
        <div style={{ display: "flex", width: "100%" }}>

          {/* Label column — never scrolls */}
          <div style={{ flexShrink: 0, width: LABEL_W }}>

            {/* Spacer for day header row */}
            <div style={{ height: ROW_H }} />

            {/* Habit labels */}
            {userHabits.map(habit => (
              <div key={habit.habit_id} style={labelCellStyle}>
                {habit.icon && <span style={{ fontSize: "15px", flexShrink: 0 }}>{habit.icon}</span>}
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{habit.name}</span>
              </div>
            ))}

            {/* Divider spacer */}
            <div style={{ height: "31px" }} />

            {/* Sleep label */}
            <div style={labelCellStyle}>
              <span style={{ fontSize: "15px", flexShrink: 0 }}>🌙</span>
              <span style={{ whiteSpace: "nowrap" }}>Hours Sleep</span>
            </div>

          </div>

          {/* Scrollable day columns */}
          <div className="habits-scroll" style={{ flex: 1, overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
            <div style={{ minWidth: `${days.length * 44}px` }}>

              {/* Day headers */}
              <div style={rowStyle}>
                {days.map(d => (
                  <div key={d} style={{
                    width: COL_W, flexShrink: 0, textAlign: "center",
                    background: d === todayDay ? TODAY_TINT : "transparent", borderRadius: "10px 10px 0 0",
                    display: "flex", alignItems: "center", justifyContent: "center", height: ROW_H,
                    fontSize: "12px",
                    color: d === todayDay ? month.accent : "var(--vt-text-tertiary)",
                    fontWeight: d === todayDay ? "600" : "400",
                  }}>{d}</div>
                ))}
              </div>

              {/* Habit rows */}
              {userHabits.map(habit => (
                <div key={habit.habit_id} style={rowStyle}>
                  {days.map(day => {
                    const done = (habitData[day] || []).includes(habit.habit_id);
                    return (
                      <div key={day} style={{ width: COL_W, flexShrink: 0, height: ROW_H, display: "flex", alignItems: "center", justifyContent: "center", background: day === todayDay ? TODAY_TINT : "transparent" }}>
                        <button onClick={() => toggleHabit(day, habit.habit_id)} aria-label={`${habit.name}, day ${day}`} aria-pressed={done} style={{
                          width: "30px", height: "30px", borderRadius: "50%",
                          border: `2px solid ${done ? month.accent : "var(--vt-border-strong)"}`,
                          background: done ? month.accent : "transparent",
                          cursor: "pointer", transition: "all 0.18s ease",
                          display: "flex", alignItems: "center", justifyContent: "center",
                          padding: 0, flexShrink: 0,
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
              <div style={rowStyle}>
                {days.map(day => {
                  const val    = sleepData[day];
                  const hasVal = val !== undefined && val !== null && String(val) !== "";
                  return (
                    <div key={day} style={{ width: COL_W, flexShrink: 0, height: ROW_H, display: "flex", alignItems: "center", justifyContent: "center", background: day === todayDay ? TODAY_TINT : "transparent", borderRadius: "0 0 10px 10px" }}>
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
      </div>

      </Card>

      {/* Edit habits */}
      <div style={{ textAlign: "center", marginTop: "4px", marginBottom: "12px" }}>
        <button
          onClick={() => setDrawerOpen(true)}
          style={{
            background: "var(--vt-bg-secondary)", border: "none", cursor: "pointer",
            fontSize: "12px", fontWeight: "500", color: "var(--vt-text-secondary)",
            fontFamily: "'DM Sans', sans-serif", padding: "7px 14px", borderRadius: "999px",
          }}
        >
          Edit habits
        </button>
      </div>

      {/* Habit drawer */}
      {drawerOpen && (
        <HabitDrawer
          habits={userHabits}
          onClose={() => setDrawerOpen(false)}
          onSave={() => {
            setDrawerOpen(false);
            onHabitsChange();
          }}
          currentUser={currentUser}
        />
      )}

    </div>
  );
}
