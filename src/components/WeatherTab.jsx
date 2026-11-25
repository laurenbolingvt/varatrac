import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { buildDaySlots, getSeason, canGenerateReport } from "../data/weatherContent";
import { supabase } from "../supabase.js";

// Stars only exist in dark mode. Inline styles can't carry a media query, so this
// is a <style> block (same precedent as the keyframes below).
const SKY_CSS = `
@media (prefers-color-scheme: dark) {
  .vt-sky::before {
    content: ""; position: absolute; inset: 0; pointer-events: none;
    background-size: 260px 260px; /* the sky is tall, so tile the stars */
    background-image:
      radial-gradient(1px 1px at 12% 6%,  rgba(255,255,255,.55), transparent),
      radial-gradient(1.5px 1.5px at 84% 11%, rgba(255,255,255,.65), transparent),
      radial-gradient(1px 1px at 47% 3%,  rgba(255,255,255,.45), transparent),
      radial-gradient(1px 1px at 68% 34%, rgba(255,255,255,.4),  transparent),
      radial-gradient(1px 1px at 26% 48%, rgba(255,255,255,.35), transparent),
      radial-gradient(1.5px 1.5px at 93% 61%, rgba(255,255,255,.5), transparent),
      radial-gradient(1px 1px at 8% 72%,  rgba(255,255,255,.3),  transparent),
      radial-gradient(1px 1px at 55% 88%, rgba(255,255,255,.4),  transparent),
      radial-gradient(1px 1px at 38% 66%, rgba(255,255,255,.3),  transparent);
  }
}`;

// ─── Styles ──────────────────────────────────────────────────────────────────

