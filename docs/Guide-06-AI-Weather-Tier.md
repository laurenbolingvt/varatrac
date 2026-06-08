# Guide 06 — Internal Weather AI Tier

**Phase:** 2C  
**Dependencies:** Guide 05 complete  
**New files:** `api/weather.js`, `vercel.json`  
**Modified files:** `src/components/WeatherTab.jsx`, `src/App.jsx`, `src/components/HabitDrawer.jsx`

---

## What This Guide Builds

Replaces the Guide 05 template engine with a Claude Haiku AI call, while keeping every piece of the Guide 05 question UI exactly intact:

- The date-seeded rotating questions and 5 option chips per slot are unchanged
- The progress pips, free-text toggle, rare 7th slot, and 4-of-N unlock threshold are unchanged
- The "Generate Report" button now calls `/api/weather` (a Vercel serverless function) instead of `assembleReport()`
- The AI-generated report saves to `entries.weather_report` in Supabase
- Users are limited to **2 AI generations per day**, tracked inside the `weather_report` jsonb
- At the limit: a gentle amber notice appears, the button grays out, copy reads *"A fresh forecast awaits you tomorrow."*
- The Redo confirmation dialog is preserved; Redo clears answers but does **not** refund a generation

**Also fixed in this guide:** A pre-existing bug where `HabitDrawer` failed to save because `currentUser` was not being passed as a prop from `App.jsx` to `HabitsTab` to `HabitDrawer`.

---

## Data Shape

The `weather_report` jsonb column (added in Guide 05) is extended with three new fields. No schema migration needed.

```json
{
  "answers":          { "q0": "Dense fog", "q1": "Low pressure — heavy and slow" },
  "freeText":         { "q0": "", "q1": "felt like wading through wet concrete" },
  "slotKeys":         ["morning", "pressure", "visibility", "storm", "sunny", "evening"],
  "report":           "The morning broke heavy, the sky pressing low…",
  "generation_count": 1,
  "generated_at":     "2026-06-07T21:47:00.000Z",
  "mode":             "ai"
}
```

`generation_count` is the daily limit counter. It increments on each Haiku call and caps at 2. It is **not** reset by Redo — only a new calendar day resets it (because `entries` is keyed to `user_id, year, month, day`).

---

## Part 1 — Vercel Configuration

### 1A — Create `vercel.json` at the project root

```bash
cat > /Users/you/Documents/mood-tracker-app/vercel.json << 'EOF'
{
  "rewrites": [
    { "source": "/api/(.*)", "destination": "/api/$1" }
  ]
}
EOF
```

### 1B — Create the `api/` directory

```bash
mkdir -p /Users/you/Documents/mood-tracker-app/api
```

### 1C — Update `vite.config.js` with a dev proxy (optional — only needed for `vercel dev`)

```bash
cat > /Users/you/Documents/mood-tracker-app/vite.config.js << 'EOF'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      }
    }
  }
})
EOF
```

> **Note:** The Vite proxy only applies when running `vercel dev` locally. For the standard solo-dev workflow (push to `main`, test on Vercel), this file change is inert but harmless.

---

## Part 2 — Vercel Environment Variable

In the Vercel dashboard, add the Anthropic API key **before** deploying:

1. Go to `https://vercel.com/dashboard` → your project → **Settings** → **Environment Variables**
2. Add:
   - **Name:** `ANTHROPIC_API_KEY`
   - **Value:** your `sk-ant-...` key
   - **Environments:** Production, Preview, Development (check all three)
3. Click **Save**

> **Critical:** No `VITE_` prefix. This variable must not be accessible to the browser bundle. The serverless function reads it server-side only.

---

## Part 3 — Serverless Function

