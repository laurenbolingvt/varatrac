import { useState, useEffect, useCallback, useMemo } from "react";
import { buildDaySlots, assembleReport } from "../data/weatherContent";

const S = {
  wrap: { minHeight: "100vh", background: "var(--vt-weather-bg)", paddingBottom: 120 },
  header: {
    padding: "28px 20px 16px", borderBottom: "1px solid var(--vt-weather-border)",
    display: "flex", alignItems: "flex-start", justifyContent: "space-between",
  },
  eyebrow: {
    fontSize: 10, fontWeight: 600, letterSpacing: "0.15em",
    textTransform: "uppercase", color: "var(--vt-accent)", marginBottom: 3,
  },
  title: {
    fontFamily: "'Lora', serif", fontStyle: "italic", fontSize: 22,
    fontWeight: 400, color: "var(--vt-weather-text)", lineHeight: 1.2,
  },
  subtitle: { fontSize: 12, color: "var(--vt-weather-muted)", marginTop: 5, fontWeight: 300 },
  pipsWrap: { padding: "12px 20px 0", display: "flex", gap: 5 },
  pip: (done) => ({
    flex: 1, height: 2, borderRadius: 2,
    background: done ? "var(--vt-accent)" : "var(--vt-weather-border)",
    transition: "background 0.35s ease",
  }),
  sectionLabel: {
    fontSize: 10, fontWeight: 600, letterSpacing: "0.12em",
    textTransform: "uppercase", color: "var(--vt-weather-muted)", padding: "18px 20px 8px",
  },
  card: (answered) => ({
    margin: "0 14px 10px",
    background: "var(--vt-weather-surface)",
    border: `1px solid ${answered ? "rgba(232,168,56,0.35)" : "var(--vt-weather-border)"}`,
    borderRadius: 14, overflow: "visible", transition: "border-color 0.3s",
  }),
  cardHeader: { padding: "13px 15px 9px", display: "flex", alignItems: "flex-start", gap: 10 },
  qIcon: { fontSize: 18, flexShrink: 0, width: 30, marginTop: 2, textAlign: "center" },
  qLabel: {
    fontSize: 9.5, fontWeight: 600, letterSpacing: "0.12em",
    textTransform: "uppercase", color: "var(--vt-accent)", marginBottom: 2,
  },
  qQuestion: {
    fontFamily: "'Lora', serif", fontStyle: "italic", fontSize: 13,
    color: "rgba(232,228,218,0.6)", lineHeight: 1.4,
  },
  optGrid: { padding: "0 12px 10px", display: "flex", flexWrap: "wrap", gap: 7 },
  optBtn: (sel) => ({
    padding: "6px 12px",
    background: sel ? "rgba(232,168,56,0.16)" : "var(--vt-weather-bg)",
    border: `1px solid ${sel ? "rgba(232,168,56,0.7)" : "var(--vt-weather-border)"}`,
    borderRadius: 20, cursor: "pointer",
    fontFamily: "'DM Sans', sans-serif", fontSize: 12,
    fontWeight: sel ? 500 : 400,
    color: sel ? "var(--vt-weather-text)" : "var(--vt-weather-muted)",
    transition: "all 0.2s ease", userSelect: "none",
  }),
  freeTextWrap: { padding: "0 12px 12px" },
  freeToggle: {
    fontSize: 11, color: "var(--vt-weather-muted)", cursor: "pointer",
    display: "flex", alignItems: "center", gap: 5, userSelect: "none",
  },
  textarea: {
    marginTop: 7, width: "100%", background: "var(--vt-weather-bg)",
    border: "1px solid var(--vt-weather-border)", borderRadius: 8, padding: "9px 11px",
    fontFamily: "'Lora', serif", fontStyle: "italic", fontSize: 13,
    color: "rgba(232,228,218,0.65)", resize: "none", outline: "none", minHeight: 56,
  },
  generateWrap: { padding: "8px 14px 18px" },
  generateBtn: (disabled) => ({
    width: "100%", padding: "15px 22px",
    background: disabled ? "rgba(232,168,56,0.35)" : "var(--vt-accent)",
    border: "none", borderRadius: 12,
    fontFamily: "'DM Sans', sans-serif", fontSize: 14, fontWeight: 600,
    color: disabled ? "rgba(0,0,0,0.4)" : "var(--vt-weather-bg)",
    cursor: disabled ? "not-allowed" : "pointer",
    display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
    transition: "all 0.2s ease",
  }),
  hint: { textAlign: "center", fontSize: 11, color: "var(--vt-weather-muted)", marginTop: 7 },
  reportSection: { margin: "0 14px", animation: "vtFadeUp 0.5s ease forwards" },
  reportCard: {
    background: "var(--vt-weather-bg)", border: "1px solid var(--vt-weather-border)",
    borderRadius: 16, overflow: "hidden",
  },
  reportHeader: {
    padding: "16px 18px 12px", display: "flex", alignItems: "flex-start",
    justifyContent: "space-between", borderBottom: "1px solid var(--vt-weather-border)",
  },
  reportEyebrow: {
    fontSize: 9, fontWeight: 600, letterSpacing: "0.18em",
    textTransform: "uppercase", color: "var(--vt-accent)", marginBottom: 3,
  },
  reportTitle: { fontFamily: "'Lora', serif", fontWeight: 400, fontSize: 14, color: "var(--vt-weather-text)" },
  badge: {
    fontSize: 9, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase",
    padding: "3px 8px", borderRadius: 20, background: "var(--vt-weather-surface)",
    border: "1px solid var(--vt-weather-border)", color: "var(--vt-weather-muted)", whiteSpace: "nowrap",
  },
  reportBody: { padding: "16px 18px 18px" },
  reportText: {
    fontFamily: "'Lora', serif", fontStyle: "italic", fontSize: 14.5,
    lineHeight: 1.75, color: "rgba(232,228,218,0.75)",
  },
  chipsWrap: {
    padding: "12px 18px 16px", borderTop: "1px solid var(--vt-weather-border)",
    display: "flex", flexWrap: "wrap", gap: 6,
  },
  chip: {
    fontSize: 11, padding: "3px 9px", background: "var(--vt-weather-surface)",
    border: "1px solid var(--vt-weather-border)", borderRadius: 14, color: "var(--vt-weather-muted)",
    display: "flex", alignItems: "center", gap: 4,
  },
  actionsRow: { padding: "0 18px 16px", display: "flex", gap: 8 },
  actionBtn: {
    flex: 1, padding: 10, background: "var(--vt-weather-surface)", border: "1px solid var(--vt-weather-border)",
    borderRadius: 8, fontFamily: "'DM Sans', sans-serif", fontSize: 12,
    color: "var(--vt-weather-muted)", cursor: "pointer", textAlign: "center",
  },
  overlay: {
    position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)",
    display: "flex", alignItems: "center", justifyContent: "center", zIndex: 200, padding: 24,
  },
  overlayCard: {
    background: "var(--vt-weather-surface)", border: "1px solid var(--vt-weather-border)",
    borderRadius: 16, padding: "28px 24px", maxWidth: 320, width: "100%",
  },
  overlayTitle: {
    fontFamily: "'Lora', serif", fontStyle: "italic", fontSize: 16,
    color: "var(--vt-weather-text)", marginBottom: 10, lineHeight: 1.4,
  },
  overlayBody: { fontSize: 13, color: "var(--vt-weather-muted)", lineHeight: 1.6, marginBottom: 20 },
  overlayBtns: { display: "flex", gap: 10 },
  overlayCancel: {
    flex: 1, padding: "11px 0", background: "transparent",
    border: "1px solid var(--vt-weather-border)", borderRadius: 9,
    fontFamily: "'DM Sans', sans-serif", fontSize: 13, color: "var(--vt-weather-muted)", cursor: "pointer",
  },
  overlayConfirm: {
    flex: 1, padding: "11px 0", background: "var(--vt-accent)", border: "none", borderRadius: 9,
    fontFamily: "'DM Sans', sans-serif", fontSize: 13, fontWeight: 600,
    color: "var(--vt-weather-bg)", cursor: "pointer",
  },
};