const S = {
  // Full-bleed sky: pale by day, night sky (with stars, see SKY_CSS) in dark mode.
  wrap: {
    position: "relative", overflow: "hidden",
    background: "linear-gradient(180deg, var(--vt-weather-bg), var(--vt-weather-surface))",
    borderTop: "1px solid var(--vt-weather-border)",
    borderBottom: "1px solid var(--vt-weather-border)",
    paddingBottom: 24,
  },
  // Content is capped and centred; sits above the stars.
  inner: { position: "relative", maxWidth: 720, margin: "0 auto" },
  header: {
    padding: "28px 20px 16px", borderBottom: "1px solid var(--vt-weather-border)",
    display: "flex", alignItems: "flex-start", justifyContent: "space-between",
  },
  eyebrow: {
    fontSize: 10, fontWeight: 600, letterSpacing: "0.15em",
    textTransform: "uppercase", color: "var(--vt-weather-eyebrow)", marginBottom: 3,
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
    background: "var(--vt-weather-card)",
    border: `1px solid ${answered ? "rgba(200,169,110,0.35)" : "var(--vt-weather-border)"}`,
    borderRadius: 14, overflow: "visible", transition: "border-color 0.3s",
  }),
  cardHeader: { padding: "13px 15px 9px", display: "flex", alignItems: "flex-start", gap: 10 },
  qIcon: { fontSize: 18, flexShrink: 0, width: 30, marginTop: 2, textAlign: "center" },
  qLabel: {
    fontSize: 9.5, fontWeight: 600, letterSpacing: "0.12em",
    textTransform: "uppercase", color: "var(--vt-weather-eyebrow)", marginBottom: 2,
    display: "flex", alignItems: "center", gap: 5,
  },
  qCheck: {
    display: "inline-flex", alignItems: "center", justifyContent: "center",
    width: 13, height: 13, borderRadius: "50%",
    background: "var(--vt-accent)", color: "var(--vt-accent-text)",
    fontSize: 8, lineHeight: 1,
    animation: "vtCheckPop 0.25s cubic-bezier(0.34,1.56,0.64,1)",
  },
  qQuestion: {
    fontFamily: "'Lora', serif", fontStyle: "italic", fontSize: 13,
    color: "var(--vt-weather-muted)", lineHeight: 1.4,
  },
  optGrid: { padding: "0 12px 10px", display: "flex", flexWrap: "wrap", gap: 7 },
  optBtn: (sel) => ({
    padding: "6px 12px",
    background: sel ? "var(--vt-weather-select-bg)" : "transparent",
    border: `1px solid ${sel ? "var(--vt-accent)" : "var(--vt-weather-border)"}`,
    borderRadius: 20, cursor: "pointer",
    fontFamily: "'DM Sans', sans-serif", fontSize: 12,
    fontWeight: sel ? 500 : 400,
    color: sel ? "var(--vt-weather-select-text)" : "var(--vt-weather-text)",
    transform: sel ? "scale(1.04)" : "scale(1)",
    transition: "transform 0.18s cubic-bezier(0.34,1.56,0.64,1), background 0.2s ease, border-color 0.2s ease",
    userSelect: "none",
  }),
  freeTextWrap: { padding: "0 12px 12px" },
  freeToggle: {
    fontSize: 11, color: "var(--vt-weather-muted)", cursor: "pointer",
    display: "flex", alignItems: "center", gap: 5, userSelect: "none",
  },
  textarea: {
    marginTop: 7, width: "100%", background: "var(--vt-weather-surface)",
    border: "1px solid var(--vt-weather-border)", borderRadius: 8, padding: "9px 11px",
    fontFamily: "'Lora', serif", fontStyle: "italic", fontSize: 13,
    color: "var(--vt-weather-muted)", resize: "none", outline: "none", minHeight: 56,
  },
  generateWrap: { padding: "8px 14px 18px" },
  generateBtn: (disabled) => ({
    width: "100%", padding: "15px 22px",
    background: disabled ? "rgba(200,169,110,0.35)" : "var(--vt-accent)",
    border: "none", borderRadius: 12,
    fontFamily: "'DM Sans', sans-serif", fontSize: 14, fontWeight: 600,
    color: disabled ? "rgba(0,0,0,0.4)" : "var(--vt-accent-text)",
    cursor: disabled ? "not-allowed" : "pointer",
    display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
    transition: "all 0.2s ease",
  }),
  hint: { textAlign: "center", fontSize: 11, color: "var(--vt-weather-muted)", marginTop: 7 },
  reportSection: { margin: "0 14px", animation: "vtFadeUp 0.5s ease forwards" },
  reportCard: {
    background: "var(--vt-weather-surface)", border: "1px solid var(--vt-weather-border)",
    borderRadius: 16, overflow: "hidden",
  },
  reportHeader: {
    padding: "16px 18px 12px", display: "flex", alignItems: "flex-start",
    justifyContent: "space-between", borderBottom: "1px solid var(--vt-weather-border)",
  },
  reportEyebrow: {
    fontSize: 9, fontWeight: 600, letterSpacing: "0.18em",
    textTransform: "uppercase", color: "var(--vt-weather-eyebrow)", marginBottom: 3,
  },
  reportTitle: { fontFamily: "'Lora', serif", fontWeight: 400, fontSize: 14, color: "var(--vt-weather-text)" },
  reportBody: { padding: "16px 18px 18px" },
  reportText: {
    fontFamily: "'Lora', serif", fontStyle: "italic", fontSize: 14.5,
    lineHeight: 1.75, color: "var(--vt-weather-muted)",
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
    flex: 1, padding: 10, background: "var(--vt-weather-surface)",
    border: "1px solid var(--vt-weather-border)", borderRadius: 8,
    fontFamily: "'DM Sans', sans-serif", fontSize: 12,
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
    fontFamily: "'DM Sans', sans-serif", fontSize: 13,
    color: "var(--vt-weather-muted)", cursor: "pointer",
  },
  overlayConfirm: {
    flex: 1, padding: "11px 0", background: "var(--vt-accent)", border: "none", borderRadius: 9,
    fontFamily: "'DM Sans', sans-serif", fontSize: 13, fontWeight: 600,
    color: "var(--vt-accent-text)", cursor: "pointer",
  },
};

// ─── Sub-components ───────────────────────────────────────────────────────────

function LimitNotice({ count }) {
  const atLimit = count >= 2;
  return (
    <div style={{
      margin: "0 14px 10px",
      display: "flex", alignItems: "flex-start", gap: 8,
      padding: "10px 12px",
      background: "rgba(212,168,83,0.10)",
      border: "1px solid rgba(212,168,83,0.30)",
      borderRadius: 10, fontSize: 12,
      color: "var(--vt-weather-eyebrow)", lineHeight: 1.5,
    }}>
      <span style={{ flexShrink: 0, marginTop: 1 }}>◈</span>
      <span style={{ flex: 1 }}>
        {atLimit
          ? "You've used both of today's reports. A fresh forecast awaits you tomorrow."
          : `Reports are limited to 2 per day. You have ${2 - count} remaining today.`}
      </span>
      <div style={{ display: "flex", gap: 5, alignItems: "center", flexShrink: 0 }}>
        {[0, 1].map(i => (
          <div key={i} style={{
            width: 7, height: 7, borderRadius: "50%",
            background: "var(--vt-accent)",
            opacity: i < count ? 1 : 0.25,
          }} />
        ))}
      </div>
    </div>
  );
}

