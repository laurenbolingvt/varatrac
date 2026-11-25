import { useState, useRef, useEffect } from "react";

// Round avatar button (first letter of the email) with a small popover holding
// Account and Sign out. Closes on outside press, Escape, and after a choice.
export default function AccountMenu({ email, onAccount, onSignOut }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onPress = e => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    const onKey = e => {
      if (e.key === "Escape") { setOpen(false); buttonRef.current?.focus(); }
    };
    document.addEventListener("pointerdown", onPress);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPress);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const initial = (email || "").trim().charAt(0).toUpperCase() || "•";
  const choose = fn => () => { setOpen(false); fn(); };

  const item = {
    display: "block", width: "100%", textAlign: "left", border: "none", background: "none",
    padding: "10px 12px", borderRadius: "8px", cursor: "pointer",
    fontFamily: "'DM Sans', sans-serif", fontSize: "13px", color: "var(--vt-text-primary)",
  };

  return (
    <div ref={wrapRef} style={{ position: "relative" }}>
      <style>{`
        .vt-menu-item:hover, .vt-menu-item:focus-visible { background: var(--vt-bg-secondary) !important; outline: none; }
        @keyframes vtMenuPop { from { opacity: 0; transform: translateY(-4px) scale(0.98); } to { opacity: 1; transform: none; } }
        @media (prefers-reduced-motion: reduce) { .vt-menu-pop { animation: none !important; } }
      `}</style>
      <button
        ref={buttonRef}
        onClick={() => setOpen(o => !o)}
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        style={{
          width: "32px", height: "32px", borderRadius: "50%", cursor: "pointer",
          border: "1.5px solid var(--vt-border-strong)", background: "var(--vt-surface)",
          color: "var(--vt-text-secondary)", fontFamily: "'Lora', serif", fontSize: "13px", fontWeight: "500",
        }}
      >{initial}</button>
      {open && (
        <div role="menu" className="vt-menu-pop" style={{
          position: "absolute", right: 0, top: "40px", zIndex: 60, minWidth: "140px", padding: "4px",
          background: "var(--vt-surface)", border: "1px solid var(--vt-border)", borderRadius: "12px",
          boxShadow: "0 8px 24px rgba(0,0,0,0.18)", animation: "vtMenuPop 0.15s ease",
        }}>
          <button role="menuitem" className="vt-menu-item" onClick={choose(onAccount)} style={item}>Account</button>
          <button role="menuitem" className="vt-menu-item" onClick={choose(onSignOut)} style={item}>Sign out</button>
        </div>
      )}
    </div>
  );
}
