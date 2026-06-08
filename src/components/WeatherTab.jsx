import { useState, useEffect } from 'react'

// ─── Helpers ────────────────────────────────────────────────────────────────

function formatTime(isoString) {
  if (!isoString) return ''
  const d = new Date(isoString)
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).toLowerCase()
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function QuestionRow({ icon, label, value, onChange, disabled }) {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'flex-start',
      gap: 10,
      padding: '10px 12px',
      background: 'var(--vt-surface-2, rgba(255,255,255,0.05))',
      borderRadius: 8,
    }}>
      <span style={{ fontSize: '1rem', flexShrink: 0, marginTop: 2 }}>{icon}</span>
      <div style={{ flex: 1 }}>
        <div style={{
          fontSize: '0.68rem',
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
          color: 'var(--vt-text-dim)',
          marginBottom: 4,
        }}>{label}</div>
        <textarea
          value={value}
          onChange={e => onChange(e.target.value)}
          disabled={disabled}
          rows={2}
          placeholder="How would you describe this…"
          style={{
            width: '100%',
            background: 'transparent',
            border: 'none',
            outline: 'none',
            resize: 'none',
            fontFamily: "'Lora', serif",
            fontStyle: 'italic',
            fontSize: '0.85rem',
            color: 'var(--vt-text)',
            lineHeight: 1.6,
            opacity: disabled ? 0.5 : 1,
          }}
        />
      </div>
    </div>
  )
}

function LimitNotice({ count }) {
  const remaining = 2 - count
  const atLimit = count >= 2

  return (
    <div style={{
      display: 'flex',
      alignItems: 'flex-start',
      gap: 8,
      padding: '10px 12px',
      background: 'rgba(212,168,83,0.12)',
      border: '1px solid rgba(212,168,83,0.35)',
      borderRadius: 8,
      fontSize: '0.75rem',
      color: 'var(--vt-accent, #d4a853)',
      lineHeight: 1.5,
    }}>
      <span style={{ flexShrink: 0, marginTop: 1 }}>◈</span>
      <span style={{ flex: 1 }}>
        {atLimit
          ? "You've used both of today's reports. A fresh forecast awaits you tomorrow."
          : `Reports are limited to 2 per day. You have ${remaining} remaining today.`}
      </span>
      <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexShrink: 0 }}>
        {[0, 1].map(i => (
          <div key={i} style={{
            width: 7,
            height: 7,
            borderRadius: '50%',
            background: 'var(--vt-accent, #d4a853)',
            opacity: i < count ? 1 : 0.3,
          }} />
        ))}
      </div>
    </div>
  )
}

function LoadingState() {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 14,
      padding: '28px 20px',
      background: 'rgba(255,255,255,0.04)',
      borderRadius: 12,
      border: '1px solid rgba(255,255,255,0.06)',
    }}>
      <div style={{ width: 36, height: 36, position: 'relative' }}>
        <style>{`
          @keyframes vt-spin { to { transform: rotate(360deg); } }
          @keyframes vt-spin-r { to { transform: rotate(-360deg); } }
          .vt-ring-outer {
            position: absolute; inset: 0;
            border-radius: 50%;
            border: 2px solid transparent;
            border-top-color: var(--vt-accent, #d4a853);
            animation: vt-spin 1.4s linear infinite;
          }
          .vt-ring-inner {
            position: absolute; inset: 6px;
            border-radius: 50%;
            border: 1.5px solid transparent;
            border-top-color: rgba(212,168,83,0.35);
            animation: vt-spin-r 2s linear infinite;
          }
        `}</style>
        <div className="vt-ring-outer" />
        <div className="vt-ring-inner" />
      </div>
      <p style={{
        fontFamily: "'Lora', serif",
        fontStyle: 'italic',
        fontSize: '0.85rem',
        color: 'var(--vt-text-dim)',
        textAlign: 'center',
      }}>
        Reading the atmosphere…
      </p>
    </div>
  )
}

