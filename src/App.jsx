import { useState, useEffect, useRef, useCallback } from "react";
import { createClient } from "@supabase/supabase-js";

// ── Supabase client ───────────────────────────────────────────────────────────
const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

// MONTH_DATA: per-month accent/bg/text are intentional seasonal theming — kept as-is.
// These are NOT replaced with tokens because each month should feel distinct.
const MONTH_DATA = [
  { name: "January",   short: "Jan", days: 31, shape: "snowflake",   bg: "#EEF3F8", accent: "#5E8EB5", text: "#2C4A6E" },
  { name: "February",  short: "Feb", days: 28, shape: "heart",       bg: "#FBF0F5", accent: "#B56E8E", text: "#6E2C4A" },
  { name: "March",     short: "Mar", days: 31, shape: "clover",      bg: "#EEF8F1", accent: "#4EA870", text: "#1C6040" },
  { name: "April",     short: "Apr", days: 30, shape: "raindrop",    bg: "#EEF1F8", accent: "#5E7EB5", text: "#2C3A6E" },
  { name: "May",       short: "May", days: 31, shape: "tulip",       bg: "#FBF0F5", accent: "#C46898", text: "#5E1C3A" },
  { name: "June",      short: "Jun", days: 30, shape: "icecream",    bg: "#FFF8F2", accent: "#D87848", text: "#7A3C18" },
  { name: "July",      short: "Jul", days: 31, shape: "star",        bg: "#FBF0F0", accent: "#C05050", text: "#6E2020" },
  { name: "August",    short: "Aug", days: 31, shape: "sun",         bg: "#FDFAF0", accent: "#C09828", text: "#6A4E10" },
  { name: "September", short: "Sep", days: 30, shape: "mapleleaf",   bg: "#EEF8FB", accent: "#4EA8BA", text: "#1C6070" },
  { name: "October",   short: "Oct", days: 31, shape: "pumpkin",     bg: "#FBF3EE", accent: "#C07838", text: "#6E3010" },
  { name: "November",  short: "Nov", days: 30, shape: "tree",        bg: "#F0F5EE", accent: "#688050", text: "#283C18" },
  { name: "December",  short: "Dec", days: 31, shape: "gingerbread", bg: "#FBF0F0", accent: "#C84040", text: "#701818" },
];

// MOODS: colors updated to Varatrac brand palette (weather-mapped emotional colors).
// IDs are unchanged — all existing Supabase data resolves correctly.
// color values use CSS custom properties so dark mode works automatically.
const MOODS = [
  { id: 1, name: "Joyful",  color: "var(--vt-mood-joy)",     emoji: "✨" },
  { id: 2, name: "Sad",     color: "var(--vt-mood-low)",     emoji: "💧" },
  { id: 3, name: "Tired",   color: "var(--vt-mood-foggy)",   emoji: "😴" },
  { id: 4, name: "Meh",     color: "var(--vt-mood-calm)",    emoji: "☁️" },
  { id: 5, name: "Anxious", color: "var(--vt-mood-anxious)", emoji: "🌀" },
  { id: 6, name: "Annoyed", color: "var(--vt-mood-stormy)",  emoji: "🙄" },
];

const HABITS = [
  { id: "am_teeth", name: "AM Teeth",  icon: "🪥" },
  { id: "pm_teeth", name: "PM Teeth",  icon: "🪥" },
  { id: "floss",    name: "Flossing",  icon: "🦷" },
  { id: "skincare", name: "Skincare",  icon: "🧴" },
  { id: "meds",     name: "Meds",      icon: "💊" },
  { id: "exercise", name: "Exercise",  icon: "🏃" },
  { id: "stretch",  name: "Stretch",   icon: "🧘" },
  { id: "dogs",     name: "Walk Dogs", icon: "🐶" },
];

// ── SVG Shapes ────────────────────────────────────────────────────────────────
// NOTE: All shapes now use style={{ fill }} and style={{ stroke }} instead of
// fill= and stroke= attributes. This is required for CSS custom property colors
// (like var(--vt-mood-joy)) to work inside SVG. Attribute-based fill/stroke
// does not resolve CSS variables; inline styles do.

function resolveMoodColor(color) {
  // If color is a CSS variable string like "var(--vt-mood-joy)", resolve it
  // to a real hex value for drop-shadow filters (which can't use CSS vars).
  // Falls back gracefully to a neutral shadow if resolution fails.
  if (!color || !color.startsWith("var(")) return color;
  try {
    const varName = color.replace("var(", "").replace(")", "").trim();
    const resolved = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
    return resolved || "#8BADC0";
  } catch {
    return "#8BADC0";
  }
}

function Snowflake({ filled, fillColor, accent, size = 44 }) {
  const col = filled ? fillColor : (accent || "#5E8EB5");
  const shadowCol = resolveMoodColor(col);
  const op = filled ? 0.9 : 0.4;
  const items = [];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const x1 = 20 + 16 * Math.cos(a), y1 = 20 + 16 * Math.sin(a);
    items.push(<line key={`l${i}`} x1={20} y1={20} x2={x1} y2={y1} style={{ stroke: col }} strokeWidth="2.2" strokeLinecap="round" opacity={op} />);
    const mx = 20 + 8 * Math.cos(a), my = 20 + 8 * Math.sin(a);
    for (const d of [1, -1]) {
      const ba = a + d * Math.PI / 3;
      items.push(<line key={`b${i}${d}`} x1={mx} y1={my} x2={mx + 5 * Math.cos(ba)} y2={my + 5 * Math.sin(ba)} style={{ stroke: col }} strokeWidth="1.5" strokeLinecap="round" opacity={op} />);
    }
  }
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" style={{ display: "block", filter: filled ? `drop-shadow(0 2px 5px ${shadowCol}70)` : "none", transition: "filter 0.3s" }}>
      {items}
      <circle cx="20" cy="20" r="2.5" style={{ fill: col }} opacity={op} />
    </svg>
  );
}

function Heart({ filled, fillColor, accent, size = 44 }) {
  const col = filled ? fillColor : (accent || "#B56E8E");
  const shadowCol = resolveMoodColor(col);
  return (
    <svg width={size} height={size * 0.88} viewBox="0 0 40 35" style={{ display: "block", filter: filled ? `drop-shadow(0 2px 5px ${shadowCol}70)` : "none", transition: "filter 0.3s" }}>
      <path d="M20 32C20 32 2.5 20 2.5 11.5C2.5 6.5 6.8 2 12 2C15.2 2 18 3.7 20 6.2C22 3.7 24.8 2 28 2C33.2 2 37.5 6.5 37.5 11.5C37.5 20 20 32 20 32Z"
        style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" opacity={filled ? 0.9 : 0.42} />
      {filled && <path d="M13 10C13 10 9 13 9 17" stroke="rgba(255,255,255,0.4)" strokeWidth="2" strokeLinecap="round" fill="none" />}
    </svg>
  );
}

function Clover({ filled, fillColor, accent, size = 44 }) {
  const col = filled ? fillColor : (accent || "#4EA870");
  const shadowCol = resolveMoodColor(col);
  const op = filled ? 0.88 : 0.42;
  return (
    <svg width={size} height={size * 1.18} viewBox="0 0 44 54" style={{ display: "block", filter: filled ? `drop-shadow(0 2px 5px ${shadowCol}70)` : "none", transition: "filter 0.3s" }}>
      <circle cx="22" cy="12" r="11" style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth={filled ? 0 : 2} opacity={op} />
      <circle cx="32" cy="22" r="11" style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth={filled ? 0 : 2} opacity={op} />
      <circle cx="22" cy="32" r="11" style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth={filled ? 0 : 2} opacity={op} />
      <circle cx="12" cy="22" r="11" style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth={filled ? 0 : 2} opacity={op} />
      {filled && <circle cx="22" cy="21" r="5" fill="rgba(255,255,255,0.22)" />}
      <path d="M22 33 Q25 42 27 52" style={{ stroke: col }} strokeWidth="2.5" fill="none" strokeLinecap="round" opacity={op} />
    </svg>
  );
}