function LoadingState() {
  return (
    <div style={{
      margin: "0 14px 10px",
      display: "flex", flexDirection: "column", alignItems: "center",
      justifyContent: "center", gap: 14, padding: "28px 20px",
      background: "var(--vt-weather-card)",
      border: "1px solid var(--vt-weather-border)", borderRadius: 14,
    }}>
      <div style={{ width: 36, height: 36, position: "relative" }}>
        <style>{`
          @keyframes vt-spin   { to { transform: rotate(360deg);  } }
          @keyframes vt-spin-r { to { transform: rotate(-360deg); } }
          .vt-ring-outer {
            position:absolute; inset:0; border-radius:50%;
            border:2px solid transparent;
            border-top-color:var(--vt-accent,#d4a853);
            animation:vt-spin 1.4s linear infinite;
          }
          .vt-ring-inner {
            position:absolute; inset:6px; border-radius:50%;
            border:1.5px solid transparent;
            border-top-color:rgba(212,168,83,0.35);
            animation:vt-spin-r 2s linear infinite;
          }
        `}</style>
        <div className="vt-ring-outer" />
        <div className="vt-ring-inner" />
      </div>
      <p style={{
        fontFamily: "'Lora', serif", fontStyle: "italic",
        fontSize: 13, color: "var(--vt-weather-muted)", textAlign: "center", margin: 0,
      }}>
        Reading the atmosphere…
      </p>
    </div>
  );
}

// ─── Constants ────────────────────────────────────────────────────────────────

const MONTHS = ["January","February","March","April","May","June",
                "July","August","September","October","November","December"];
const DAYS   = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];

// ─── Main Component ───────────────────────────────────────────────────────────