function ReportCard({ report, generatedAt, onRegenerate, canRegenerate }) {
  return (
    <div style={{
      background: 'linear-gradient(135deg, rgba(212,168,83,0.06) 0%, rgba(123,156,173,0.06) 100%)',
      border: '1px solid rgba(212,168,83,0.35)',
      borderRadius: 12,
      padding: 20,
      display: 'flex',
      flexDirection: 'column',
      gap: 14,
    }}>
      <div style={{
        fontSize: '0.65rem',
        letterSpacing: '0.1em',
        textTransform: 'uppercase',
        color: 'var(--vt-accent, #d4a853)',
        fontWeight: 500,
      }}>
        Your Weather Report
      </div>

      <p style={{
        fontFamily: "'Lora', serif",
        fontStyle: 'italic',
        fontSize: '0.9rem',
        lineHeight: 1.75,
        color: 'var(--vt-text)',
        margin: 0,
      }}>
        {report}
      </p>

      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: 8,
        borderTop: '1px solid rgba(255,255,255,0.05)',
      }}>
        <span style={{
          fontSize: '0.68rem',
          color: 'var(--vt-text-dim)',
          letterSpacing: '0.03em',
        }}>
          {generatedAt ? `Generated ${formatTime(generatedAt)}` : 'Generated today'}
        </span>

        {canRegenerate && (
          <button
            onClick={onRegenerate}
            style={{
              fontFamily: "'DM Sans', sans-serif",
              fontSize: '0.68rem',
              fontWeight: 500,
              letterSpacing: '0.05em',
              textTransform: 'uppercase',
              padding: '5px 10px',
              borderRadius: 6,
              border: '1px solid rgba(255,255,255,0.12)',
              background: 'transparent',
              color: 'var(--vt-text-dim)',
              cursor: 'pointer',
            }}
          >
            Regenerate
          </button>
        )}
      </div>
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

const QUESTIONS = [
  { key: 'morning',    icon: '🌅', label: 'Morning atmosphere' },
  { key: 'pressure',   icon: '🌬️', label: 'Pressure system' },
  { key: 'visibility', icon: '👁️', label: 'Visibility' },
  { key: 'storm',      icon: '⛈️', label: 'Storm activity' },
  { key: 'sunny',      icon: '☀️', label: 'Sunny spells' },
  { key: 'evening',    icon: '🌙', label: 'Evening forecast' },
]