function Raindrop({ filled, fillColor, accent, size = 44 }) {
  const col = filled ? fillColor : (accent || "#5E7EB5");
  const shadowCol = resolveMoodColor(col);
  return (
    <svg width={size * 0.72} height={size} viewBox="0 0 29 40" style={{ display: "block", filter: filled ? `drop-shadow(0 2px 5px ${shadowCol}70)` : "none", transition: "filter 0.3s" }}>
      <path d="M14.5 1.5 C14.5 1.5 2 16 2 25 C2 32.8 7.6 38.5 14.5 38.5 C21.4 38.5 27 32.8 27 25 C27 16 14.5 1.5 14.5 1.5Z"
        style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" opacity={filled ? 0.9 : 0.42} />
      {filled && <path d="M10 10C10 10 7 17 7 21" stroke="rgba(255,255,255,0.5)" strokeWidth="2" strokeLinecap="round" fill="none" />}
    </svg>
  );
}

function Tulip({ filled, fillColor, accent, size = 44 }) {
  const fc = filled ? fillColor : (accent || "#C46898");
  const gc = filled ? "#5A9B55" : fc;
  const shadowCol = resolveMoodColor(fc);
  const op = filled ? 0.9 : 0.42;
  return (
    <svg width={size * 0.82} height={size * 1.18} viewBox="0 0 34 48" style={{ display: "block", filter: filled ? `drop-shadow(0 2px 5px ${shadowCol}70)` : "none", transition: "filter 0.3s" }}>
      <line x1="17" y1="31" x2="17" y2="46" style={{ stroke: gc }} strokeWidth="2.5" strokeLinecap="round" opacity={op} />
      <path d="M17 42 Q4 37 3 28 Q11 32 17 38 Z" style={{ fill: filled ? gc : "none", stroke: filled ? "none" : gc }} strokeWidth="1.4" opacity={op} />
      <path d="M17 42 Q30 37 31 28 Q23 32 17 38 Z" style={{ fill: filled ? gc : "none", stroke: filled ? "none" : gc }} strokeWidth="1.4" opacity={op} />
      <path d="M8 31 Q6 19 10 12 Q14 6 17 5 Q20 6 24 12 Q28 19 26 31 Z" style={{ fill: filled ? fc : "none", stroke: filled ? "none" : fc }} strokeWidth="1.5" strokeLinejoin="round" opacity={op} />
      {filled && <>
        <path d="M10 12 Q17 18 17 31" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" fill="none" />
        <path d="M24 12 Q17 18 17 31" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" fill="none" />
        <line x1="8" y1="31" x2="26" y2="31" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
      </>}
    </svg>
  );
}

function IceCream({ filled, fillColor, accent, size = 44 }) {
  const col = filled ? fillColor : (accent || "#D87848");
  const shadowCol = resolveMoodColor(col);
  const op = filled ? 0.9 : 0.42;
  const coneC = filled ? "rgba(200,155,80,0.88)" : col;
  return (
    <svg width={size * 0.88} height={size * 1.05} viewBox="0 0 35 46" style={{ display: "block", filter: filled ? `drop-shadow(0 2px 5px ${shadowCol}70)` : "none", transition: "filter 0.3s" }}>
      <circle cx="17.5" cy="14" r="13" style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" opacity={op} />
      <path d="M6 24 L17.5 46 L29 24 Z" style={{ fill: filled ? coneC : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" strokeLinejoin="round" opacity={op} />
      {filled && <>
        <line x1="11.5" y1="26" x2="17" y2="43" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" />
        <line x1="17.5" y1="24" x2="23" y2="43" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" />
        <line x1="8" y1="30" x2="27" y2="30" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
        <circle cx="12" cy="10" r="3.5" fill="rgba(255,255,255,0.3)" />
      </>}
    </svg>
  );
}

function Star({ filled, fillColor, accent, size = 44 }) {
  const col = filled ? fillColor : (accent || "#C05050");
  const shadowCol = resolveMoodColor(col);
  const pts = [];
  for (let i = 0; i < 5; i++) {
    const ao = (i * 4 * Math.PI) / 5 - Math.PI / 2;
    const ai = ((i * 4 + 2) * Math.PI) / 5 - Math.PI / 2;
    pts.push(`${20 + 16 * Math.cos(ao)},${20 + 16 * Math.sin(ao)}`);
    pts.push(`${20 + 6.5 * Math.cos(ai)},${20 + 6.5 * Math.sin(ai)}`);
  }
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" style={{ display: "block", filter: filled ? `drop-shadow(0 2px 5px ${shadowCol}70)` : "none", transition: "filter 0.3s" }}>
      <polygon points={pts.join(" ")} style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" strokeLinejoin="round" opacity={filled ? 0.9 : 0.42} />
    </svg>
  );
}

function Sun({ filled, fillColor, accent, size = 44 }) {
  const col = filled ? fillColor : (accent || "#C09828");
  const shadowCol = resolveMoodColor(col);
  const op = filled ? 0.9 : 0.42;
  const rays = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    rays.push(<line key={i} x1={20 + 11 * Math.cos(a)} y1={20 + 11 * Math.sin(a)} x2={20 + 18 * Math.cos(a)} y2={20 + 18 * Math.sin(a)} style={{ stroke: col }} strokeWidth="2.5" strokeLinecap="round" opacity={op} />);
  }
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" style={{ display: "block", filter: filled ? `drop-shadow(0 2px 5px ${shadowCol}70)` : "none", transition: "filter 0.3s" }}>
      {rays}
      <circle cx="20" cy="20" r="9" style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" opacity={op} />
    </svg>
  );
}

function MapleLeaf({ filled, fillColor, accent, size = 44 }) {
  const col = filled ? fillColor : (accent || "#4EA8BA");
  const shadowCol = resolveMoodColor(col);
  const op = filled ? 0.9 : 0.42;
  const path = "M22,3 L25,10 L31,7 L29,14 L37,14 L32,21 L39,25 L33,27 L36,35 L27,30 L25,44 L22,46 L19,44 L17,30 L8,35 L11,27 L5,25 L12,21 L7,14 L15,14 L13,7 L19,10 Z";
  return (
    <svg width={size} height={size * 1.1} viewBox="0 0 44 50" style={{ display: "block", filter: filled ? `drop-shadow(0 2px 5px ${shadowCol}70)` : "none", transition: "filter 0.3s" }}>
      <g transform="rotate(180, 22, 25)">
        <path d={path} style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" strokeLinejoin="round" opacity={op} />
        <line x1="22" y1="46" x2="22" y2="50" style={{ stroke: col }} strokeWidth="2.2" strokeLinecap="round" opacity={op} />
        {filled && <>
          <line x1="22" y1="40" x2="22" y2="10" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
          <line x1="22" y1="28" x2="33" y2="20" stroke="rgba(255,255,255,0.15)" strokeWidth="0.8" />
          <line x1="22" y1="28" x2="11" y2="20" stroke="rgba(255,255,255,0.15)" strokeWidth="0.8" />
        </>}
      </g>
    </svg>
  );
}

function Pumpkin({ filled, fillColor, accent, size = 44 }) {
  const col = filled ? fillColor : (accent || "#C07838");
  const shadowCol = resolveMoodColor(col);
  const stemCol = filled ? "#5A7A30" : col;
  const op = filled ? 0.9 : 0.42;
  return (
    <svg width={size} height={size * 1.05} viewBox="0 0 44 46" style={{ display: "block", filter: filled ? `drop-shadow(0 2px 5px ${shadowCol}70)` : "none", transition: "filter 0.3s" }}>
      <path d="M22 9 Q23 4 27 3 Q30 2 29 5" style={{ stroke: stemCol }} strokeWidth="2.5" fill="none" strokeLinecap="round" opacity={op} />
      <ellipse cx="15" cy="28" rx="10" ry="14" style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" opacity={filled ? 0.75 : op} />
      <ellipse cx="29" cy="28" rx="10" ry="14" style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" opacity={filled ? 0.75 : op} />
      <ellipse cx="22" cy="27" rx="12" ry="16" style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" opacity={op} />
      {filled && <>
        <path d="M22 11 Q16 20 16 27 Q16 35 22 42" stroke="rgba(255,255,255,0.22)" strokeWidth="1.4" fill="none" />
        <path d="M22 11 Q28 20 28 27 Q28 35 22 42" stroke="rgba(255,255,255,0.22)" strokeWidth="1.4" fill="none" />
      </>}
    </svg>
  );
}