export default function WeatherTab({ year, month, day, dayData, onSave }) {
  // month is 1-indexed
  const season         = getSeason(month);
  const slots          = useMemo(() => buildDaySlots(year, month, day, season), [year, month, day, season]);
  const existingReport = dayData?.weather_report || null;

  // ── Initializers (same as Guide 05) ──────────────────────────────────────
  const makeSelections = (existing, sl) =>
    existing?.answers
      ? { ...existing.answers }
      : Object.fromEntries(sl.map((_, i) => [`q${i}`, null]));

  const makeFreeTexts = (existing, sl) =>
    existing?.freeText
      ? { ...existing.freeText }
      : Object.fromEntries(sl.map((_, i) => [`q${i}`, ""]));

  // ── State ─────────────────────────────────────────────────────────────────
  const [selections, setSelections]         = useState(() => makeSelections(existingReport, slots));
  const [freeTexts, setFreeTexts]           = useState(() => makeFreeTexts(existingReport, slots));
  const [openFree, setOpenFree]             = useState({});
  const [report, setReport]                 = useState(existingReport?.report || null);
  const [issued, setIssued]                 = useState(!!existingReport?.report);
  const [generationCount, setGenerationCount] = useState(0); // filled from the server on mount
  const [generatedAt, setGeneratedAt]       = useState(existingReport?.generated_at || null);
  const [showRedoConfirm, setShowRedoConfirm] = useState(false);
  const [loading, setLoading]               = useState(false);
  const [error, setError]                   = useState(null);
  const cardRefs                            = useRef([]);

  // ── Server-authoritative usage ────────────────────────────────────────────
  // The daily cap lives in Postgres, keyed by the database's (UTC) date and
  // shared across every day's entry — so the count shown here must come from
  // there, not from the saved entry's own generation_count.
  useEffect(() => {
    let cancelled = false;
    const utcToday = new Date().toISOString().slice(0, 10);
    supabase
      .from("weather_generation_counts")
      .select("count")
      .eq("gen_date", utcToday)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled || error) return;
        setGenerationCount(data?.count ?? 0);
      });
    return () => { cancelled = true; };
  }, []);

  // ── Sync on day/month/year change ────────────────────────────────────────
  useEffect(() => {
    const sl = buildDaySlots(year, month, day, season);
    const ex = dayData?.weather_report || null;
    setSelections(makeSelections(ex, sl));
    setFreeTexts(makeFreeTexts(ex, sl));
    setReport(ex?.report || null);
    setIssued(!!ex?.report);
    setGeneratedAt(ex?.generated_at || null);
    setOpenFree({});
    setError(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month, day, season]);

  // ── Derived ───────────────────────────────────────────────────────────────
  const answeredCount = slots.filter((_, i) =>
    selections[`q${i}`] || freeTexts[`q${i}`]?.trim()
  ).length;

  const REQUIRED    = 4;
  const { atLimit, canGenerate } = canGenerateReport({
    answeredCount, loading, generationCount, required: REQUIRED, max: 2,
  });
  const showNotice  = generationCount > 0;

  // ── Scroll to the next unanswered card after a selection ─────────────────
  const scrollToNextUnanswered = useCallback((fromIdx) => {
    for (let i = fromIdx + 1; i < slots.length; i++) {
      const already = selections[`q${i}`] || freeTexts[`q${i}`]?.trim();
      if (!already) {
        cardRefs.current[i]?.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
    }
  }, [slots, selections, freeTexts]);

  // ── Handlers (question interaction — identical to Guide 05) ──────────────
  const handleSelect = (qIdx, val) => {
    if (issued && atLimit) return;           // locked at limit only
    const wasAnswered = !!selections[`q${qIdx}`];
    const newVal = selections[`q${qIdx}`] === val ? null : val;
    setSelections(prev => ({ ...prev, [`q${qIdx}`]: newVal }));
    if (!wasAnswered && newVal) {
      setTimeout(() => scrollToNextUnanswered(qIdx), 260);
    }
  };

  const handleFreeText = (qIdx, val) => {
    setFreeTexts(prev => ({ ...prev, [`q${qIdx}`]: val }));
  };

  const toggleFree = (qIdx) => {
    if (issued && atLimit) return;
    setOpenFree(prev => ({ ...prev, [qIdx]: !prev[qIdx] }));
  };

  // ── Date string ───────────────────────────────────────────────────────────
  const dateObj = new Date(year, month - 1, day);
  const dateStr = `${DAYS[dateObj.getDay()]}, ${MONTHS[month - 1]} ${day}, ${year}`;

  // ── Generate — calls /api/weather instead of assembleReport ──────────────
  const handleGenerate = useCallback(async () => {
    if (!canGenerate) return;
    setLoading(true);
    setError(null);

    // Build the answers object the API expects, using slot keys not q-indices
    const answers = {};
    slots.forEach((slot, i) => {
      answers[slot.key] = selections[`q${i}`] || freeTexts[`q${i}`]?.trim() || "";
    });

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("You need to be signed in to generate a report.");

      const res  = await fetch("/api/weather", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ answers, date: dateStr, season }),
      });
      const data = await res.json();

      if (typeof data.used === "number") setGenerationCount(data.used);
      if (!res.ok || !data.report) {
        throw new Error(data.error || "Something went wrong generating your report.");
      }

      const newCount = typeof data.used === "number" ? data.used : generationCount + 1;
      const now      = new Date().toISOString();

      setReport(data.report);
      setIssued(true);
      setGeneratedAt(now);

      const payload = {
        answers:          { ...selections },
        freeText:         { ...freeTexts },
        slotKeys:         slots.map(s => s.key),
        report:           data.report,
        generation_count: newCount,
        generated_at:     now,
        mode:             "ai",
      };

      await onSave({ weather_report: payload });

    } catch (err) {
      setError(err.message || "Unable to generate report. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [canGenerate, slots, selections, freeTexts, generationCount, onSave, dateStr, season]);

  // ── Redo (clear all — same as Guide 05, also resets AI state) ────────────
  const handleRedoConfirm = () => {
    setShowRedoConfirm(false);
    setSelections(Object.fromEntries(slots.map((_, i) => [`q${i}`, null])));
    setFreeTexts(Object.fromEntries(slots.map((_, i) => [`q${i}`, ""])));
    setOpenFree({});
    setReport(null);
    setIssued(false);
    // Persist the clear, otherwise a reload brings the old report back.
    // generationCount is NOT reset — redo doesn't refund a generation.
    onSave({ weather_report: null });
  };

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="vt-sky" style={S.wrap}>
      <div style={S.inner}>
      <style>{SKY_CSS}</style>
      <style>{`
        @keyframes vtFadeUp { from { opacity:0; transform:translateY(14px); } to { opacity:1; transform:translateY(0); } }
        @keyframes vtCheckPop { from { transform:scale(0); opacity:0; } to { transform:scale(1); opacity:1; } }
      `}</style>

      <div style={S.sectionLabel}>Today's Conditions</div>

      {/* Question cards — identical to Guide 05 */}
      {slots.map((slot, qIdx) => {
        const answered = !!(selections[`q${qIdx}`] || freeTexts[`q${qIdx}`]?.trim());
        const isRare   = !["morning","pressure","visibility","storm","sunny","evening"].includes(slot.key);
        return (
          <div key={slot.key} ref={el => (cardRefs.current[qIdx] = el)} style={S.card(answered)}>
            <div style={S.cardHeader}>
              <div>
                <div style={S.qLabel}>
                  {slot.label}
                  {answered && <span style={S.qCheck}>✓</span>}
                  {isRare && (
                    <span style={{
                      marginLeft: 6, fontSize: 8,
                      background: "rgba(200,169,110,0.15)",
                      border: "1px solid rgba(200,169,110,0.4)",
                      borderRadius: 10, padding: "1px 6px", letterSpacing: "0.08em",
                    }}>rare</span>
                  )}
                </div>
                <div style={S.qQuestion}>{slot.question}</div>
              </div>
            </div>
            <div style={S.optGrid}>
              {slot.displayOptions.map((opt, oi) => (
                <button key={opt} style={S.optBtn(selections[`q${qIdx}`] === opt)}
                  onClick={() => handleSelect(qIdx, opt)}>
                  {slot.displayLabels[oi]}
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
                <textarea style={S.textarea} rows={2}
                  readOnly={issued && atLimit}
                  value={freeTexts[`q${qIdx}`] || ""}
                  placeholder={`The ${slot.label.toLowerCase()} felt like…`}
                  onChange={e => handleFreeText(qIdx, e.target.value)}
                />
              )}
            </div>
          </div>
        );
      })}

      <div style={S.pipsWrap}>
        {slots.map((_, i) => (
          <div key={i} style={S.pip(!!(selections[`q${i}`] || freeTexts[`q${i}`]?.trim()))} />
        ))}
      </div>
      {answeredCount < REQUIRED && (
        <div style={{ padding: "12px 14px 0", textAlign: "center", fontSize: 12, color: "var(--vt-weather-muted)" }}>
          {answeredCount}/6 observed — {6 - answeredCount} more to unlock your forecast
        </div>
      )}

      {/* Limit notice — appears after first generation */}
      {showNotice && <LimitNotice count={generationCount} />}

      {/* Error */}
      {error && (
        <div style={{
          margin: "0 14px 10px", padding: "10px 12px",
          background: "rgba(180,80,80,0.12)", border: "1px solid rgba(180,80,80,0.3)",
          borderRadius: 8, fontSize: 12, color: "#e07070",
        }}>
          {error}
        </div>
      )}

      {/* Loading spinner */}
      {loading && <LoadingState />}

      {/* Generate / status button */}
      {!loading && answeredCount >= REQUIRED && (
        <div style={S.generateWrap}>
          <button
            style={S.generateBtn(!canGenerate)}
            disabled={!canGenerate}
            onClick={handleGenerate}
          >
            {atLimit
              ? "✓ Report Issued"
              : issued
              ? "✦ Regenerate Report"
              : "✦ Generate Report"}
          </button>
          <div style={S.hint}>
            {atLimit
              ? "You've reached today's limit — come back tomorrow."
              : issued
              ? "Report saved — regenerate or tap Redo below to start over."
              : `${answeredCount}/${slots.length} conditions observed — ready to issue.`}
          </div>
        </div>
      )}

      {/* Report card */}
      {report && !loading && (
        <div style={S.reportSection}>
          <div style={S.sectionLabel}>Today's Forecast</div>
          <div style={S.reportCard}>
            <div style={S.reportHeader}>
              <div>
                <div style={S.reportEyebrow}>Internal Weather Report</div>
                <div style={S.reportTitle}>{dateStr}</div>
              </div>
            </div>
            <div style={S.reportBody}>
              <div style={S.reportText}>{report}</div>
            </div>
            <div style={S.chipsWrap}>
              {slots.map((slot, i) => {
                const val = selections[`q${i}`] || (freeTexts[`q${i}`]?.trim() ? "custom note" : null);
                if (!val) return null;
                const short = val.length > 26 ? val.slice(0, 24) + "…" : val;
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

      {/* Redo confirmation — identical to Guide 05 */}
      {showRedoConfirm && (
        <div style={S.overlay} onClick={() => setShowRedoConfirm(false)}>
          <div style={S.overlayCard} onClick={e => e.stopPropagation()}>
            <div style={S.overlayTitle}>Clear today's forecast?</div>
            <div style={S.overlayBody}>
              Your answers and report will be erased and you'll start fresh.
              This can't be undone — and won't refund a generation.
            </div>
            <div style={S.overlayBtns}>
              <button style={S.overlayCancel} onClick={() => setShowRedoConfirm(false)}>Keep it</button>
              <button style={S.overlayConfirm} onClick={handleRedoConfirm}>Start over</button>
            </div>
          </div>
        </div>
      )}

      </div>
    </div>
  );
}
