import { useState } from "react";
import { exportAllData, entriesToCsv, deleteMyAccount } from "../supabase.js";

function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const btn = (extra = {}) => ({
  padding: "11px 16px", borderRadius: "12px", border: "1.5px solid var(--vt-border)",
  background: "var(--vt-bg-primary)", color: "var(--vt-text-primary)",
  fontFamily: "'DM Sans', sans-serif", fontSize: "13px", fontWeight: 500, cursor: "pointer",
  ...extra,
});

// Account settings: export your data, delete your account. Deletion requires typing
// DELETE and is irreversible — it removes the auth user and all rows they own.
export default function AccountPanel({ user, onClose }) {
  const [busy,    setBusy]    = useState(null);   // "json" | "csv" | "delete" | null
  const [error,   setError]   = useState("");
  const [confirm, setConfirm] = useState("");
  const [armed,   setArmed]   = useState(false);

  async function handleExport(kind) {
    setBusy(kind); setError("");
    const { data, error } = await exportAllData();
    setBusy(null);
    if (error) { setError("Couldn't export your data. Please try again."); return; }
    const stamp = new Date().toISOString().slice(0, 10);
    if (kind === "json") download(`varatrac-export-${stamp}.json`, JSON.stringify(data, null, 2), "application/json");
    else download(`varatrac-entries-${stamp}.csv`, entriesToCsv(data), "text/csv;charset=utf-8");
  }

  async function handleDelete() {
    setBusy("delete"); setError("");
    const { error } = await deleteMyAccount();
    if (error) { setBusy(null); setError("Couldn't delete your account. Nothing was removed — please try again."); }
    // On success the auth listener sees the sign-out and swaps to the login screen.
  }

  const canDelete = confirm.trim() === "DELETE" && !busy;

  return (
    <div role="dialog" aria-modal="true" aria-label="Account" onClick={onClose} style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 400,
      display: "flex", alignItems: "center", justifyContent: "center", padding: "20px",
    }}>
      <div onClick={e => e.stopPropagation()} style={{
        width: "100%", maxWidth: "380px", maxHeight: "90vh", overflowY: "auto",
        background: "var(--vt-bg-primary)", color: "var(--vt-text-primary)",
        borderRadius: "18px", padding: "24px", fontFamily: "'DM Sans', sans-serif",
        boxShadow: "0 12px 40px rgba(0,0,0,0.3)",
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "4px" }}>
          <h2 style={{ fontFamily: "'Lora', serif", fontSize: "20px", fontWeight: 600, margin: 0 }}>Account</h2>
          <button onClick={onClose} aria-label="Close" style={{ border: "none", background: "none", fontSize: "20px", cursor: "pointer", color: "var(--vt-text-tertiary)" }}>×</button>
        </div>
        <p style={{ fontSize: "12px", color: "var(--vt-text-tertiary)", margin: "0 0 20px", wordBreak: "break-all" }}>{user?.email}</p>

        <h3 style={{ fontSize: "13px", fontWeight: 600, margin: "0 0 6px" }}>Export your data</h3>
        <p style={{ fontSize: "12px", color: "var(--vt-text-secondary)", margin: "0 0 12px", lineHeight: 1.5 }}>
          Full backup of everything you've logged, all dates, no options. Want to pick a date range or what's included? Use Export data in the Stats tab.
        </p>
        <div style={{ display: "flex", gap: "8px", marginBottom: "26px" }}>
          <button style={btn({ flex: 1 })} disabled={!!busy} onClick={() => handleExport("json")}>
            {busy === "json" ? "Preparing…" : "Download JSON (full backup)"}
          </button>
          <button style={btn({ flex: 1 })} disabled={!!busy} onClick={() => handleExport("csv")}>
            {busy === "csv" ? "Preparing…" : "Download CSV (full backup)"}
          </button>
        </div>

        <h3 style={{ fontSize: "13px", fontWeight: 600, margin: "0 0 6px", color: "#C05050" }}>Delete account</h3>
        <p style={{ fontSize: "12px", color: "var(--vt-text-secondary)", margin: "0 0 12px", lineHeight: 1.5 }}>
          Permanently deletes your account and every mood, habit, sleep entry, journal entry and weather report. This can't be undone — export first if you want a copy.
        </p>
        {!armed ? (
          <button style={btn({ width: "100%", borderColor: "#C05050", color: "#C05050" })} onClick={() => setArmed(true)}>
            Delete my account…
          </button>
        ) : (
          <div>
            <label style={{ fontSize: "12px", display: "block", marginBottom: "6px" }}>
              Type <strong>DELETE</strong> to confirm
            </label>
            <input
              value={confirm} onChange={e => setConfirm(e.target.value)} autoComplete="off" autoFocus
              style={{ width: "100%", padding: "11px 14px", borderRadius: "12px", border: "1.5px solid var(--vt-border)", fontSize: "14px", marginBottom: "10px", boxSizing: "border-box", background: "var(--vt-bg-primary)", color: "var(--vt-text-primary)" }}
            />
            <div style={{ display: "flex", gap: "8px" }}>
              <button style={btn({ flex: 1 })} disabled={busy === "delete"} onClick={() => { setArmed(false); setConfirm(""); }}>Cancel</button>
              <button
                disabled={!canDelete} onClick={handleDelete}
                style={btn({ flex: 1, background: canDelete ? "#C05050" : "var(--vt-bg-tertiary)", color: canDelete ? "#fff" : "var(--vt-text-tertiary)", borderColor: "transparent", cursor: canDelete ? "pointer" : "not-allowed" })}
              >
                {busy === "delete" ? "Deleting…" : "Delete forever"}
              </button>
            </div>
          </div>
        )}

        {error && <p role="alert" style={{ color: "#C05050", fontSize: "12px", margin: "14px 0 0" }}>{error}</p>}
      </div>
    </div>
  );
}