function Tree({ filled, fillColor, accent, size = 44 }) {
  const col = filled ? fillColor : (accent || "#688050");
  const shadowCol = resolveMoodColor(col);
  const op = filled ? 0.9 : 0.42;
  return (
    <svg width={size} height={size * 1.05} viewBox="0 0 44 46" style={{ display: "block", filter: filled ? `drop-shadow(0 2px 5px ${shadowCol}70)` : "none", transition: "filter 0.3s" }}>
      <polygon points="22,16 3,36 41,36" style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" strokeLinejoin="round" opacity={op} />
      <polygon points="22,8 7,27 37,27" style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" strokeLinejoin="round" opacity={filled ? 0.82 : op} />
      <polygon points="22,2 12,18 32,18" style={{ fill: filled ? col : "none", stroke: filled ? "none" : col }} strokeWidth="1.5" strokeLinejoin="round" opacity={filled ? 0.68 : op} />
      <rect x="18" y="36" width="8" height="8" rx="2" style={{ fill: filled ? "rgba(130,85,45,0.85)" : col, stroke: filled ? "none" : col }} strokeWidth="1.5" opacity={op} />
    </svg>
  );
}

function GingerbreadMan({ filled, fillColor, accent, size = 44 }) {
  const col = filled ? fillColor : (accent || "#C84040");
  const shadowCol = resolveMoodColor(col);
  const op = filled ? 0.9 : 0.42;
  const sp = {
    style: { fill: filled ? col : "none", stroke: filled ? "none" : col },
    strokeWidth: "1.8", strokeLinejoin: "round", strokeLinecap: "round", opacity: op,
  };
  return (
    <svg width={size} height={size * 1.18} viewBox="0 0 44 54" style={{ display: "block", filter: filled ? `drop-shadow(0 2px 5px ${shadowCol}70)` : "none", transition: "filter 0.3s" }}>
      <circle cx="22" cy="10" r="9" {...sp} />
      <path d="M14 19 Q10 25 11 34 Q12 42 18 45 Q22 47 22 47 Q22 47 26 45 Q32 42 33 34 Q34 25 30 19 Q27 17 22 17 Q17 17 14 19 Z" {...sp} />
      <path d="M15 23 Q6 20 4 27 Q5 30 10 29 L15 26" {...sp} />
      <path d="M29 23 Q38 20 40 27 Q39 30 34 29 L29 26" {...sp} />
      <path d="M18 45 Q15 48 13 52 Q16 53 19 51 L21 47" {...sp} />
      <path d="M26 45 Q29 48 31 52 Q28 53 25 51 L23 47" {...sp} />
      {filled && <>
        <circle cx="22" cy="26" r="1.5" fill="rgba(255,255,255,0.45)" />
        <circle cx="22" cy="33" r="1.5" fill="rgba(255,255,255,0.45)" />
        <circle cx="22" cy="40" r="1.5" fill="rgba(255,255,255,0.45)" />
      </>}
    </svg>
  );
}

const SHAPES = {
  snowflake: Snowflake, heart: Heart,     clover: Clover,      raindrop: Raindrop,
  tulip: Tulip,         icecream: IceCream, star: Star,         sun: Sun,
  mapleleaf: MapleLeaf, pumpkin: Pumpkin, tree: Tree,           gingerbread: GingerbreadMan,
};

// ── Supabase data layer ───────────────────────────────────────────────────────
async function loadMonth(year, month) {
  const { data, error } = await supabase
    .from("entries")
    .select("day, moods, habits, sleep_hours, journal_text")
    .eq("year", year)
    .eq("month", month);

  if (error) { console.error("loadMonth:", error); return {}; }

  const moodData = {}, habitData = {}, sleepData = {}, journalData = {};
  for (const row of data || []) {
    if (row.moods?.length)       moodData[row.day]    = row.moods;
    if (row.habits?.length)      habitData[row.day]   = row.habits;
    if (row.sleep_hours != null) sleepData[row.day]   = row.sleep_hours;
    if (row.journal_text)        journalData[row.day] = row.journal_text;
  }
  return { moodData, habitData, sleepData, journalData };
}

async function upsertDay(year, month, day, fields) {
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await supabase.from("entries").upsert(
    { user_id: user.id, year, month, day, updated_at: new Date().toISOString(), ...fields },
    { onConflict: "user_id,year,month,day" }
  );
  if (error) console.error("upsertDay:", error);
}

// ── Login screen ──────────────────────────────────────────────────────────────
function LoginScreen() {
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode]         = useState("password"); // "password" | "magic"
  const [sent, setSent]         = useState(false);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState("");

  async function handlePassword() {
    if (!email.trim() || !password.trim()) return;
    setLoading(true);
    setError("");
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password: password.trim(),
    });
    setLoading(false);
    if (error) setError(error.message);
  }

  async function handleMagicLink() {
    if (!email.trim()) return;
    setLoading(true);
    setError("");
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin },
    });
    setLoading(false);
    if (error) { setError(error.message); return; }
    setSent(true);
  }

  return (
    <div style={{
      minHeight: "100vh", display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
      background: "radial-gradient(ellipse at 30% 20%, var(--vt-bg-secondary), transparent 60%), var(--vt-bg-primary)",
      fontFamily: "'DM Sans', sans-serif", padding: "24px",
    }}>
      <div style={{ fontSize: "40px", marginBottom: "16px" }}>🌿</div>
      <h1 style={{ fontFamily: "'Lora', serif", fontSize: "28px", fontWeight: "600", color: "var(--vt-text-primary)", marginBottom: "8px", textAlign: "center" }}>
        My Tracker
      </h1>
      <p style={{ color: "var(--vt-text-tertiary)", fontSize: "14px", marginBottom: "32px", textAlign: "center", maxWidth: "280px" }}>
        Your personal mood, habit & journal companion
      </p>

      {sent ? (
        <div style={{ textAlign: "center", maxWidth: "300px" }}>
          <div style={{ fontSize: "32px", marginBottom: "12px" }}>📬</div>
          <p style={{ color: "var(--vt-accent)", fontWeight: "500", marginBottom: "8px" }}>Check your email!</p>
          <p style={{ color: "var(--vt-text-tertiary)", fontSize: "13px" }}>
            We sent a magic link to <strong>{email}</strong>. Click it to sign in.
          </p>
          <button onClick={() => setSent(false)} style={{ marginTop: "16px", border: "none", background: "transparent", color: "var(--vt-text-tertiary)", fontSize: "12px", cursor: "pointer", textDecoration: "underline" }}>
            Try a different method
          </button>
        </div>
      ) : (
        <div style={{ width: "100%", maxWidth: "320px" }}>

          {/* Mode toggle */}
          <div style={{ display: "flex", background: "var(--vt-bg-secondary)", borderRadius: "12px", padding: "3px", marginBottom: "20px" }}>
            {[["password", "Password"], ["magic", "Magic Link"]].map(([val, label]) => (
              <button key={val} onClick={() => { setMode(val); setError(""); }} style={{
                flex: 1, padding: "7px", borderRadius: "9px", border: "none",
                background: mode === val ? "var(--vt-bg-primary)" : "transparent",
                color: mode === val ? "var(--vt-text-primary)" : "var(--vt-text-tertiary)",
                fontSize: "13px", fontWeight: mode === val ? "500" : "400",
                cursor: "pointer", fontFamily: "'DM Sans', sans-serif",
                boxShadow: mode === val ? "0 1px 4px rgba(0,0,0,0.08)" : "none",
                transition: "all 0.15s ease",
              }}>{label}</button>
            ))}
          </div>

          {/* Email field — shown in both modes */}
          <input
            type="email"
            placeholder="your@email.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            onKeyDown={e => e.key === "Enter" && (mode === "password" ? handlePassword() : handleMagicLink())}
            style={{
              width: "100%", padding: "14px 16px", borderRadius: "14px",
              border: "1.5px solid var(--vt-border)", fontSize: "15px",
              fontFamily: "'DM Sans', sans-serif", outline: "none",
              background: "var(--vt-bg-primary)", marginBottom: "10px",
              color: "var(--vt-text-primary)", boxSizing: "border-box",
            }}
          />

          {/* Password field — only in password mode */}
          {mode === "password" && (
            <input
              type="password"
              placeholder="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handlePassword()}
              style={{
                width: "100%", padding: "14px 16px", borderRadius: "14px",
                border: "1.5px solid var(--vt-border)", fontSize: "15px",
                fontFamily: "'DM Sans', sans-serif", outline: "none",
                background: "var(--vt-bg-primary)", marginBottom: "10px",
                color: "var(--vt-text-primary)", boxSizing: "border-box",
              }}
            />
          )}

          {error && (
            <p style={{ color: "#C05050", fontSize: "12px", marginBottom: "10px", margin: "0 0 10px" }}>{error}</p>
          )}

          {/* Submit button */}
          <button
            onClick={mode === "password" ? handlePassword : handleMagicLink}
            disabled={loading || !email.trim() || (mode === "password" && !password.trim())}
            style={{
              width: "100%", padding: "14px", borderRadius: "14px", border: "none",
              background: (loading || !email.trim() || (mode === "password" && !password.trim()))
                ? "var(--vt-bg-tertiary)"
                : "var(--vt-accent)",
              color: (loading || !email.trim() || (mode === "password" && !password.trim()))
                ? "var(--vt-text-tertiary)"
                : "var(--vt-accent-text)",
              fontSize: "15px", fontWeight: "500", cursor: "pointer",
              fontFamily: "'DM Sans', sans-serif", transition: "background 0.2s",
              boxSizing: "border-box",
            }}
          >
            {loading ? "Signing in…" : mode === "password" ? "Sign In" : "Send Magic Link ✨"}
          </button>

          <p style={{ color: "var(--vt-text-tertiary)", fontSize: "11px", textAlign: "center", marginTop: "16px" }}>
            {mode === "password"
              ? "Use the password set up for your account."
              : "No password needed — we'll email you a link."}
          </p>
        </div>
      )}
    </div>
  );
}

