import { useEffect, useMemo, useRef, useState } from "react";
import { fetchEntriesInRange, fetchDefinitions } from "../supabase.js";
import { EXPORT_TYPES, rangeBounds, buildCsv, countRows, exportFilename, formatDate } from "../exportCsv.js";

const RANGES = [
  { id: "month",  label: "This month" },
  { id: "3mo",    label: "Last 3 months" },
  { id: "year",   label: "This year" },
  { id: "custom", label: "Custom" },
];
const ERR_MSG = "Couldn't prepare your export. Please try again.";
const RED = "#C05050";

function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const entryKey = e => e.year * 10000 + e.month * 100 + e.day;

export default function ExportSheet({ accent, onClose, initialType = "daily", initialRange = "month" }) {
  const hi = accent || "var(--vt-accent)";
  const today = useRef(new Date()).current;
  const [range, setRange] = useState(initialRange);
  const [type, setType]   = useState(initialType);
  const [custom, setCustom] = useState(() => ({
    from: formatDate(new Date(today.getFullYear(), today.getMonth() - 1, 1)),
    to:   formatDate(today),
  }));
  const [data, setData] = useState(null);       // { entries, moods, habits, since: Date }
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);
  const doneTimer = useRef(null);

  // Earliest date we need: Jan 1 of last year, or an earlier custom From.
  const defaultSince = useMemo(() => new Date(today.getFullYear() - 1, 0, 1), [today]);
  const bounds = useMemo(() => rangeBounds(range, today, custom), [range, today, custom]);
  const needSince = bounds && bounds[0] < defaultSince ? bounds[0] : null;
  const loadedSince = data?.since;

  // Fetch on open, and again only if Custom reaches earlier than what's loaded.
  const wantSince = needSince && (!loadedSince || needSince < loadedSince)
    ? new Date(needSince.getFullYear(), 0, 1) : defaultSince;
  const needFetch = !data || wantSince < loadedSince;
  const wantKey = wantSince.getTime();

  useEffect(() => {
    if (!needFetch) return;
    let cancelled = false;
    setLoading(true); setError("");
    Promise.all([fetchDefinitions(), fetchEntriesInRange(new Date(wantKey), today)])
      .then(([defs, ents]) => {
        if (cancelled) return;
        if (defs.error || ents.error) { setError(ERR_MSG); setLoading(false); return; }
        setData({ entries: ents.entries, moods: defs.moods, habits: defs.habits, since: new Date(wantKey) });
        setLoading(false);
      })
      .catch(() => { if (!cancelled) { setError(ERR_MSG); setLoading(false); } });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needFetch, wantKey]);

  useEffect(() => () => clearTimeout(doneTimer.current), []);
  useEffect(() => {
    const onKey = e => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const filtered = useMemo(() => {
    if (!data || !bounds) return [];
    const lo = bounds[0].getFullYear() * 10000 + (bounds[0].getMonth() + 1) * 100 + bounds[0].getDate();
    const hiK = bounds[1].getFullYear() * 10000 + (bounds[1].getMonth() + 1) * 100 + bounds[1].getDate();
    return data.entries.filter(e => entryKey(e) >= lo && entryKey(e) <= hiK && EXPORT_TYPES[type].include(e))
      .sort((a, b) => entryKey(a) - entryKey(b));
  }, [data, bounds, type]);

  const payload = data ? { entries: filtered, moods: data.moods, habits: data.habits } : null;
  const rows = payload ? countRows(type, payload) : 0;

  let status = "", blocked = false, statusColor = "var(--vt-text-tertiary)";
  if (error) { blocked = true; }
  else if (!bounds) { status = `"From" must be on or before "To".`; blocked = true; statusColor = RED; }
  else if (loading || !data) { status = "Loading…"; blocked = true; }
  else if (filtered.length === 0) { status = EXPORT_TYPES[type].emptyMsg; blocked = true; statusColor = RED; }
  else status = `${plural(rows, "row")} · ${filtered.length} ${filtered.length === 1 ? EXPORT_TYPES[type].dayNoun : EXPORT_TYPES[type].dayNounPlural} · ${formatDate(bounds[0])} to ${formatDate(bounds[1])}`;
  if (done != null && !blocked) { status = `Downloaded ${plural(done, "row")} ✓`; statusColor = hi; }

  function handleDownload() {
    try {
      download(exportFilename(type, today), buildCsv(type, payload), "text/csv;charset=utf-8");
      setError(""); setDone(rows);
      clearTimeout(doneTimer.current);
      doneTimer.current = setTimeout(() => setDone(null), 4000);
    } catch (e) {
      console.error("export:", e);
      setError(ERR_MSG);
    }
  }

  const chip = on => ({
    padding: "9px 12px", borderRadius: "10px", cursor: "pointer", fontSize: "12px", fontWeight: 500,
    fontFamily: "'DM Sans', sans-serif",
    border: `1.5px solid ${on ? hi : "var(--vt-border)"}`,
    background: on ? `color-mix(in srgb, ${hi} 14%, var(--vt-bg-primary))` : "var(--vt-bg-primary)",
    color: "var(--vt-text-primary)",
  });
  const label = { fontSize: "11px", letterSpacing: "0.4px", textTransform: "uppercase", color: "var(--vt-text-tertiary)", margin: "16px 0 8px" };
  const dateInput = { flex: 1, padding: "9px 10px", borderRadius: "10px", border: "1.5px solid var(--vt-border)", background: "var(--vt-bg-primary)", color: "var(--vt-text-primary)", fontSize: "13px", fontFamily: "'DM Sans', sans-serif", boxSizing: "border-box", minWidth: 0 };

  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 400, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div role="dialog" aria-modal="true" aria-label="Export data" onClick={e => e.stopPropagation()} style={{
        width: "100%", maxWidth: "480px", maxHeight: "90vh", overflowY: "auto", boxSizing: "border-box",
        background: "var(--vt-bg-primary)", color: "var(--vt-text-primary)",
        borderRadius: "20px 20px 0 0", padding: "22px 20px 28px", fontFamily: "'DM Sans', sans-serif",
        boxShadow: "0 -8px 40px rgba(0,0,0,0.3)",
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <h2 style={{ fontFamily: "'Lora', serif", fontSize: "20px", fontWeight: 600, margin: 0 }}>Export data</h2>
          <button onClick={onClose} aria-label="Close" style={{ border: "none", background: "none", fontSize: "22px", cursor: "pointer", color: "var(--vt-text-tertiary)" }}>×</button>
        </div>

        <div style={label}>Date range</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
          {RANGES.map(r => (
            <button key={r.id} aria-pressed={range === r.id} style={chip(range === r.id)} onClick={() => { setRange(r.id); setDone(null); }}>{r.label}</button>
          ))}
        </div>
        {range === "custom" && (
          <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
            <input type="date" aria-label="From" value={custom.from} max={custom.to || undefined} onChange={e => { setCustom(c => ({ ...c, from: e.target.value })); setDone(null); }} style={dateInput} />
            <input type="date" aria-label="To" value={custom.to} onChange={e => { setCustom(c => ({ ...c, to: e.target.value })); setDone(null); }} style={dateInput} />
          </div>
        )}

        <div style={label}>What to export</div>
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {Object.entries(EXPORT_TYPES).map(([id, t]) => (
            <button key={id} aria-pressed={type === id} onClick={() => { setType(id); setDone(null); }} style={{ ...chip(type === id), textAlign: "left", padding: "11px 14px" }}>
              <div style={{ fontSize: "13px", fontWeight: 600 }}>{t.name}</div>
              <div style={{ fontSize: "11.5px", color: "var(--vt-text-secondary)", marginTop: "3px", lineHeight: 1.4, fontWeight: 400 }}>{t.desc}</div>
            </button>
          ))}
        </div>

        {error
          ? <p role="alert" style={{ color: RED, fontSize: "12.5px", margin: "18px 0 0" }}>{error}</p>
          : <p style={{ color: statusColor, fontSize: "12.5px", margin: "18px 0 0", minHeight: "18px" }}>{status}</p>}

        <button disabled={blocked} onClick={handleDownload} style={{
          width: "100%", marginTop: "10px", padding: "13px", borderRadius: "12px", border: "none",
          background: blocked ? "var(--vt-bg-tertiary)" : hi, color: blocked ? "var(--vt-text-tertiary)" : "#fff",
          fontSize: "14px", fontWeight: 600, fontFamily: "'DM Sans', sans-serif", cursor: blocked ? "not-allowed" : "pointer",
        }}>Download CSV</button>

        <p style={{ fontSize: "11.5px", color: "var(--vt-text-tertiary)", margin: "12px 0 0", textAlign: "center", lineHeight: 1.5 }}>
          Your data is downloaded directly to your device and never shared with anyone.
        </p>
      </div>
    </div>
  );
}