const MONTHS = ["January","February","March","April","May","June",
                "July","August","September","October","November","December"];
const DAYS = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];

export default function WeatherTab({ year, month, day, dayData, onSave }) {
  // month is 1-indexed
  const slots = useMemo(() => buildDaySlots(year, month, day), [year, month, day]);
  const existingReport = dayData?.weather_report || null;

  const makeSelections = (existing, sl) =>
    existing?.answers
      ? { ...existing.answers }
      : Object.fromEntries(sl.map((_, i) => [`q${i}`, null]));

  const makeFreeTexts = (existing, sl) =>
    existing?.freeText
      ? { ...existing.freeText }
      : Object.fromEntries(sl.map((_, i) => [`q${i}`, ""]));

  const [selections, setSelections] = useState(() => makeSelections(existingReport, slots));
  const [freeTexts, setFreeTexts]   = useState(() => makeFreeTexts(existingReport, slots));
  const [openFree, setOpenFree]     = useState({});
  const [report, setReport]         = useState(existingReport?.report || null);
  const [issued, setIssued]         = useState(!!existingReport?.report);
  const [showRedoConfirm, setShowRedoConfirm] = useState(false);
  const [saving, setSaving]         = useState(false);

  useEffect(() => {
    const sl = buildDaySlots(year, month, day);
    const ex = dayData?.weather_report || null;
    setSelections(makeSelections(ex, sl));
    setFreeTexts(makeFreeTexts(ex, sl));
    setReport(ex?.report || null);
    setIssued(!!ex?.report);
    setOpenFree({});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month, day]);

  const answeredCount = slots.filter((_, i) =>
    selections[`q${i}`] || freeTexts[`q${i}`]?.trim()
  ).length;

  const REQUIRED = 4;
  const canGenerate = !issued && answeredCount >= REQUIRED;

  const handleSelect = (qIdx, val) => {
    if (issued) return;
    setSelections(prev => ({ ...prev, [`q${qIdx}`]: prev[`q${qIdx}`] === val ? null : val }));
  };

  const handleFreeText = (qIdx, val) => {
    setFreeTexts(prev => ({ ...prev, [`q${qIdx}`]: val }));
  };

  const toggleFree = (qIdx) => {
    if (issued) return;
    setOpenFree(prev => ({ ...prev, [qIdx]: !prev[qIdx] }));
  };

  const handleGenerate = useCallback(async () => {
    const text = assembleReport(selections, freeTexts, slots);
    setReport(text);
    setIssued(true);
    const payload = {
      answers: { ...selections },
      freeText: { ...freeTexts },
      slotKeys: slots.map(s => s.key),
      report: text,
      generatedAt: new Date().toISOString(),
      mode: "template",
    };
    setSaving(true);
    await onSave({ weather_report: payload });
    setSaving(false);
  }, [selections, freeTexts, slots, onSave]);

  const handleRedoConfirm = () => {
    setShowRedoConfirm(false);
    setSelections(Object.fromEntries(slots.map((_, i) => [`q${i}`, null])));
    setFreeTexts(Object.fromEntries(slots.map((_, i) => [`q${i}`, ""])));
    setOpenFree({});
    setReport(null);
    setIssued(false);
  };

  const dateObj = new Date(year, month - 1, day);
  const dateStr = `${DAYS[dateObj.getDay()]}, ${MONTHS[month - 1]} ${day}, ${year}`;

  return (
    <div style={S.wrap}>
      <style>{`@keyframes vtFadeUp { from { opacity:0; transform:translateY(14px); } to { opacity:1; transform:translateY(0); } }`}</style>

      <div style={S.header}>
        <div>
          <div style={S.eyebrow}>Varatrac</div>
          <div style={S.title}>Internal Weather</div>
          <div style={S.subtitle}>{dateStr}</div>
        </div>
        <div style={{ fontSize: 26, marginTop: 2 }}>🌤</div>
      </div>

      <div style={S.pipsWrap}>
        {slots.map((_, i) => (
          <div key={i} style={S.pip(!!(selections[`q${i}`] || freeTexts[`q${i}`]?.trim()))} />
        ))}
      </div>

      <div style={S.sectionLabel}>Today's Conditions</div>

      {slots.map((slot, qIdx) => {
        const answered = !!(selections[`q${qIdx}`] || freeTexts[`q${qIdx}`]?.trim());
        const isRare = !["morning","pressure","visibility","storm","sunny","evening"].includes(slot.key);
        return (
          <div key={slot.key} style={S.card(answered)}>
            <div style={S.cardHeader}>
              <div style={S.qIcon}>{slot.icon}</div>
              <div>
                <div style={S.qLabel}>
                  {slot.label}
                  {isRare && (
                    <span style={{
                      marginLeft: 6, fontSize: 8,
                      background: "rgba(232,168,56,0.15)",
                      border: "1px solid rgba(232,168,56,0.4)",
                      borderRadius: 10, padding: "1px 6px", letterSpacing: "0.08em",
                    }}>rare</span>
                  )}
                </div>
                <div style={S.qQuestion}>{slot.question}</div>
              </div>
            </div>
            <div style={S.optGrid}>
              {slot.displayOptions.map(opt => (
                <button key={opt} style={S.optBtn(selections[`q${qIdx}`] === opt)}
                  onClick={() => handleSelect(qIdx, opt)}>
                  {opt}
                </button>
              ))}
            </div>
            <div style={S.freeTextWrap}>
              <div style={S.freeToggle} onClick={() => toggleFree(qIdx)}>
                <span style={{
                  display: "inline-block", fontSize: 9, opacity: 0.6,
                  transform: openFree[qIdx] ? "rotate(90deg)" : "none",
                  transition: "transform 0.2s",
                }}>▶</span>
                <span>or describe in your own words</span>
              </div>
              {openFree[qIdx] && (
                <textarea style={S.textarea} rows={2} readOnly={issued}
                  value={freeTexts[`q${qIdx}`] || ""}
                  placeholder={`The ${slot.label.toLowerCase()} felt like…`}
                  onChange={e => handleFreeText(qIdx, e.target.value)}
                />
              )}
            </div>
          </div>
        );
      })}

      <div style={S.generateWrap}>
        <button style={S.generateBtn(!canGenerate)} disabled={!canGenerate} onClick={handleGenerate}>
          {issued ? "✓ Report Issued" : saving ? "Saving…" : "🌤 Issue Today's Weather Report"}
        </button>
        <div style={S.hint}>
          {issued
            ? "Report saved — tap Redo below to change it."
            : answeredCount >= REQUIRED
            ? `${answeredCount}/${slots.length} conditions observed — ready to issue.`
            : `${answeredCount}/${slots.length} observed — ${REQUIRED - answeredCount} more to unlock your forecast.`}
        </div>
      </div>

      {report && (
        <div style={S.reportSection}>
          <div style={S.sectionLabel}>Today's Forecast</div>
          <div style={S.reportCard}>
            <div style={S.reportHeader}>
              <div>
                <div style={S.reportEyebrow}>Internal Weather Report</div>
                <div style={S.reportTitle}>{dateStr}</div>
              </div>
              <div style={S.badge}>◦ template</div>
            </div>
            <div style={S.reportBody}>
              <div style={S.reportText}>{report}</div>
            </div>
            <div style={S.chipsWrap}>
              {slots.map((slot, i) => {
                const val = selections[`q${i}`] || (freeTexts[`q${i}`] ? "custom note" : null);
                if (!val) return null;
                const short = val.length > 26 ? val.slice(0,24) + "…" : val;
                return (
                  <div key={slot.key} style={S.chip}>
                    <span>{slot.icon}</span><span>{short}</span>
                  </div>
                );
              })}
            </div>
            <div style={S.actionsRow}>
              <div style={S.actionBtn} onClick={() => setShowRedoConfirm(true)}>Redo</div>
            </div>
          </div>
        </div>
      )}

      {showRedoConfirm && (
        <div style={S.overlay} onClick={() => setShowRedoConfirm(false)}>
          <div style={S.overlayCard} onClick={e => e.stopPropagation()}>
            <div style={S.overlayTitle}>Clear today's forecast?</div>
            <div style={S.overlayBody}>
              Your answers and report will be erased and you'll start fresh. This can't be undone.
            </div>
            <div style={S.overlayBtns}>
              <button style={S.overlayCancel} onClick={() => setShowRedoConfirm(false)}>Keep it</button>
              <button style={S.overlayConfirm} onClick={handleRedoConfirm}>Start over</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