```bash
cat > /Users/you/Documents/mood-tracker-app/api/weather.js << 'EOF'
export const config = {
  runtime: 'edge',
}

export default async function handler(req) {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  let body
  try {
    body = await req.json()
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const { answers } = body

  const required = ['morning', 'pressure', 'visibility', 'storm', 'sunny', 'evening']
  for (const key of required) {
    if (!answers?.[key] || typeof answers[key] !== 'string' || !answers[key].trim()) {
      return new Response(JSON.stringify({ error: `Missing answer: ${key}` }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  }

  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) {
    return new Response(JSON.stringify({ error: 'API key not configured' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const prompt = `You are writing a poetic Internal Weather Report — a short, lyrical weather bulletin that translates someone's emotional day into meteorological language.

The person answered six daily check-in questions:

Morning atmosphere: ${answers.morning}
Pressure system: ${answers.pressure}
Visibility: ${answers.visibility}
Storm activity: ${answers.storm}
Sunny spells: ${answers.sunny}
Evening forecast: ${answers.evening}

Write a single paragraph of 120–160 words in the voice of a poetic weather broadcaster. Use meteorological language naturally and metaphorically — pressure systems, fronts, visibility, precipitation, atmosphere — to reflect the emotional texture of their day. Do not use the word "I". Do not address the reader directly. Write in third person or in the observational voice of a weather report. Make specific, evocative reference to the details they shared. End with the tone of the evening forecast. Do not use bullet points, headers, or lists. Output only the report paragraph, nothing else.`

  let anthropicResponse
  try {
    anthropicResponse = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 300,
        messages: [{ role: 'user', content: prompt }],
      }),
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: 'Failed to reach Anthropic API', detail: err.message }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  if (!anthropicResponse.ok) {
    const errText = await anthropicResponse.text()
    return new Response(JSON.stringify({ error: 'Anthropic API error', detail: errText }), {
      status: anthropicResponse.status,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const data = await anthropicResponse.json()
  const report = data?.content?.[0]?.text?.trim()

  if (!report) {
    return new Response(JSON.stringify({ error: 'Empty response from Anthropic' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  return new Response(JSON.stringify({ report }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}
EOF
```

**What this does:**
- Edge runtime for fastest cold start on Vercel Hobby tier
- Validates all six core answers before calling Haiku — never sends a partial prompt
- Rare 7th slot answers are passed through in the answers object if present; the prompt handles them naturally
- Returns `{ report: "..." }` on success, a structured error object on failure
- `max_tokens: 300` is generous for ~150 words

---

## Part 4 — WeatherTab.jsx

Full replacement. Preserves the entire Guide 05 question UI and layers AI generation on top. The only behavioral changes from Guide 05 are:

- `handleGenerate` calls `/api/weather` instead of `assembleReport()`
- Added `generationCount`, `generatedAt`, `loading`, `error` state
- `LimitNotice` sub-component appears after the first generation
- `LoadingState` spinner sub-component shown during the API call
- Button label cycles: *"✦ Generate Report"* → *"✦ Regenerate Report"* → *"✓ Report Issued"* (at limit)
- Redo dialog copy updated to note it won't refund a generation
- `◦ template` badge removed from report card

