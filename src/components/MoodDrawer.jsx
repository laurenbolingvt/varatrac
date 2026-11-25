import { useState, useEffect, useRef } from "react";

// ── Color presets ─────────────────────────────────────────────────────────────
const COLOR_PRESETS = [
  { color: "#FFCA3A", name: "Golden"     },
  { color: "#6A9BF5", name: "Cornflower" },
  { color: "#8AC926", name: "Meadow"     },
  { color: "#FF7D6B", name: "Coral"      },
  { color: "#C084F5", name: "Lavender"   },
];

const MAX_MOODS = 12;

// ── MoodDrawer ────────────────────────────────────────────────────────────────
// Props:
//   isOpen               — boolean, controls visibility
//   onClose()            — called when drawer should close
//   userMoods            — current active moods from App state
//   onSave(editedMoods)  — async, calls saveMoods in App; returns { error }
export default function MoodDrawer({ isOpen, onClose, userMoods, onSave }) {
  const [draft,      setDraft]      = useState([]);
  const [expandedId, setExpandedId] = useState(null);
  const [isDirty,    setIsDirty]    = useState(false);
  const [saveError,  setSaveError]  = useState(null);
  const [isSaving,   setIsSaving]   = useState(false);

  // ── Pointer-based drag state (works on iOS/touch) ─────────────────────────
  const dragState = useRef(null); // { srcIdx, startY, currentY }
  const [dragIdx,   setDragIdx]   = useState(null);   // index being dragged
  const [overIdx,   setOverIdx]   = useState(null);   // index being hovered over
  const listRef     = useRef(null);

  // Sync draft from props whenever drawer opens
  useEffect(() => {
    if (isOpen) {
      setDraft(userMoods.map(m => ({ ...m })));
      setExpandedId(null);
      setIsDirty(false);
      setSaveError(null);
      setDragIdx(null);
      setOverIdx(null);
    }
  }, [isOpen, userMoods]);

  function markDirty() { setIsDirty(true); setSaveError(null); }

  // ── Dismiss guard ─────────────────────────────────────────────────────────
  function handleDismiss() {
    if (isDirty) {
      if (window.confirm("You have unsaved changes. Discard them?")) onClose();
    } else {
      onClose();
    }
  }

  // ── Helpers ───────────────────────────────────────────────────────────────
  function isPreset(color) {
    return COLOR_PRESETS.some(p => p.color.toLowerCase() === color.toLowerCase());
  }

  // ── Interactions ──────────────────────────────────────────────────────────
  function toggleExpand(mood_id) {
    setExpandedId(id => id === mood_id ? null : mood_id);
  }

  function updateName(mood_id, value) {
    setDraft(d => d.map(m => m.mood_id === mood_id ? { ...m, name: value } : m));
    markDirty();
  }

  function updateColor(mood_id, color) {
    setDraft(d => d.map(m => m.mood_id === mood_id ? { ...m, color } : m));
    markDirty();
  }

  function deleteMood(mood_id) {
    if (draft.length <= 1) return;
    setDraft(d => d.filter(m => m.mood_id !== mood_id));
    if (expandedId === mood_id) setExpandedId(null);
    markDirty();
  }

  function addMood() {
    if (draft.length >= MAX_MOODS) return;
    const newMood = {
      mood_id:    Date.now(),
      name:       "",
      color:      "#FFCA3A",
      sort_order: draft.length,
    };
    setDraft(d => [...d, newMood]);
    setExpandedId(newMood.mood_id);
    markDirty();
    requestAnimationFrame(() => {
      const input = document.querySelector(`#mood-row-${newMood.mood_id} input[type="text"]`);
      if (input) input.focus();
      const row = document.getElementById(`mood-row-${newMood.mood_id}`);
      if (row) row.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }

  // ── Pointer drag (works on iOS/Android/desktop) ───────────────────────────
  // Only the ⠿ handle initiates drag — the row itself stays tappable.

  function getRowIndexFromY(clientY) {
    if (!listRef.current) return null;
    const rows = listRef.current.querySelectorAll("[data-drag-row]");
    for (let i = 0; i < rows.length; i++) {
      const rect = rows[i].getBoundingClientRect();
      if (clientY >= rect.top && clientY <= rect.bottom) return i;
    }
    return null;
  }

  function handleHandlePointerDown(e, idx) {
    // Only primary pointer (finger or left mouse)
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();         // prevent scroll while dragging
    e.currentTarget.setPointerCapture(e.pointerId);
    dragState.current = { srcIdx: idx, pointerId: e.pointerId };
    setDragIdx(idx);
    setOverIdx(idx);
    setExpandedId(null);        // collapse any open row while dragging
  }

  function handleHandlePointerMove(e) {
    if (!dragState.current) return;
    const targetIdx = getRowIndexFromY(e.clientY);
    if (targetIdx !== null) setOverIdx(targetIdx);
  }

  function handleHandlePointerUp(e) {
    if (!dragState.current) return;
    const { srcIdx } = dragState.current;
    const targetIdx  = getRowIndexFromY(e.clientY) ?? srcIdx;
    dragState.current = null;
    setDragIdx(null);
    setOverIdx(null);

    if (srcIdx === targetIdx) return;
    setDraft(prev => {
      const next = [...prev];
      const [moved] = next.splice(srcIdx, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
    markDirty();
  }

  // ── Save ──────────────────────────────────────────────────────────────────
  async function handleSave() {
    const emptyName = draft.find(m => !m.name || m.name.trim().length === 0);
    if (emptyName) {
      setSaveError("Every mood needs a name. Please fill in the empty one before saving.");
      return;
    }
    setIsSaving(true);
    try {
      const { error } = await onSave(draft);
      if (error) {
        setSaveError(error);
      } else {
        setIsDirty(false);
        onClose();
      }
    } catch (err) {
      console.error("MoodDrawer handleSave:", err);
      setSaveError("Something went wrong. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  if (!isOpen) return null;

  return (
    <>
      {/* Overlay */}
      <div onClick={handleDismiss} style={{
        position: "fixed", inset: 0,
        background: "rgba(0,0,0,0.6)",
        zIndex: 110,   // above the fixed tab bar (z-index 50)
      }} />

      {/* Drawer */}
      <div style={{
        position: "fixed", bottom: 0,
        left: "50%", transform: "translateX(-50%)",
        width: "min(420px, 100vw)",
        maxHeight: "88vh",
        background: "var(--vt-bg-primary)",
        borderRadius: "20px 20px 0 0",
        border: "1px solid var(--vt-border)",
        borderBottom: "none",
        zIndex: 111,
        display: "flex", flexDirection: "column",
        overflow: "visible",
      }}>
        {/* Handle bar */}
        <div style={{ width: 36, height: 4, background: "var(--vt-border)", borderRadius: 2, margin: "12px auto 0", flexShrink: 0 }} />

        {/* Header */}
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "16px 20px 12px",
          borderBottom: "1px solid var(--vt-border)",
          flexShrink: 0,
        }}>
          <span style={{ fontFamily: "'Lora', serif", fontSize: 17, fontWeight: 600, color: "var(--vt-text-primary)" }}>
            Your Moods
          </span>
          <button onClick={handleDismiss} style={{
            width: 28, height: 28, borderRadius: "50%",
            background: "var(--vt-bg-secondary)", border: "none",
            color: "var(--vt-text-tertiary)", fontSize: 16,
            cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
          }}>✕</button>
        </div>

        {/* Body */}
        <div
          ref={listRef}
          style={{
            flex: 1, overflowY: "auto",
            padding: "12px 20px 8px",
            display: "flex", flexDirection: "column", gap: 8,
            // Prevent iOS momentum scroll from interfering with drag
            WebkitOverflowScrolling: dragIdx !== null ? "auto" : "touch",
          }}
        >
          <p style={{ fontSize: 11, color: "var(--vt-text-tertiary)", textAlign: "center", letterSpacing: "0.02em", padding: "4px 0 8px" }}>
            Tap a mood to edit. Hold ⠿ and drag to reorder.
          </p>

          {draft.map((m, i) => {
            const expanded    = expandedId === m.mood_id;
            const customColor = !isPreset(m.color);
            const nameEmpty   = !m.name || m.name.trim().length === 0;
            const isDragging  = dragIdx === i;
            const isOver      = overIdx === i && dragIdx !== null && dragIdx !== i;

            return (
              <div
                key={m.mood_id}
                id={`mood-row-${m.mood_id}`}
                data-drag-row="true"
                style={{
                  background: "var(--vt-bg-secondary)",
                  borderRadius: 10,
                  border: `1px solid ${isOver ? "var(--vt-accent)" : expanded ? "rgba(200,169,126,0.4)" : "var(--vt-border)"}`,
                  overflow: "visible",
                  transition: "border-color 0.15s, opacity 0.15s, transform 0.1s",
                  opacity: isDragging ? 0.45 : 1,
                  transform: isOver ? "scale(1.02)" : "scale(1)",
                  cursor: isDragging ? "grabbing" : "default",
                }}
              >
                {/* Main row */}
                <div
                  onClick={() => { if (dragIdx === null) toggleExpand(m.mood_id); }}
                  style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", cursor: "pointer" }}
                >
                  {/* Drag handle — pointer events only here */}
                  <span
                    onPointerDown={e => handleHandlePointerDown(e, i)}
                    onPointerMove={e => handleHandlePointerMove(e)}
                    onPointerUp={e => handleHandlePointerUp(e)}
                    onPointerCancel={e => { dragState.current = null; setDragIdx(null); setOverIdx(null); }}
                    style={{
                      color: "var(--vt-text-tertiary)", fontSize: 14,
                      cursor: isDragging ? "grabbing" : "grab",
                      userSelect: "none", touchAction: "none", // critical: prevents scroll during drag
                      flexShrink: 0, padding: "4px 2px",
                    }}
                  >⠿</span>

                  {/* Color dot */}
                  <div style={{
                    width: 26, height: 26, borderRadius: "50%",
                    background: m.color, flexShrink: 0,
                    border: expanded ? "2px solid rgba(255,255,255,0.4)" : "2px solid rgba(255,255,255,0.15)",
                    transition: "border-color 0.15s",
                  }} />

                  {/* Name input */}
                  <input
                    type="text"
                    value={m.name}
                    placeholder="Mood name (emoji welcome ✨)"
                    onChange={e => updateName(m.mood_id, e.target.value)}
                    onClick={e => e.stopPropagation()}
                    style={{
                      flex: 1, background: "transparent", border: "none",
                      borderBottom: nameEmpty ? "1px solid #e07070" : "1px solid transparent",
                      color: "var(--vt-text-primary)",
                      fontFamily: "'DM Sans', sans-serif", fontSize: 14,
                      outline: "none", padding: "2px 0", minWidth: 0,
                      transition: "border-color 0.15s",
                    }}
                    onFocus={e => { e.target.style.borderBottomColor = "var(--vt-accent)"; }}
                    onBlur={e => { e.target.style.borderBottomColor = nameEmpty ? "#e07070" : "transparent"; }}
                  />

                  {/* Delete */}
                  <button
                    onClick={e => { e.stopPropagation(); deleteMood(m.mood_id); }}
                    disabled={draft.length <= 1}
                    title="Remove mood"
                    style={{
                      width: 28, height: 28, flexShrink: 0,
                      background: "transparent",
                      border: "1px solid transparent",
                      borderRadius: 6,
                      color: draft.length <= 1 ? "rgba(255,255,255,0.1)" : "var(--vt-text-tertiary)",
                      cursor: draft.length <= 1 ? "not-allowed" : "pointer",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 14, transition: "all 0.15s",
                    }}
                    onMouseEnter={e => {
                      if (draft.length > 1) {
                        e.currentTarget.style.background = "rgba(224,112,112,0.12)";
                        e.currentTarget.style.color = "#e07070";
                        e.currentTarget.style.borderColor = "rgba(224,112,112,0.2)";
                      }
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.background = "transparent";
                      e.currentTarget.style.color = "var(--vt-text-tertiary)";
                      e.currentTarget.style.borderColor = "transparent";
                    }}
                  >✕</button>
                </div>

                {/* Expanded: vertical color list */}
                {expanded && (
                  <div style={{ borderTop: "1px solid var(--vt-border)", padding: "10px 12px 12px 48px", borderRadius: "0 0 10px 10px", background: "var(--vt-bg-secondary)" }}>
                    <p style={{ fontSize: 10, color: "var(--vt-text-tertiary)", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 8 }}>Color</p>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>

                      {/* 5 presets */}
                      {COLOR_PRESETS.map(p => {
                        const selected = m.color.toLowerCase() === p.color.toLowerCase();
                        return (
                          <div key={p.color} onClick={() => updateColor(m.mood_id, p.color)} style={{
                            display: "flex", alignItems: "center", gap: 10,
                            padding: "5px 8px", borderRadius: 7, cursor: "pointer",
                            background: selected ? "rgba(255,255,255,0.06)" : "transparent",
                            border: selected ? "1px solid rgba(255,255,255,0.1)" : "1px solid transparent",
                            transition: "all 0.12s",
                          }}>
                            <div style={{ width: 22, height: 22, borderRadius: "50%", background: p.color, flexShrink: 0, transform: selected ? "scale(1.15)" : "scale(1)", transition: "transform 0.12s" }} />
                            <span style={{ fontSize: 12, color: "var(--vt-text-tertiary)", flex: 1 }}>{p.name}</span>
                            <span style={{ fontSize: 13, color: "white", opacity: selected ? 1 : 0, transition: "opacity 0.12s" }}>✓</span>
                          </div>
                        );
                      })}

                      {/* Custom color */}
                      <div
                        onClick={() => document.getElementById(`color-input-${m.mood_id}`)?.click()}
                        style={{
                          display: "flex", alignItems: "center", gap: 10,
                          padding: "5px 8px", borderRadius: 7, cursor: "pointer",
                          background: customColor ? "rgba(255,255,255,0.06)" : "transparent",
                          border: customColor ? "1px solid rgba(255,255,255,0.1)" : "1px solid transparent",
                          transition: "all 0.12s", position: "relative",
                        }}
                      >
                        <div style={{
                          width: 22, height: 22, borderRadius: "50%", flexShrink: 0,
                          background: customColor ? m.color : "transparent",
                          border: customColor ? "2px solid rgba(255,255,255,0.5)" : "1.5px dashed rgba(255,255,255,0.3)",
                          display: "flex", alignItems: "center", justifyContent: "center",
                          fontSize: 11, color: "var(--vt-text-tertiary)",
                          transform: customColor ? "scale(1.15)" : "scale(1)",
                          transition: "transform 0.12s",
                        }}>
                          {customColor ? "" : "＋"}
                        </div>
                        <span style={{ fontSize: 12, color: "var(--vt-text-tertiary)", flex: 1 }}>
                          {customColor ? `Custom (${m.color})` : "Custom…"}
                        </span>
                        <span style={{ fontSize: 13, color: "white", opacity: customColor ? 1 : 0, transition: "opacity 0.12s" }}>✓</span>

                        {/* Hidden native color input */}
                        <input
                          id={`color-input-${m.mood_id}`}
                          type="color"
                          value={m.color}
                          onChange={e => updateColor(m.mood_id, e.target.value)}
                          onClick={e => e.stopPropagation()}
                          style={{ position: "absolute", opacity: 0, width: 0, height: 0, pointerEvents: "none" }}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* Add mood */}
          {draft.length < MAX_MOODS ? (
            <div onClick={addMood} style={{
              display: "flex", alignItems: "center", gap: 10,
              padding: "10px 12px", borderRadius: 10,
              border: "1px dashed var(--vt-border)",
              color: "var(--vt-text-tertiary)", cursor: "pointer", fontSize: 13,
              transition: "all 0.15s",
            }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = "var(--vt-accent)"; e.currentTarget.style.color = "var(--vt-accent)"; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = "var(--vt-border)"; e.currentTarget.style.color = "var(--vt-text-tertiary)"; }}
            >
              <span style={{ fontSize: 18 }}>＋</span>
              <span>Add a mood</span>
            </div>
          ) : (
            <p style={{ fontSize: 11, color: "var(--vt-text-tertiary)", textAlign: "center", padding: "8px 0", fontStyle: "italic" }}>
              12 mood maximum reached
            </p>
          )}

          {/* Save error */}
          {saveError && (
            <p style={{
              fontSize: 12, color: "#e07070",
              background: "rgba(224,112,112,0.08)",
              border: "1px solid rgba(224,112,112,0.2)",
              borderRadius: 8, padding: "8px 12px", margin: 0,
            }}>
              {saveError}
            </p>
          )}
        </div>

        {/* Save button */}
        <button
          onClick={handleSave}
          disabled={isSaving}
          style={{
            margin: "4px 20px 20px",
            padding: 13,
            background: isSaving ? "rgba(200,169,126,0.5)" : "var(--vt-accent)",
            color: "#1a1a1f",
            border: "none", borderRadius: 10,
            fontFamily: "'DM Sans', sans-serif", fontSize: 14, fontWeight: 500,
            cursor: isSaving ? "not-allowed" : "pointer",
            letterSpacing: "0.03em",
            transition: "opacity 0.15s",
            flexShrink: 0,
          }}
        >
          {isSaving ? "Saving…" : "Save changes"}
        </button>
      </div>
    </>
  );
}
