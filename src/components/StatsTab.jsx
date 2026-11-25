import { useState } from "react";
import { resolveMoodColor } from "./shapes/index.jsx";
import ExportSheet from "./ExportSheet.jsx";
import Card from "./layout/Card.jsx";

// ── SleepScatter ──────────────────────────────────────────────────────────────
function SleepScatter({ month, sleepData }) {
  const W = 300, H = 170, padL = 36, padB = 28, padT = 14, padR = 22;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  const points = Object.entries(sleepData)
    .map(([d, h]) => ({ day: parseInt(d), hours: parseFloat(h) }))
    .filter(p => !isNaN(p.hours) && p.hours >= 0);

  if (points.length === 0) {
    return (
      <div style={{ textAlign: "center", color: "var(--vt-text-tertiary)", fontSize: "13px", padding: "28px 0", fontStyle: "italic" }}>
        Log sleep in the Habits tab to see your chart
      </div>
    );
  }

  const maxH   = Math.max(10, ...points.map(p => p.hours));
  const xScale = d => padL + ((d - 1) / Math.max(month.days - 1, 1)) * chartW;
  const yScale = h => padT + chartH - (h / maxH) * chartH;
  const yTicks = [0, 2, 4, 6, 8, 10].filter(t => t <= maxH + 0.5);
  const xTicks = [1, Math.round(month.days * 0.33), Math.round(month.days * 0.67), month.days];
  const sorted = [...points].sort((a, b) => a.day - b.day);
  const avg    = points.reduce((s, p) => s + p.hours, 0) / points.length;

  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: "block" }}>
      {yTicks.map(t => (
        <g key={t}>
          <line x1={padL} y1={yScale(t)} x2={W - padR} y2={yScale(t)} stroke="var(--vt-border)" strokeWidth="1" />
          <text x={padL - 4} y={yScale(t) + 4} textAnchor="end" fontSize="8" fill="var(--vt-text-tertiary)" fontFamily="DM Sans,sans-serif">{t}h</text>
        </g>
      ))}
      <line x1={padL} y1={padT} x2={padL} y2={padT + chartH} stroke="var(--vt-border-strong)" strokeWidth="1.5" />
      <line x1={padL} y1={padT + chartH} x2={W - padR} y2={padT + chartH} stroke="var(--vt-border-strong)" strokeWidth="1.5" />
      {xTicks.map(d => (
        <text key={d} x={xScale(d)} y={H - 4} textAnchor="middle" fontSize="8" fill="var(--vt-text-tertiary)" fontFamily="DM Sans,sans-serif">{d}</text>
      ))}
      {points.length >= 3 && <line x1={padL} y1={yScale(avg)} x2={W - padR} y2={yScale(avg)} stroke={month.accent} strokeWidth="1.2" strokeDasharray="4,3" opacity="0.35" />}
      {sorted.length > 1 && <polyline points={sorted.map(p => `${xScale(p.day)},${yScale(p.hours)}`).join(" ")} fill="none" stroke={month.accent + "45"} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />}
      {points.map(({ day, hours }) => (
        <g key={day}>
          <circle cx={xScale(day)} cy={yScale(hours)} r="5" fill={month.accent} opacity="0.82" />
          <circle cx={xScale(day)} cy={yScale(hours)} r="2" fill="white" opacity="0.65" />
        </g>
      ))}
      {points.length >= 3 && <text x={W - padR + 2} y={yScale(avg) + 4} fontSize="7.5" fill={month.accent} fontFamily="DM Sans,sans-serif" opacity="0.6">avg</text>}
    </svg>
  );
}

// ── StatsTab ──────────────────────────────────────────────────────────────────
// Props:
//   month                — current month object
//   moodData             — { [day]: [mood_id, ...] }
//   habitData            — { [day]: [habit_id, ...] }
//   sleepData            — { [day]: number }
//   userMoods            — [{ mood_id, name, color }] from Supabase
// Bar track: a softened --vt-bg-tertiary so the filled part reads on a card.
const TRACK = "color-mix(in srgb, var(--vt-bg-tertiary) 70%, transparent)";

export default function StatsTab({ month, moodData, habitData, sleepData, userMoods, habits }) {
  const [exportOpen, setExportOpen] = useState(false);
  // Build mood counts keyed by mood_id
  const counts = {};
  userMoods.forEach(m => { counts[m.mood_id] = 0; });
  Object.values(moodData).forEach(arr =>
    (arr || []).forEach(id => { if (counts[id] !== undefined) counts[id]++; })
  );

  const totalMoodDays    = Object.keys(moodData).length;
  const totalMoodEntries = Object.values(counts).reduce((a, b) => a + b, 0);
  const topMood = totalMoodEntries > 0
    ? userMoods.find(m => m.mood_id === +Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0])
    : null;

  // Habit counts
 const hCounts = {};
