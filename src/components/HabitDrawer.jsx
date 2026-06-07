import { useState } from "react";
import { supabase } from "../supabase.js";
import { MAX_HABITS } from "../constants.js";

export default function HabitDrawer({ habits, onClose, onSave, currentUser }) {
  const [items, setItems]       = useState(habits.map(h => ({ ...h, _dirty: false })));
  const [hasUnsaved, setHasUnsaved] = useState(false);
  const [saving, setSaving]     = useState(false);
  const [dragIdx, setDragIdx]   = useState(null);

  // ── Handlers ───────────────────────────────────────────────────────────────

  function handleNameChange(idx, value) {
    setItems(prev => prev.map((item, i) => i === idx ? { ...item, name: value, _dirty: true } : item));
    setHasUnsaved(true);
  }

  function handleIconChange(idx, value) {
    setItems(prev => prev.map((item, i) => i === idx ? { ...item, icon: value, _dirty: true } : item));
    setHasUnsaved(true);
  }

  function handleDelete(idx) {
    setItems(prev => prev.map((item, i) =>
      i === idx ? { ...item, deleted_at: new Date().toISOString(), _dirty: true } : item
    ));
    setHasUnsaved(true);
  }

  function handleAdd() {
    const activeCount = items.filter(i => !i.deleted_at).length;
    if (activeCount >= MAX_HABITS) return;
    setItems(prev => [...prev, {
      habit_id:   `custom_${Date.now()}`,
      name:       "",
      icon:       "",   // empty by default; user can add emoji or leave blank
      sort_order: prev.length,
      deleted_at: null,
      _dirty:     true,
      _isNew:     true,
    }]);
    setHasUnsaved(true);
  }

  function handleClose() {
    if (hasUnsaved && !window.confirm("You have unsaved changes. Discard them?")) return;
    onClose();
  }

  function handleDragStart(idx) { setDragIdx(idx); }

  function handleDrop(targetIdx) {
    if (dragIdx === null || dragIdx === targetIdx) return;
    setItems(prev => {
      const next = [...prev];
      const [moved] = next.splice(dragIdx, 1);
      next.splice(targetIdx, 0, moved);
      return next.map((item, i) => ({ ...item, sort_order: i, _dirty: true }));
    });
    setDragIdx(null);
    setHasUnsaved(true);
  }

  async function handleSave() {
    const invalid = items.find(i => !i.deleted_at && !i.name.trim());
    if (invalid) { alert("Habit names can't be empty."); return; }

    setSaving(true);

    const active  = items.filter(i => !i.deleted_at).map((item, idx) => ({ ...item, sort_order: idx }));
    const deleted = items.filter(i => i.deleted_at);
    const dirty   = [...active, ...deleted].filter(i => i._dirty);

    if (dirty.length > 0) {
      const rows = dirty.map(({ _dirty, _isNew, ...rest }) => ({ ...rest, user_id: currentUser.id }));
      const { error } = await supabase
        .from("user_habits")
        .upsert(rows, { onConflict: "user_id,habit_id" });
      if (error) { console.error("HabitDrawer save:", error); setSaving(false); return; }
    }

    setSaving(false);
    onSave();
  }

  // ── Styles ─────────────────────────────────────────────────────────────────

  const activeItems = items.filter(i => !i.deleted_at);

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 100,
      background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "flex-end",
    }}>
      <div style={{
        width: "100%", maxHeight: "85vh",
        background: "var(--vt-bg-primary)",
        borderRadius: "20px 20px 0 0",
        display: "flex", flexDirection: "column",
        boxShadow: "0 -4px 32px rgba(0,0,0,0.15)",
      }}>

        {/* Header */}
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "18px 20px 14px",
          borderBottom: "1px solid var(--vt-border)",
        }}>
          <h2 style={{ margin: 0, fontSize: "17px", fontFamily: "'Lora', serif", color: "var(--vt-text-primary)" }}>
            Edit Habits
          </h2>
          <button onClick={handleClose} style={{
            background: "none", border: "none", cursor: "pointer",
            fontSize: "20px", color: "var(--vt-text-tertiary)", lineHeight: 1, padding: "4px",
          }}>✕</button>
        </div>

        {/* Habit list */}
        <div style={{ overflowY: "auto", flex: 1, padding: "12px 16px" }}>
          {activeItems.map((item, idx) => (
            <div
              key={item.habit_id}
              draggable
              onDragStart={() => handleDragStart(idx)}
              onDragOver={e => e.preventDefault()}
              onDrop={() => handleDrop(idx)}
              style={{
                display: "flex", alignItems: "center", gap: "10px",
                padding: "10px 12px", marginBottom: "8px",
                background: "var(--vt-bg-secondary)",
                borderRadius: "12px", cursor: "grab",
              }}
            >
              {/* Drag handle */}
              <span style={{ color: "var(--vt-text-tertiary)", fontSize: "16px", flexShrink: 0 }}>⠿</span>

              {/* Icon input — accepts emoji or empty */}
              <input
                value={item.icon}
                onChange={e => handleIconChange(idx, e.target.value)}
                maxLength={2}
                placeholder="—"
                style={{
                  width: "36px", textAlign: "center", fontSize: "18px",
                  border: "1.5px solid var(--vt-border)", borderRadius: "8px",
                  padding: "4px", background: "var(--vt-bg-primary)",
                  color: "var(--vt-text-primary)", flexShrink: 0,
                }}
              />

              {/* Name input */}
              <input
                value={item.name}
                onChange={e => handleNameChange(idx, e.target.value)}
                placeholder="Habit name"
                style={{
                  flex: 1, fontSize: "14px", padding: "6px 10px",
                  border: "1.5px solid var(--vt-border)", borderRadius: "8px",
                  background: "var(--vt-bg-primary)", color: "var(--vt-text-primary)",
                  fontFamily: "'DM Sans', sans-serif",
                }}
              />

              {/* Delete */}
              <button onClick={() => handleDelete(idx)} style={{
                background: "none", border: "none", cursor: "pointer",
                fontSize: "16px", color: "var(--vt-text-tertiary)",
                padding: "4px", flexShrink: 0,
              }}>🗑</button>
            </div>
          ))}

          {/* Add button / cap message */}
          {activeItems.length < MAX_HABITS ? (
            <button onClick={handleAdd} style={{
              width: "100%", padding: "10px", marginTop: "4px",
              border: "1.5px dashed var(--vt-border)", borderRadius: "12px",
              background: "none", color: "var(--vt-text-tertiary)",
              fontSize: "13px", cursor: "pointer", fontFamily: "'DM Sans', sans-serif",
            }}>+ Add Habit</button>
          ) : (
            <p style={{ textAlign: "center", fontSize: "12px", color: "var(--vt-text-tertiary)", marginTop: "8px" }}>
              Maximum {MAX_HABITS} habits reached.
            </p>
          )}
        </div>

        {/* Footer */}
        <div style={{
          display: "flex", gap: "10px", padding: "14px 16px",
          borderTop: "1px solid var(--vt-border)",
        }}>
          <button onClick={handleClose} style={{
            flex: 1, padding: "12px", borderRadius: "12px",
            border: "1.5px solid var(--vt-border)", background: "none",
            color: "var(--vt-text-secondary)", fontSize: "14px",
            cursor: "pointer", fontFamily: "'DM Sans', sans-serif",
          }}>Cancel</button>
          <button onClick={handleSave} disabled={saving} style={{
            flex: 2, padding: "12px", borderRadius: "12px",
            border: "none", background: "var(--vt-text-primary)",
            color: "var(--vt-bg-primary)", fontSize: "14px", fontWeight: "500",
            cursor: saving ? "default" : "pointer", fontFamily: "'DM Sans', sans-serif",
            opacity: saving ? 0.6 : 1,
          }}>{saving ? "Saving…" : "Save"}</button>
        </div>

      </div>
    </div>
  );
}