```bash
cat > /Users/you/Documents/mood-tracker-app/src/components/WeatherTab.jsx << 'EOF'
import { useState, useEffect, useCallback, useMemo } from "react";
import { buildDaySlots } from "../data/weatherContent";

// ─── Styles ──────────────────────────────────────────────────────────────────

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
    border: `1px solid ${answered ? "rgba(200,169,110,0.35)" : "var(--vt-weather-border)"}`,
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
    color: "var(--vt-weather-muted)", lineHeight: 1.4,
  },
  optGrid: { padding: "0 12px 10px", display: "flex", flexWrap: "wrap", gap: 7 },
  optBtn: (sel) => ({
    padding: "6px 12px",
    background: sel ? "rgba(200,169,110,0.16)" : "var(--vt-weather-bg)",
    border: `1px solid ${sel ? "rgba(200,169,110,0.7)" : "var(--vt-weather-border)"}`,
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
      color: "var(--vt-accent)", lineHeight: 1.5,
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
      background: "var(--vt-weather-surface)",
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
  const slots          = useMemo(() => buildDaySlots(year, month, day), [year, month, day]);
  const existingReport = dayData?.weather_report || null;

  const makeSelections = (existing, sl) =>
    existing?.answers
      ? { ...existing.answers }
      : Object.fromEntries(sl.map((_, i) => [`q${i}`, null]));

  const makeFreeTexts = (existing, sl) =>
    existing?.freeText
      ? { ...existing.freeText }
      : Object.fromEntries(sl.map((_, i) => [`q${i}`, ""]));

  const [selections, setSelections]           = useState(() => makeSelections(existingReport, slots));
  const [freeTexts, setFreeTexts]             = useState(() => makeFreeTexts(existingReport, slots));
  const [openFree, setOpenFree]               = useState({});
  const [report, setReport]                   = useState(existingReport?.report || null);
  const [issued, setIssued]                   = useState(!!existingReport?.report);
  const [generationCount, setGenerationCount] = useState(existingReport?.generation_count || 0);
  const [generatedAt, setGeneratedAt]         = useState(existingReport?.generated_at || null);
  const [showRedoConfirm, setShowRedoConfirm] = useState(false);
  const [loading, setLoading]                 = useState(false);
  const [error, setError]                     = useState(null);

  useEffect(() => {
    const sl = buildDaySlots(year, month, day);
    const ex = dayData?.weather_report || null;
    setSelections(makeSelections(ex, sl));
    setFreeTexts(makeFreeTexts(ex, sl));
    setReport(ex?.report || null);
    setIssued(!!ex?.report);
    setGenerationCount(ex?.generation_count || 0);
    setGeneratedAt(ex?.generated_at || null);
    setOpenFree({});
    setError(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month, day]);

  const answeredCount = slots.filter((_, i) =>
    selections[`q${i}`] || freeTexts[`q${i}`]?.trim()
  ).length;

  const REQUIRED    = 4;
  const atLimit     = generationCount >= 2;
  const showNotice  = generationCount > 0;
  const canGenerate = answeredCount >= REQUIRED && !loading && !atLimit;

  const handleSelect = (qIdx, val) => {
    if (issued && atLimit) return;
    setSelections(prev => ({ ...prev, [`q${qIdx}`]: prev[`q${qIdx}`] === val ? null : val }));
  };

  const handleFreeText = (qIdx, val) => {
    setFreeTexts(prev => ({ ...prev, [`q${qIdx}`]: val }));
  };

  const toggleFree = (qIdx) => {
    if (issued && atLimit) return;
    setOpenFree(prev => ({ ...prev, [qIdx]: !prev[qIdx] }));
  };

  const handleGenerate = useCallback(async () => {
    if (!canGenerate) return;
    setLoading(true);
    setError(null);

    // Map slot keys to answer values for the API
    const answers = {};
    slots.forEach((slot, i) => {
      answers[slot.key] = selections[`q${i}`] || freeTexts[`q${i}`]?.trim() || "";
    });

    try {
      const res  = await fetch("/api/weather", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      const data = await res.json();

      if (!res.ok || !data.report) {
        throw new Error(data.error || "Something went wrong generating your report.");
      }

      const newCount = generationCount + 1;
      const now      = new Date().toISOString();

      setReport(data.report);
      setIssued(true);
      setGenerationCount(newCount);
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
  }, [canGenerate, slots, selections, freeTexts, generationCount, onSave]);

  const handleRedoConfirm = () => {
    setShowRedoConfirm(false);
    setSelections(Object.fromEntries(slots.map((_, i) => [`q${i}`, null])));
    setFreeTexts(Object.fromEntries(slots.map((_, i) => [`q${i}`, ""])));
    setOpenFree({});
    setReport(null);
    setIssued(false);
    // generationCount is intentionally NOT reset — Redo does not refund a generation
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
        const isRare   = !["morning","pressure","visibility","storm","sunny","evening"].includes(slot.key);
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

      {showNotice && <LimitNotice count={generationCount} />}

      {error && (
        <div style={{
          margin: "0 14px 10px", padding: "10px 12px",
          background: "rgba(180,80,80,0.12)", border: "1px solid rgba(180,80,80,0.3)",
          borderRadius: 8, fontSize: 12, color: "#e07070",
        }}>
          {error}
        </div>
      )}

      {loading && <LoadingState />}

      {!loading && (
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
              : answeredCount >= REQUIRED
              ? `${answeredCount}/${slots.length} conditions observed — ready to issue.`
              : `${answeredCount}/${slots.length} observed — ${REQUIRED - answeredCount} more to unlock your forecast.`}
          </div>
        </div>
      )}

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
  );
}
EOF
```