export default function WeatherTab({ dayData, onSave, year, month, day, currentUser }) {
  const weatherData         = dayData?.weather_report         || null
  const savedAnswers        = weatherData?.answers            || {}
  const savedReport         = weatherData?.report             || null
  const savedCount          = weatherData?.generation_count   || 0
  const savedAt             = weatherData?.generated_at       || null

  // ── Local state ───────────────────────────────────────────────────────────
  const [answers, setAnswers]   = useState({
    morning:    savedAnswers.morning    || '',
    pressure:   savedAnswers.pressure   || '',
    visibility: savedAnswers.visibility || '',
    storm:      savedAnswers.storm      || '',
    sunny:      savedAnswers.sunny      || '',
    evening:    savedAnswers.evening    || '',
  })
  const [report, setReport]           = useState(savedReport)
  const [generationCount, setGenerationCount] = useState(savedCount)
  const [generatedAt, setGeneratedAt]         = useState(savedAt)
  const [loading, setLoading]                 = useState(false)
  const [error, setError]                     = useState(null)

  // Sync if weatherData changes (e.g. date navigation)
  useEffect(() => {
    const wd = dayData?.weather_report || null
    setAnswers({
      morning:    wd?.answers?.morning    || '',
      pressure:   wd?.answers?.pressure   || '',
      visibility: wd?.answers?.visibility || '',
      storm:      wd?.answers?.storm      || '',
      sunny:      wd?.answers?.sunny      || '',
      evening:    wd?.answers?.evening    || '',
    })
    setReport(wd?.report || null)
    setGenerationCount(wd?.generation_count || 0)
    setGeneratedAt(wd?.generated_at || null)
  }, [dayData])

  // ── Derived ───────────────────────────────────────────────────────────────
  const allAnswered = QUESTIONS.every(q => answers[q.key]?.trim().length > 0)
  const atLimit     = generationCount >= 2
  const showNotice  = generationCount > 0  // show warning after first generation

  // ── Save answers to Supabase (debounced in real app; here on blur) ────────
  async function saveAnswers(updatedAnswers) {
    if (!onSave) return
    const current = {
      answers: updatedAnswers,
      report,
      generation_count: generationCount,
      generated_at: generatedAt,
      tier: 'ai',
    }
    await onSave({ weather_report: current })
  }

  function handleAnswerChange(key, value) {
    const updated = { ...answers, [key]: value }
    setAnswers(updated)
  }

  async function handleAnswerBlur() {
    await saveAnswers(answers)
  }

  // ── Generate ──────────────────────────────────────────────────────────────
  async function handleGenerate() {
    if (!allAnswered || atLimit || loading) return
    setLoading(true)
    setError(null)

    try {
      const res = await fetch('/api/weather', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers }),
      })

      const data = await res.json()

      if (!res.ok || !data.report) {
        throw new Error(data.error || 'Something went wrong generating your report.')
      }

      const newCount = generationCount + 1
      const now = new Date().toISOString()

      setReport(data.report)
      setGenerationCount(newCount)
      setGeneratedAt(now)

      // Save the full updated weather_report to Supabase
      if (onSave) {
        await onSave({
          weather_report: {
            answers,
            report: data.report,
            generation_count: newCount,
            generated_at: now,
            tier: 'ai',
          }
        })
      }
    } catch (err) {
      setError(err.message || 'Unable to generate report. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      gap: 12,
      padding: '16px 16px 32px',
      maxWidth: 520,
      margin: '0 auto',
    }}>

      {/* Section label */}
      <div style={{
        fontSize: '0.7rem',
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        color: 'var(--vt-text-dim)',
        paddingBottom: 4,
      }}>
        Today's Conditions
      </div>

      {/* Six questions — always visible */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {QUESTIONS.map(q => (
          <QuestionRow
            key={q.key}
            icon={q.icon}
            label={q.label}
            value={answers[q.key]}
            onChange={val => handleAnswerChange(q.key, val)}
            onBlur={handleAnswerBlur}
            disabled={loading}
          />
        ))}
      </div>

      {/* Divider */}
      <div style={{
        height: 1,
        background: 'linear-gradient(to right, transparent, rgba(255,255,255,0.08), transparent)',
        margin: '4px 0',
      }} />

      {/* Limit notice — appears after first generation */}
      {showNotice && <LimitNotice count={generationCount} />}

      {/* Error message */}
      {error && (
        <div style={{
          padding: '10px 12px',
          background: 'rgba(180,80,80,0.12)',
          border: '1px solid rgba(180,80,80,0.3)',
          borderRadius: 8,
          fontSize: '0.78rem',
          color: '#e07070',
        }}>
          {error}
        </div>
      )}

      {/* Loading state */}
      {loading && <LoadingState />}

      {/* Report card — shown when a report exists and not loading */}
      {report && !loading && (
        <ReportCard
          report={report}
          generatedAt={generatedAt}
          onRegenerate={handleGenerate}
          canRegenerate={!atLimit}
        />
      )}

      {/* Generate button — shown when no report yet OR when there's a report 
          and user hasn't hit limit (they can regenerate via the card's button).
          Hidden at limit. Hidden during loading. */}
      {!loading && !atLimit && !report && (
        <button
          onClick={handleGenerate}
          disabled={!allAnswered}
          style={{
            fontFamily: "'DM Sans', sans-serif",
            fontSize: '0.8rem',
            fontWeight: 500,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            padding: '13px 20px',
            borderRadius: 12,
            border: `1px solid ${allAnswered ? 'rgba(212,168,83,0.35)' : 'rgba(255,255,255,0.1)'}`,
            background: allAnswered ? 'rgba(212,168,83,0.15)' : 'transparent',
            color: allAnswered ? 'var(--vt-accent, #d4a853)' : 'rgba(255,255,255,0.25)',
            cursor: allAnswered ? 'pointer' : 'not-allowed',
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            transition: 'all 0.2s',
          }}
        >
          <span>✦</span>
          Generate Report
        </button>
      )}

    </div>
  )
}