// ── MoodPicker ────────────────────────────────────────────────────────────────
function MoodPicker({ day, rect, currentMoods, onToggle, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const fn = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
    document.addEventListener("pointerdown", fn, true);
    return () => document.removeEventListener("pointerdown", fn, true);
  }, [onClose]);

  const left = Math.max(8, Math.min((rect.x || 160) - 104, window.innerWidth - 228));
  const top  = Math.max(60, (rect.y || 300) - 260);
  const moods = currentMoods || [];

  return (
    <div ref={ref} style={{
      position: "fixed", top, left, zIndex: 9999,
      background: "var(--vt-bg-primary)", borderRadius: "20px",
      boxShadow: "0 16px 56px rgba(0,0,0,0.18), 0 4px 16px rgba(0,0,0,0.10)",
      padding: "14px 12px", width: "216px",
      animation: "popIn 0.18s cubic-bezier(0.34, 1.56, 0.64, 1)",
    }}>
      <style>{`@keyframes popIn { from { opacity:0; transform:scale(0.88) translateY(6px); } to { opacity:1; transform:scale(1) translateY(0); } }`}</style>
      <p style={{ margin: "0 0 10px", fontSize: "11px", color: "var(--vt-text-tertiary)", textAlign: "center", letterSpacing: "0.7px", textTransform: "uppercase" }}>
        Day {day} · select all that apply
      </p>
      {MOODS.map(m => {
        const sel = moods.includes(m.id);
        // For border/background we need a resolved hex — CSS vars don't work in border shorthand
        const resolvedColor = resolveMoodColor(m.color);
        return (
          <button key={m.id} onClick={() => onToggle(m.id)} style={{
            display: "flex", alignItems: "center", gap: "10px",
            width: "100%", padding: "8px 10px", marginBottom: "3px", borderRadius: "10px",
            border: `2px solid ${sel ? resolvedColor : "transparent"}`,
            background: sel ? `${resolvedColor}22` : "transparent",
            cursor: "pointer", transition: "all 0.15s ease", fontFamily: "'DM Sans', sans-serif",
          }}>
            <div style={{ width: "14px", height: "14px", borderRadius: "3px", background: resolvedColor, flexShrink: 0 }} />
            <span style={{ fontSize: "13px", color: "var(--vt-text-secondary)", flex: 1, textAlign: "left" }}>{m.emoji} {m.name}</span>
            {sel && <span style={{ fontSize: "12px", color: resolvedColor, fontWeight: "600" }}>✓</span>}
          </button>
        );
      })}
      <button onClick={onClose} style={{
        width: "100%", marginTop: "8px", padding: "8px", border: "none", borderRadius: "10px",
        background: moods.length > 0 ? "var(--vt-bg-secondary)" : "transparent",
        color: moods.length > 0 ? "var(--vt-text-secondary)" : "var(--vt-text-tertiary)",
        fontSize: "12px", cursor: "pointer", fontFamily: "'DM Sans', sans-serif", fontWeight: "500",
      }}>
        {moods.length > 0 ? `Done  ·  ${moods.length} selected` : "Nothing logged"}
      </button>
    </div>
  );
}