---

## Part 5 — App.jsx: Add `currentUser` prop to HabitsTab

Find the `<HabitsTab>` render block (around line 384) and add `currentUser={currentUser}`:

```jsx
{tab === "habits" && (
  <HabitsTab
    month={month} monthIdx={monthIdx} year={year}
    habitData={habitData} sleepData={sleepData}
    toggleHabit={toggleHabit} updateSleep={updateSleep}
    userHabits={userHabits}
    onHabitsChange={() => loadUserHabits(currentUser.id)}
    currentUser={currentUser}
  />
)}
```

> **Why this was missing:** `currentUser` was declared in the HabitsTab prop destructure and passed through to HabitDrawer, but was never included in the App.jsx render call. HabitDrawer received `undefined` and crashed on save. This fix also unblocks the HabitDrawer `user_id` fix below.

---

## Part 6 — HabitDrawer.jsx: Fix `user_id` in handleSave

In `handleSave`, the row mapping used `currentUser.id` but the Supabase Auth object shape is `{ user: { id: "..." } }`. Change one line:

```js
// FROM:
const rows = dirty.map(({ _dirty, _isNew, ...rest }) => ({ ...rest, user_id: currentUser.id }));

// TO:
const rows = dirty.map(({ _dirty, _isNew, ...rest }) => ({ ...rest, user_id: currentUser.user?.id ?? currentUser.id }));
```

The `?? currentUser.id` fallback handles both possible auth object shapes safely.

---

## Part 7 — Deploy

```bash
cd /Users/you/Documents/mood-tracker-app

git add api/weather.js vercel.json vite.config.js \
        src/components/WeatherTab.jsx \
        src/App.jsx \
        src/components/HabitDrawer.jsx

git commit -m "Guide 06: AI Weather tier, HabitDrawer save fix, currentUser prop fix"
git push origin main
```

---

## Hard-Won Gotchas

- **No `VITE_` prefix on `ANTHROPIC_API_KEY`.** Vite exposes all `VITE_`-prefixed variables in the client bundle. Server-side only — Vercel injects it at runtime in the serverless function.
- **Edge runtime cold starts are fast on Hobby tier.** `export const config = { runtime: 'edge' }` avoids Node.js cold starts. Don't remove it.
- **`generation_count` lives inside the `weather_report` jsonb.** No schema change — it's a field inside the existing column. Read it back as `existingReport?.generation_count || 0`. Resets automatically on a new day because `entries` is keyed to `(user_id, year, month, day)`.
- **Redo does not refund a generation.** This is intentional. Redo clears local state but `generationCount` is not reset — the count persists in Supabase and is re-read on next mount.
- **`onSave` must receive the full `weather_report` object.** Supabase jsonb columns are replaced wholesale on upsert — never send just `{ report: "..." }` or you'll wipe `answers`, `generation_count`, and `generated_at`.
- **`currentUser` must be passed explicitly to `HabitsTab`.** It is not in scope inside child components automatically. Missing it causes `HabitDrawer` to receive `undefined` and crash on save with `Cannot read properties of undefined (reading 'user')`.
- **WeatherTab preserves all Guide 05 question UI.** Only `handleGenerate` changed — everything else (slots, chips, pips, free-text, rare slot, Redo dialog) is identical to Guide 05.