habits.forEach(h => { hCounts[h.habit_id] = 0; });
Object.values(habitData).forEach(hs =>
  (hs || []).forEach(id => { if (hCounts[id] !== undefined) hCounts[id]++; })
);

  // Sleep average
  const sleepPoints = Object.values(sleepData).map(v => parseFloat(v)).filter(v => !isNaN(v) && v > 0);
  const avgSleep    = sleepPoints.length > 0
    ? (sleepPoints.reduce((a, b) => a + b, 0) / sleepPoints.length).toFixed(1)
    : null;

  const statCards = [
    { label: "Days Logged", val: `${totalMoodDays}/${month.days}` },
    { label: "Top Mood",    val: topMood ? topMood.name : "—" },
    ...(avgSleep ? [{ label: "Avg Sleep", val: `${avgSleep}h` }] : []),
  ];

  return (
    <div>
      {/* Summary cards */}
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${statCards.length}, 1fr)`, gap: "10px", marginBottom: "22px" }}>
        {statCards.map(s => (
          <Card key={s.label} accent={month.accent} style={{ padding: "14px 6px", textAlign: "center", marginBottom: 0 }}>
            <div style={{ fontSize: "17px", fontWeight: "600", fontFamily: "'Lora', serif", color: `color-mix(in srgb, ${month.text} var(--vt-month-text-weight), var(--vt-text-primary))`, marginBottom: "4px", fontVariantNumeric: "tabular-nums" }}>{s.val}</div>
            <div style={{ fontSize: "10px", color: "var(--vt-text-tertiary)", letterSpacing: "0.4px", textTransform: "uppercase" }}>{s.label}</div>
          </Card>
        ))}
      </div>

      {/* Mood distribution */}
      <h3 style={{ fontFamily: "'Lora', serif", fontSize: "14px", color: "var(--vt-text-tertiary)", fontWeight: "400", letterSpacing: "0.4px", margin: "0 0 10px" }}>Mood Distribution</h3>
      <Card accent={month.accent}>
      {userMoods.map(m => {
        const c   = counts[m.mood_id] ?? 0;
        const pct = totalMoodEntries > 0 ? (c / totalMoodEntries) * 100 : 0;
        const resolvedColor = resolveMoodColor(m.color);
        return (
          <div key={m.mood_id} style={{ marginBottom: "11px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "5px" }}>
              <span style={{ fontSize: "13px", color: "var(--vt-text-secondary)" }}>{m.name}</span>
              <span style={{ fontSize: "12px", color: "var(--vt-text-tertiary)", fontVariantNumeric: "tabular-nums" }}>{c} time{c !== 1 ? "s" : ""}</span>
            </div>
            <div style={{ background: TRACK, borderRadius: "6px", height: "7px", overflow: "hidden" }}>
              <div style={{ width: `${pct}%`, background: resolvedColor, borderRadius: "6px", height: "100%", transition: "width 0.7s ease" }} />
            </div>
          </div>
        );
      })}
      </Card>

      {/* Sleep chart */}
      <h3 style={{ fontFamily: "'Lora', serif", fontSize: "14px", color: "var(--vt-text-tertiary)", fontWeight: "400", letterSpacing: "0.4px", margin: "22px 0 10px" }}>Sleep This Month</h3>
      <Card accent={month.accent} style={{ padding: "14px 10px" }}>
        <SleepScatter month={month} sleepData={sleepData} />
      </Card>

      {/* Habit completion */}
      <h3 style={{ fontFamily: "'Lora', serif", fontSize: "14px", color: "var(--vt-text-tertiary)", fontWeight: "400", letterSpacing: "0.4px", margin: "22px 0 10px" }}>Habit Completion</h3>
      <Card accent={month.accent}>
      {habits.map(h => {
        const c   = hCounts[h.habit_id] ?? 0;
        const pct = (c / month.days) * 100;
        return (
          <div key={h.habit_id} style={{ marginBottom: "11px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "5px" }}>
              <span style={{ fontSize: "13px", color: "var(--vt-text-secondary)" }}>{h.icon && `${h.icon} `}{h.name}</span>
              <span style={{ fontSize: "12px", color: "var(--vt-text-tertiary)", fontVariantNumeric: "tabular-nums" }}>{c}/{month.days}</span>
            </div>
            <div style={{ background: TRACK, borderRadius: "6px", height: "7px", overflow: "hidden" }}>
              <div style={{ width: `${pct}%`, background: month.accent, borderRadius: "6px", height: "100%", transition: "width 0.7s ease", opacity: 0.75 }} />
            </div>
          </div>
        );
      })}
      </Card>

      {/* Export */}
      <div style={{ marginTop: "6px" }}>
        <button onClick={() => setExportOpen(true)} style={{
          width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px",
          padding: "13px 14px", borderRadius: "14px", border: "1px dashed var(--vt-border-strong)",
          background: "transparent", color: "var(--vt-text-primary)", cursor: "pointer",
          fontFamily: "'DM Sans', sans-serif", textAlign: "left",
        }}>
          <span style={{ fontSize: "13px", fontWeight: 600 }}>Export data</span>
          <span style={{ fontSize: "11px", color: "var(--vt-text-tertiary)" }}>CSV for a spreadsheet or your therapist ›</span>
        </button>
      </div>
      {exportOpen && <ExportSheet accent={month.accent} onClose={() => setExportOpen(false)} />}
    </div>
  );
}