// ── MoodTab ───────────────────────────────────────────────────────────────────
function MoodTab({ month, monthIdx, year, moodData, toggleMood }) {
  const [picker, setPicker] = useState(null);
  const Shape = SHAPES[month.shape];
  const today = new Date();
  const todayDay = today.getMonth() === monthIdx && today.getFullYear() === year ? today.getDate() : null;

  return (
    <div>
      <style>{`.dc:hover { background: var(--vt-bg-secondary) !important; transform: scale(1.04); } .dc { transition: all 0.13s ease; }`}</style>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(58px, 1fr))", gap: "4px" }}>
        {Array.from({ length: month.days }, (_, i) => i + 1).map(day => {
          const moods = moodData[day] || [];
          const primaryMood = MOODS.find(m => m.id === moods[0]);
          const isToday = day === todayDay;
          return (
            <div key={day} className="dc"
              onClick={e => {
                const r = e.currentTarget.getBoundingClientRect();
                setPicker({ day, rect: { x: r.left + r.width / 2, y: r.top } });
              }}
              style={{
                display: "flex", flexDirection: "column", alignItems: "center", gap: "2px",
                padding: "8px 4px 5px", borderRadius: "12px", cursor: "pointer",
                border: isToday ? `1.5px solid ${month.accent}55` : "1.5px solid transparent",
                background: isToday ? `${month.accent}0C` : "transparent",
              }}>
              <Shape filled={moods.length > 0} fillColor={primaryMood?.color || month.accent} accent={month.accent} size={40} />
              <span style={{ fontSize: "10px", color: isToday ? month.accent : "var(--vt-text-tertiary)", fontWeight: isToday ? "600" : "400" }}>{day}</span>
              {moods.length > 1 && (
                <div style={{ display: "flex", gap: "2px", justifyContent: "center" }}>
                  {moods.map(mid => {
                    const m = MOODS.find(x => x.id === mid);
                    const resolvedColor = resolveMoodColor(m?.color);
                    return <div key={mid} style={{ width: "5px", height: "5px", borderRadius: "50%", background: resolvedColor || "var(--vt-border)" }} />;
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {picker && (
        <MoodPicker day={picker.day} rect={picker.rect} currentMoods={moodData[picker.day] || []}
          onToggle={id => toggleMood(picker.day, id)}
          onClose={() => setPicker(null)} />
      )}
    </div>
  );
}

// ── HabitsTab ─────────────────────────────────────────────────────────────────
function HabitsTab({ month, monthIdx, year, habitData, sleepData, toggleHabit, updateSleep }) {
  const today = new Date();
  const todayDay = today.getMonth() === monthIdx && today.getFullYear() === year ? today.getDate() : null;
  const initWS = todayDay ? Math.max(1, Math.min(todayDay - 3, month.days - 6)) : 1;
  const [ws, setWs] = useState(initWS);

  useEffect(() => {
    const init = todayDay ? Math.max(1, Math.min(todayDay - 3, month.days - 6)) : 1;
    setWs(init);
  }, [monthIdx]);

  const we = Math.min(ws + 6, month.days);
  const days = Array.from({ length: we - ws + 1 }, (_, i) => ws + i);

  return (
    <div>
      <style>{`input[type=number]::-webkit-inner-spin-button,input[type=number]::-webkit-outer-spin-button{-webkit-appearance:none;}input[type=number]{-moz-appearance:textfield;}`}</style>
      <div style={{ display: "flex", alignItems: "center", marginBottom: "20px" }}>
        <button onClick={() => setWs(Math.max(1, ws - 7))} disabled={ws <= 1} style={{
          width: "38px", height: "38px", borderRadius: "50%", flexShrink: 0,
          border: `1.5px solid ${ws <= 1 ? "var(--vt-border)" : month.accent}`,
          background: "transparent", color: ws <= 1 ? "var(--vt-text-tertiary)" : month.accent,
          fontSize: "20px", cursor: ws <= 1 ? "default" : "pointer",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>‹</button>
        <span style={{ flex: 1, textAlign: "center", fontSize: "13px", color: "var(--vt-text-tertiary)" }}>{month.name} {ws}–{we}</span>
        <button onClick={() => setWs(Math.min(month.days - 6, ws + 7))} disabled={we >= month.days} style={{
          width: "38px", height: "38px", borderRadius: "50%", flexShrink: 0,
          border: `1.5px solid ${we >= month.days ? "var(--vt-border)" : month.accent}`,
          background: "transparent", color: we >= month.days ? "var(--vt-text-tertiary)" : month.accent,
          fontSize: "20px", cursor: we >= month.days ? "default" : "pointer",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>›</button>
      </div>
      <div style={{ overflowX: "auto" }}>
        <div style={{ minWidth: `${196 + days.length * 44}px` }}>
          <div style={{ display: "grid", gridTemplateColumns: `196px repeat(${days.length}, 44px)`, marginBottom: "12px" }}>
            <div />
            {days.map(d => (
              <div key={d} style={{ textAlign: "center", fontSize: "12px", color: d === todayDay ? month.accent : "var(--vt-text-tertiary)", fontWeight: d === todayDay ? "600" : "400" }}>{d}</div>
            ))}
          </div>
          {HABITS.map(habit => (
            <div key={habit.id} style={{ display: "grid", gridTemplateColumns: `196px repeat(${days.length}, 44px)`, alignItems: "center", marginBottom: "10px" }}>
              <div style={{ fontSize: "13px", color: "var(--vt-text-secondary)", display: "flex", gap: "8px", paddingRight: "12px" }}>
                <span>{habit.icon}</span>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{habit.name}</span>
              </div>
              {days.map(day => {
                const done = (habitData[day] || []).includes(habit.id);
                return (
                  <div key={day} style={{ display: "flex", justifyContent: "center" }}>
                    <button onClick={() => toggleHabit(day, habit.id)} style={{
                      width: "30px", height: "30px", borderRadius: "50%",
                      border: `2px solid ${done ? month.accent : "var(--vt-border)"}`,
                      background: done ? month.accent : "transparent",
                      cursor: "pointer", transition: "all 0.18s ease",
                      display: "flex", alignItems: "center", justifyContent: "center", padding: 0, flexShrink: 0,
                    }}>
                      {done && <span style={{ color: "#fff", fontSize: "13px", lineHeight: 1 }}>✓</span>}
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
          <div style={{ height: "1px", background: "var(--vt-border)", margin: "14px 0 16px" }} />
          <div style={{ display: "grid", gridTemplateColumns: `196px repeat(${days.length}, 44px)`, alignItems: "center" }}>
            <div style={{ fontSize: "13px", color: "var(--vt-text-secondary)", display: "flex", gap: "8px", paddingRight: "12px" }}>
              <span>🌙</span><span>Hours Sleep</span>
            </div>
            {days.map(day => {
              const val = sleepData[day];
              const hasVal = val !== undefined && val !== null && String(val) !== "";
              return (
                <div key={day} style={{ display: "flex", justifyContent: "center" }}>
                  <input type="number" min="0" max="24" step="0.5"
                    value={hasVal ? val : ""}
                    onChange={e => updateSleep(day, e.target.value === "" ? null : parseFloat(e.target.value))}
                    style={{
                      width: "36px", height: "30px", textAlign: "center",
                      border: `1.5px solid ${hasVal ? month.accent : "var(--vt-border)"}`,
                      borderRadius: "8px", fontSize: "11px",
                      background: hasVal ? `${month.accent}18` : "transparent",
                      color: hasVal ? month.text : "var(--vt-text-tertiary)",
                      outline: "none", fontFamily: "'DM Sans', sans-serif", padding: "0 2px",
                    }}
                    placeholder="—"
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── SleepScatter ──────────────────────────────────────────────────────────────
function SleepScatter({ month, sleepData }) {
  const W = 300, H = 170, padL = 36, padB = 28, padT = 14, padR = 22;
  const chartW = W - padL - padR, chartH = H - padT - padB;
  const points = Object.entries(sleepData).map(([d, h]) => ({ day: parseInt(d), hours: parseFloat(h) })).filter(p => !isNaN(p.hours) && p.hours >= 0);
  if (points.length === 0) return <div style={{ textAlign: "center", color: "var(--vt-text-tertiary)", fontSize: "13px", padding: "28px 0", fontStyle: "italic" }}>Log sleep in the Habits tab to see your chart</div>;
  const maxH = Math.max(10, ...points.map(p => p.hours));
  const xScale = d => padL + ((d - 1) / Math.max(month.days - 1, 1)) * chartW;
  const yScale = h => padT + chartH - (h / maxH) * chartH;
  const yTicks = [0, 2, 4, 6, 8, 10].filter(t => t <= maxH + 0.5);
  const xTicks = [1, Math.round(month.days * 0.33), Math.round(month.days * 0.67), month.days];
  const sorted = [...points].sort((a, b) => a.day - b.day);
  const avg = points.reduce((s, p) => s + p.hours, 0) / points.length;
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: "block" }}>
      {yTicks.map(t => (<g key={t}><line x1={padL} y1={yScale(t)} x2={W - padR} y2={yScale(t)} stroke="var(--vt-border)" strokeWidth="1" /><text x={padL - 4} y={yScale(t) + 4} textAnchor="end" fontSize="8" fill="var(--vt-text-tertiary)" fontFamily="DM Sans,sans-serif">{t}h</text></g>))}
      <line x1={padL} y1={padT} x2={padL} y2={padT + chartH} stroke="var(--vt-border-strong)" strokeWidth="1.5" />
      <line x1={padL} y1={padT + chartH} x2={W - padR} y2={padT + chartH} stroke="var(--vt-border-strong)" strokeWidth="1.5" />
      {xTicks.map(d => (<text key={d} x={xScale(d)} y={H - 4} textAnchor="middle" fontSize="8" fill="var(--vt-text-tertiary)" fontFamily="DM Sans,sans-serif">{d}</text>))}
      {points.length >= 3 && <line x1={padL} y1={yScale(avg)} x2={W - padR} y2={yScale(avg)} stroke={month.accent} strokeWidth="1.2" strokeDasharray="4,3" opacity="0.35" />}
      {sorted.length > 1 && <polyline points={sorted.map(p => `${xScale(p.day)},${yScale(p.hours)}`).join(" ")} fill="none" stroke={month.accent + "45"} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />}
      {points.map(({ day, hours }) => (<g key={day}><circle cx={xScale(day)} cy={yScale(hours)} r="5" fill={month.accent} opacity="0.82" /><circle cx={xScale(day)} cy={yScale(hours)} r="2" fill="white" opacity="0.65" /></g>))}
      {points.length >= 3 && <text x={W - padR + 2} y={yScale(avg) + 4} fontSize="7.5" fill={month.accent} fontFamily="DM Sans,sans-serif" opacity="0.6">avg</text>}
    </svg>
  );
}

// ── StatsTab ──────────────────────────────────────────────────────────────────
function StatsTab({ month, moodData, habitData, sleepData }) {
  const counts = {};
  MOODS.forEach(m => { counts[m.id] = 0; });
  Object.values(moodData).forEach(arr => (arr || []).forEach(id => { if (counts[id] !== undefined) counts[id]++; }));
  const totalMoodDays = Object.keys(moodData).length;
  const totalMoodEntries = Object.values(counts).reduce((a, b) => a + b, 0);
  const topMood = totalMoodEntries > 0 ? MOODS.find(m => m.id === +Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0]) : null;
  const hCounts = {};
  HABITS.forEach(h => { hCounts[h.id] = 0; });
  Object.values(habitData).forEach(hs => (hs || []).forEach(id => { if (hCounts[id] !== undefined) hCounts[id]++; }));
  const sleepPoints = Object.values(sleepData).map(v => parseFloat(v)).filter(v => !isNaN(v) && v > 0);
  const avgSleep = sleepPoints.length > 0 ? (sleepPoints.reduce((a, b) => a + b, 0) / sleepPoints.length).toFixed(1) : null;
  const statCards = [
    { label: "Days Logged", val: `${totalMoodDays}/${month.days}` },
    { label: "Top Mood", val: topMood ? `${topMood.emoji} ${topMood.name}` : "—" },
    ...(avgSleep ? [{ label: "Avg Sleep", val: `${avgSleep}h` }] : []),
  ];
  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${statCards.length}, 1fr)`, gap: "10px", marginBottom: "28px" }}>
        {statCards.map(s => (
          <div key={s.label} style={{ background: "var(--vt-bg-secondary)", borderRadius: "16px", padding: "16px 10px", boxShadow: "0 2px 16px rgba(0,0,0,0.06)", textAlign: "center" }}>
            <div style={{ fontSize: "17px", fontWeight: "600", fontFamily: "'Lora', serif", color: month.accent, marginBottom: "4px" }}>{s.val}</div>
            <div style={{ fontSize: "10px", color: "var(--vt-text-tertiary)", letterSpacing: "0.4px", textTransform: "uppercase" }}>{s.label}</div>
          </div>
        ))}
      </div>
      <h3 style={{ fontFamily: "'Lora', serif", fontSize: "14px", color: "var(--vt-text-tertiary)", fontWeight: "400", letterSpacing: "0.4px", margin: "0 0 14px" }}>Mood Distribution</h3>
      {MOODS.map(m => {
        const c = counts[m.id], pct = totalMoodEntries > 0 ? (c / totalMoodEntries) * 100 : 0;
        const resolvedColor = resolveMoodColor(m.color);
        return (
          <div key={m.id} style={{ marginBottom: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "5px" }}>
              <span style={{ fontSize: "13px", color: "var(--vt-text-secondary)" }}>{m.emoji} {m.name}</span>
              <span style={{ fontSize: "12px", color: "var(--vt-text-tertiary)" }}>{c} time{c !== 1 ? "s" : ""}</span>
            </div>
            <div style={{ background: "var(--vt-bg-tertiary)", borderRadius: "6px", height: "8px", overflow: "hidden" }}>
              <div style={{ width: `${pct}%`, background: resolvedColor, borderRadius: "6px", height: "100%", transition: "width 0.7s ease" }} />
            </div>
          </div>
        );
      })}
      <h3 style={{ fontFamily: "'Lora', serif", fontSize: "14px", color: "var(--vt-text-tertiary)", fontWeight: "400", letterSpacing: "0.4px", margin: "28px 0 14px" }}>Sleep This Month</h3>
      <div style={{ background: "var(--vt-bg-secondary)", borderRadius: "16px", padding: "14px 10px", boxShadow: "0 2px 16px rgba(0,0,0,0.06)", marginBottom: "28px" }}>
        <SleepScatter month={month} sleepData={sleepData} />
      </div>
      <h3 style={{ fontFamily: "'Lora', serif", fontSize: "14px", color: "var(--vt-text-tertiary)", fontWeight: "400", letterSpacing: "0.4px", margin: "0 0 14px" }}>Habit Completion</h3>
      {HABITS.map(h => {
        const c = hCounts[h.id], pct = (c / month.days) * 100;
        return (
          <div key={h.id} style={{ marginBottom: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "5px" }}>
              <span style={{ fontSize: "13px", color: "var(--vt-text-secondary)" }}>{h.icon} {h.name}</span>
              <span style={{ fontSize: "12px", color: "var(--vt-text-tertiary)" }}>{c}/{month.days}</span>
            </div>
            <div style={{ background: "var(--vt-bg-tertiary)", borderRadius: "6px", height: "8px", overflow: "hidden" }}>
              <div style={{ width: `${pct}%`, background: month.accent, borderRadius: "6px", height: "100%", transition: "width 0.7s ease", opacity: 0.75 }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Journal ───────────────────────────────────────────────────────────────────
const DAY_NAMES = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

function formatEntryDate(day, monthIdx) {
  return new Date(year, monthIdx, day).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
}

function JournalEntry({ day, monthIdx, month, text, onSave, onBack, moodData, habitData }) {
  const [value, setValue]   = useState(text || "");
  const timerRef            = useRef(null);
  const textareaRef         = useRef(null);

  useEffect(() => { setTimeout(() => textareaRef.current?.focus(), 120); }, []);

  function handleChange(e) {
    setValue(e.target.value);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => onSave(e.target.value), 900);
  }

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const dayMoods   = (moodData[day] || []).map(id => MOODS.find(m => m.id === id)).filter(Boolean);
  const habitCount = (habitData[day] || []).length;
  const wordCount  = value.trim() === "" ? 0 : value.trim().split(/\s+/).length;
  const lineHeight = 32;

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 100,
      background: `radial-gradient(ellipse at 20% 10%, color-mix(in srgb, ${month.bg} 18%, transparent), transparent 50%), var(--vt-journal-bg)`,
      display: "flex", flexDirection: "column",
      fontFamily: "'DM Sans', sans-serif",
      animation: "slideUp 0.22s cubic-bezier(0.34,1.2,0.64,1)",
    }}>
      <style>{`
        @keyframes slideUp { from { opacity:0; transform:translateY(18px); } to { opacity:1; transform:translateY(0); } }
        .journal-textarea::placeholder { color: var(--vt-text-tertiary); }
        .journal-textarea:focus { outline: none; }
      `}</style>

      {/* Journal header bar */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "14px 20px 10px",
        borderBottom: "1px solid var(--vt-border)",
        background: "var(--vt-journal-bg)",
        backdropFilter: "blur(10px)", flexShrink: 0,
      }}>
        <button onClick={onBack} style={{ display: "flex", alignItems: "center", gap: "6px", border: "none", background: "transparent", cursor: "pointer", color: month.accent, fontFamily: "'DM Sans', sans-serif", fontSize: "14px", fontWeight: "500", padding: "4px 0" }}>
          <span style={{ fontSize: "18px", lineHeight: 1 }}>‹</span>{month.name}
        </button>
        <span style={{ fontSize: "11px", color: "var(--vt-text-tertiary)", letterSpacing: "0.3px" }}>
          {wordCount > 0 ? `${wordCount} word${wordCount !== 1 ? "s" : ""}` : "start writing…"}
        </span>
        <button onClick={() => { clearTimeout(timerRef.current); onSave(value); onBack(); }} style={{ border: "none", background: month.accent, color: "#fff", borderRadius: "12px", padding: "6px 14px", cursor: "pointer", fontFamily: "'DM Sans', sans-serif", fontSize: "12px", fontWeight: "500" }}>Save</button>
      </div>

      {/* Mood/habit strip */}
      {(dayMoods.length > 0 || habitCount > 0) && (
        <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 22px", background: `${month.accent}0C`, borderBottom: "1px solid var(--vt-border)", flexShrink: 0, flexWrap: "wrap" }}>
          {dayMoods.length > 0 && (
            <div style={{ display: "flex", gap: "5px", alignItems: "center" }}>
              <span style={{ fontSize: "10px", color: "var(--vt-text-tertiary)", textTransform: "uppercase", letterSpacing: "0.4px" }}>Feeling</span>
              {dayMoods.map(m => {
                const resolvedColor = resolveMoodColor(m.color);
                return (
                  <span key={m.id} style={{ fontSize: "11px", padding: "2px 8px", borderRadius: "10px", background: `${resolvedColor}25`, color: resolvedColor, fontWeight: "500", border: `1px solid ${resolvedColor}40` }}>
                    {m.emoji} {m.name}
                  </span>
                );
              })}
            </div>
          )}
          {habitCount > 0 && <span style={{ fontSize: "11px", color: "var(--vt-text-tertiary)", marginLeft: "auto" }}>{habitCount}/{HABITS.length} habits ✓</span>}
        </div>
      )}

      {/* Notebook writing area */}
      <div style={{ flex: 1, overflowY: "auto", position: "relative" }}>
        <div style={{ maxWidth: "680px", margin: "0 auto", padding: "0 0 120px", position: "relative" }}>
          <div style={{ padding: "28px 52px 8px 72px", fontFamily: "'Lora', serif" }}>
            <div style={{ fontSize: "11px", color: month.accent, letterSpacing: "0.8px", textTransform: "uppercase", marginBottom: "4px", opacity: 0.7 }}>{year}</div>
            <h2 style={{ fontSize: "clamp(20px, 4vw, 28px)", fontWeight: "600", color: month.text, margin: 0, lineHeight: 1.2 }}>{formatEntryDate(day, monthIdx)}</h2>
          </div>
          <div style={{ position: "relative", padding: "16px 0 0" }}>
            {/* Left margin rule */}
            <div style={{ position: "absolute", top: 0, bottom: 0, left: "54px", width: "1.5px", background: "var(--vt-journal-margin)", opacity: 0.55, pointerEvents: "none" }} />
            {/* Ruled lines */}
            <div style={{ position: "absolute", inset: 0, pointerEvents: "none", backgroundImage: `repeating-linear-gradient(transparent, transparent ${lineHeight - 1}px, var(--vt-journal-rule) ${lineHeight - 1}px, var(--vt-journal-rule) ${lineHeight}px)` }} />
            <textarea ref={textareaRef} className="journal-textarea" value={value} onChange={handleChange}
              placeholder="What's on your mind today?"
              style={{
                position: "relative", zIndex: 1,
                width: "100%", minHeight: "calc(100vh - 260px)",
                padding: `4px 48px 60px 72px`, boxSizing: "border-box",
                background: "transparent", border: "none", resize: "none",
                fontFamily: "'Lora', serif", fontSize: "16px",
                lineHeight: `${lineHeight}px`,
                color: "var(--vt-journal-text)", letterSpacing: "0.1px",
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function JournalTab({ month, monthIdx, journalData, moodData, onOpenEntry }) {
  const firstDow = new Date(year, monthIdx, 1).getDay();
  const today    = new Date();
  const todayDay = today.getMonth() === monthIdx && today.getFullYear() === year ? today.getDate() : null;
  const cells    = [];
  for (let b = 0; b < firstDow; b++) cells.push(null);
  for (let d = 1; d <= month.days; d++) cells.push(d);

  return (
    <div>
      <style>{`.jday:hover { background: var(--vt-bg-secondary) !important; transform: scale(1.02); } .jday { transition: all 0.12s ease; }`}</style>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", marginBottom: "6px" }}>
        {DAY_NAMES.map(d => (
          <div key={d} style={{ textAlign: "center", fontSize: "10px", color: "var(--vt-text-tertiary)", letterSpacing: "0.4px", padding: "4px 0", textTransform: "uppercase" }}>{d}</div>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "4px" }}>
        {cells.map((day, idx) => {
          if (!day) return <div key={`blank-${idx}`} />;
          const entry    = journalData[day];
          const hasEntry = entry && entry.trim().length > 0;
          const preview  = hasEntry ? entry.trim().replace(/\s+/g, " ").slice(0, 42) : null;
          const isToday  = day === todayDay;
          const dayMoods = (moodData[day] || []).map(id => MOODS.find(m => m.id === id)).filter(Boolean);
          return (
            <div key={day} className="jday" onClick={() => onOpenEntry(day)} style={{
              borderRadius: "12px", padding: "8px 6px 7px", cursor: "pointer", minHeight: "72px",
              border: isToday ? `1.5px solid ${month.accent}55` : hasEntry ? `1.5px solid ${month.accent}22` : `1.5px solid var(--vt-border)`,
              background: hasEntry ? `${month.accent}08` : isToday ? `${month.accent}0A` : "transparent",
              display: "flex", flexDirection: "column", gap: "4px",
            }}>
              <div style={{ fontSize: "12px", fontWeight: isToday ? "600" : "400", color: isToday ? month.accent : hasEntry ? month.text : "var(--vt-text-tertiary)", lineHeight: 1 }}>{day}</div>
              {dayMoods.length > 0 && (
                <div style={{ display: "flex", gap: "2px", flexWrap: "wrap" }}>
                  {dayMoods.map(m => {
                    const resolvedColor = resolveMoodColor(m.color);
                    return <div key={m.id} style={{ width: "5px", height: "5px", borderRadius: "50%", background: resolvedColor, flexShrink: 0 }} />;
                  })}
                </div>
              )}
              {preview && (
                <p style={{ margin: 0, fontSize: "9px", color: "var(--vt-text-tertiary)", lineHeight: "1.4", overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", fontFamily: "'Lora', serif", fontStyle: "italic" }}>{preview}</p>
              )}
              {!hasEntry && <div style={{ marginTop: "auto", fontSize: "14px", opacity: 0.15, textAlign: "right" }}>✏️</div>}
            </div>
          );
        })}
      </div>
      <p style={{ textAlign: "center", fontSize: "11px", color: "var(--vt-text-tertiary)", marginTop: "20px" }}>
        {Object.values(journalData).filter(e => e && e.trim()).length} entries this month
      </p>
    </div>
  );
}

// ── App ───────────────────────────────────────────────────────────────────────
export default function App() {
  const today = new Date();
  const [session,     setSession]     = useState(undefined);
  const [year, setYear] = useState(new Date().getFullYear());
  const [monthIdx,    setMonthIdx]    = useState(today.getMonth());
  const [tab,         setTab]         = useState("mood");
  const [moodData,    setMoodData]    = useState({});
  const [habitData,   setHabitData]   = useState({});
  const [sleepData,   setSleepData]   = useState({});
  const [journalData, setJournalData] = useState({});
  const [openEntry,   setOpenEntry]   = useState(null);
  const navRef = useRef(null);
  const month  = MONTH_DATA[monthIdx];

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session ?? null));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const link = document.createElement("link");
    link.rel  = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Lora:wght@400;600&family=DM+Sans:opsz,wght@9..40,300;9..40,400;9..40,500&display=swap";
    document.head.appendChild(link);
  }, []);

  useEffect(() => {
    if (!session) return;
    loadMonth(year, monthIdx + 1).then(({ moodData: m, habitData: h, sleepData: s, journalData: j }) => {
      setMoodData(m || {});
      setHabitData(h || {});
      setSleepData(s || {});
      setJournalData(j || {});
    });
  }, [session, monthIdx, year]);

  useEffect(() => {
  if (navRef.current) {
    const currentYear = new Date().getFullYear();
    if (year === currentYear) {
      navRef.current.children[monthIdx]?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  }
}, [monthIdx, year]);

  const upsert = useCallback((day, fields) => {
    return upsertDay(year, monthIdx + 1, day, {
      moods:        fields.moods        ?? (moodData[day]    || []),
      habits:       fields.habits       ?? (habitData[day]   || []),
      sleep_hours:  fields.sleep_hours  !== undefined ? fields.sleep_hours  : (sleepData[day]   ?? null),
      journal_text: fields.journal_text !== undefined ? fields.journal_text : (journalData[day] ?? null),
    });
  }, [year, monthIdx, moodData, habitData, sleepData, journalData]);

  async function toggleMood(day, moodId) {
    const arr = moodData[day] ? [...moodData[day]] : [];
    const idx = arr.indexOf(moodId);
    if (idx >= 0) arr.splice(idx, 1); else arr.push(moodId);
    const nd = { ...moodData };
    if (arr.length === 0) delete nd[day]; else nd[day] = arr;
    setMoodData(nd);
    await upsert(day, { moods: arr });
  }

  async function toggleHabit(day, habitId) {
    const nd = { ...habitData };
    const s  = new Set(nd[day] || []);
    s.has(habitId) ? s.delete(habitId) : s.add(habitId);
    nd[day] = [...s];
    setHabitData(nd);
    await upsert(day, { habits: nd[day] });
  }

  async function updateSleep(day, hours) {
    const nd = { ...sleepData };
    if (hours === null || hours === undefined || isNaN(hours)) delete nd[day]; else nd[day] = hours;
    setSleepData(nd);
    await upsert(day, { sleep_hours: nd[day] ?? null });
  }

  async function updateJournal(day, text) {
    const nd = { ...journalData };
    if (!text || text.trim() === "") delete nd[day]; else nd[day] = text;
    setJournalData(nd);
    await upsert(day, { journal_text: nd[day] ?? null });
  }

  if (session === undefined) {
    return <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "DM Sans, sans-serif", color: "var(--vt-text-tertiary)", fontSize: "14px" }}>Loading…</div>;
  }

  if (!session) return <LoginScreen />;

  const Shape  = SHAPES[month.shape];
  const logged = Object.keys(moodData).length;

  return (
    <div style={{
      minHeight: "100vh",
      background: `radial-gradient(ellipse at 20% 10%, color-mix(in srgb, ${month.bg} 18%, transparent), transparent 55%), radial-gradient(ellipse at 80% 90%, color-mix(in srgb, ${month.bg} 18%, transparent), transparent 55%), var(--vt-bg-primary)`,
      fontFamily: "'DM Sans', sans-serif",
      color: "var(--vt-text-primary)",
      transition: "background 0.6s ease",
      paddingBottom: "72px",
    }}>

      {/* Year nav */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "12px", padding: "14px 14px 0" }}>
        <button onClick={() => setYear(y => y - 1)} style={{
          background: "none", border: "none", cursor: "pointer",
          fontSize: "16px", color: "var(--vt-text-tertiary)", padding: "4px 8px", lineHeight: 1,
        }}>‹</button>
        <span style={{
          fontFamily: "'DM Sans', sans-serif", fontSize: "13px", fontWeight: "500",
          color: "var(--vt-text-tertiary)", letterSpacing: "0.08em", minWidth: "36px", textAlign: "center",
        }}>{year}</span>
        <button onClick={() => setYear(y => y + 1)} style={{
          background: "none", border: "none", cursor: "pointer",
          fontSize: "16px", color: "var(--vt-text-tertiary)", padding: "4px 8px", lineHeight: 1,
        }}>›</button>
      </div>

      {/* Month nav */}
      <div ref={navRef} style={{ display: "flex", gap: "2px", padding: "14px 14px 0", overflowX: "auto", scrollbarWidth: "none", WebkitOverflowScrolling: "touch" }}>
        {MONTH_DATA.map((m, i) => (
          <button key={i} onClick={() => setMonthIdx(i)} style={{
            padding: "6px 13px", borderRadius: "20px", border: "none",
            background: monthIdx === i ? month.accent : "transparent",
            color: monthIdx === i ? "#fff" : "var(--vt-text-tertiary)",
            fontFamily: "'DM Sans', sans-serif", fontSize: "13px",
            fontWeight: monthIdx === i ? "500" : "400",
            cursor: "pointer", whiteSpace: "nowrap", transition: "all 0.2s ease", flexShrink: 0,
          }}>{m.short}</button>
        ))}
        <button onClick={() => supabase.auth.signOut()} style={{ marginLeft: "auto", padding: "6px 12px", borderRadius: "20px", border: "none", background: "transparent", color: "var(--vt-text-tertiary)", fontFamily: "'DM Sans', sans-serif", fontSize: "12px", cursor: "pointer", flexShrink: 0 }}>Sign out</button>
      </div>

      {/* Header */}
      <div style={{ padding: "18px 24px 8px", textAlign: "center" }}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: "6px", opacity: 0.5 }}>
          <Shape filled={false} fillColor={month.accent} accent={month.accent} size={22} />
        </div>
        <h1 style={{ fontFamily: "'Lora', serif", fontSize: "clamp(26px, 5.5vw, 40px)", fontWeight: "600", color: month.text, margin: "0 0 4px", letterSpacing: "-0.5px" }}>{month.name} {year}</h1>
        <p style={{ color: "var(--vt-text-tertiary)", fontSize: "12px", margin: 0 }}>{logged} of {month.days} days logged</p>
      </div>

      {/* Tab selector */}
      <div style={{ display: "flex", justifyContent: "center", padding: "10px 24px 18px" }}>
        {["mood", "habits", "journal", "stats"].map((t, i, arr) => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding: "8px 16px",
            border: `1.5px solid ${tab === t ? month.accent : "var(--vt-border)"}`,
            background: tab === t ? month.accent : "var(--vt-bg-primary)",
            color: tab === t ? "#fff" : "var(--vt-text-tertiary)",
            fontFamily: "'DM Sans', sans-serif", fontSize: "12px", fontWeight: "500",
            cursor: "pointer", textTransform: "capitalize",
            borderRadius: i === 0 ? "20px 0 0 20px" : i === arr.length - 1 ? "0 20px 20px 0" : "0",
            marginLeft: i > 0 ? "-1.5px" : 0, transition: "all 0.2s ease",
          }}>{t}</button>
        ))}
      </div>

      {/* Tab content */}
      <div style={{ padding: "0 14px", maxWidth: "720px", margin: "0 auto" }}>
        {tab === "mood" && <MoodTab month={month} monthIdx={monthIdx} year={year} moodData={moodData} toggleMood={toggleMood} />}
        {tab === "habits" && <HabitsTab month={month} monthIdx={monthIdx} year={year} habitData={habitData} sleepData={sleepData} toggleHabit={toggleHabit} updateSleep={updateSleep} />}
        {tab === "journal" && <JournalTab month={month} monthIdx={monthIdx} journalData={journalData} moodData={moodData} onOpenEntry={day => setOpenEntry(day)} />}
        {tab === "stats"   && <StatsTab   month={month} moodData={moodData} habitData={habitData}   sleepData={sleepData} />}
      </div>

      {/* Mood legend / bottom bar */}
      {tab !== "journal" && (
        <div style={{
          position: "fixed", bottom: 0, left: 0, right: 0,
          background: "var(--vt-bg-primary)",
          backdropFilter: "blur(14px)",
          borderTop: "1px solid var(--vt-border)",
          padding: "10px 14px",
          display: "flex", justifyContent: "center",
          gap: "clamp(4px, 1.5vw, 12px)", overflowX: "auto", scrollbarWidth: "none",
        }}>
          {MOODS.map(m => {
            const resolvedColor = resolveMoodColor(m.color);
            return (
              <div key={m.id} style={{ display: "flex", alignItems: "center", gap: "4px", flexShrink: 0 }}>
                <div style={{ width: "9px", height: "9px", borderRadius: "2px", background: resolvedColor }} />
                <span style={{ fontSize: "10px", color: "var(--vt-text-tertiary)", whiteSpace: "nowrap" }}>{m.emoji} {m.name}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Journal entry overlay */}
      {openEntry && (
        <JournalEntry
          day={openEntry} monthIdx={monthIdx} month={month}
          text={journalData[openEntry] || ""}
          moodData={moodData} habitData={habitData}
          onSave={text => updateJournal(openEntry, text)}
          onBack={() => setOpenEntry(null)}
        />
      )}
    </div>
  );
}
