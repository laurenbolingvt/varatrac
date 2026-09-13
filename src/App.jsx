import { useState, useEffect, useRef, useCallback } from "react";
import { supabase, loadMonth, upsertDay } from "./supabase.js";
import { MONTH_DATA, DEFAULT_MOODS, DEFAULT_HABITS } from "./constants.js";
import { SHAPES, resolveMoodColor } from "./components/shapes/index.jsx";
import LoginScreen from "./components/LoginScreen.jsx";
import ResetPasswordScreen from "./components/ResetPasswordScreen.jsx";
import MoodTab     from "./components/MoodTab.jsx";
import MoodDrawer  from "./components/MoodDrawer.jsx";
import HabitsTab   from "./components/HabitsTab.jsx";
import StatsTab    from "./components/StatsTab.jsx";
import JournalTab, { JournalEntry } from "./components/JournalTab.jsx";
import WeatherTab from "./components/WeatherTab";

export default function App() {
  const today = new Date();

  // ── Auth & user ────────────────────────────────────────────────────────────
  const [currentUser, setCurrentUser] = useState(undefined); // undefined = loading, null = signed out
  const [passwordRecovery, setPasswordRecovery] = useState(false);

  // ── Navigation ─────────────────────────────────────────────────────────────
  const [year,     setYear]     = useState(today.getFullYear());
  const [monthIdx, setMonthIdx] = useState(today.getMonth());
  const [tab,      setTab]      = useState("mood");
  const navRef = useRef(null);
  const month  = MONTH_DATA[monthIdx];

  const now = new Date();
  const isCurrentMonth = year === now.getFullYear() && monthIdx === now.getMonth();

  // ── Entry data ─────────────────────────────────────────────────────────────
  const [moodData,    setMoodData]    = useState({});
  const [habitData,   setHabitData]   = useState({});
  const [sleepData,   setSleepData]   = useState({});
  const [journalData, setJournalData] = useState({});
  const [weatherData, setWeatherData] = useState({});
  const [openEntry,   setOpenEntry]   = useState(null);
  const openWeatherDay = openEntry ?? today.getDate();

  // ── Moods ──────────────────────────────────────────────────────────────────
  const [userMoods,    setUserMoods]    = useState([]);
  const [moodsLoading, setMoodsLoading] = useState(true);
  const [moodsError,   setMoodsError]   = useState(null);
  const [userHabits, setUserHabits] = useState([]);
  const [moodDrawerOpen, setMoodDrawerOpen] = useState(false);
  const [monthShapes, setMonthShapes] = useState({});

  // ── Google Fonts ───────────────────────────────────────────────────────────
  useEffect(() => {
    const link = document.createElement("link");
    link.rel  = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Lora:wght@400;600&family=DM+Sans:opsz,wght@9..40,300;9..40,400;9..40,500&display=swap";
    document.head.appendChild(link);
  }, []);

  // ── Auth listener ──────────────────────────────────────────────────────────
  // Single authoritative source of truth for currentUser.
  // Triggers mood load on sign-in and clears state on sign-out.
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      const user = session?.user ?? null;
      setCurrentUser(user);
      if (user) loadUserMoods(user.id);
                loadUserHabits(user.id);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const user = session?.user ?? null;
      setCurrentUser(user);
      if (event === "PASSWORD_RECOVERY") setPasswordRecovery(true);
      if (user) loadUserMoods(user.id);
                loadUserHabits(user.id);
      if (!user) {
        setUserMoods([]);
        setMoodsLoading(false);
        setUserHabits([]);
        // Clear all entry data on sign-out
        setMoodData({}); setHabitData({}); setSleepData({}); setJournalData({}); setWeatherData({});
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // ── Load month data ────────────────────────────────────────────────────────
  useEffect(() => {
    if (!currentUser) return;
    loadMonth(year, monthIdx + 1).then(({ moodData: m, habitData: h, sleepData: s, journalData: j, weatherData: w }) => {
      setMoodData(m || {});
      setHabitData(h || {});
      setSleepData(s || {});
      setJournalData(j || {});
      setWeatherData(w || {});
    });
  }, [currentUser, monthIdx, year]);

  // ── Scroll month nav to current month ─────────────────────────────────────
  useEffect(() => {
    if (navRef.current) {
      const currentYear = new Date().getFullYear();
      if (year === currentYear) {
        navRef.current.children[monthIdx]?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }
    }
  }, [monthIdx, year]);

  useEffect(() => {
    if (!isCurrentMonth && tab === "weather") {
      setTab("mood");
    }
  }, [isCurrentMonth, tab]);

  // ── upsert convenience wrapper ─────────────────────────────────────────────
  // Merges partial field updates with existing state so callers only pass what changed.
  // Uses cached currentUser — never calls getUser() on every write.
  const upsert = useCallback((day, fields) => {
  return upsertDay(currentUser?.id, year, monthIdx + 1, day, {
    moods:          fields.moods        ?? (moodData[day]    || []),
    habits:         fields.habits       ?? (habitData[day]   || []),
    sleep_hours:    fields.sleep_hours  !== undefined ? fields.sleep_hours  : (sleepData[day]   ?? null),
    journal_text:   fields.journal_text !== undefined ? fields.journal_text : (journalData[day] ?? null),
    weather_report: fields.weather_report !== undefined ? fields.weather_report : (weatherData[day] ?? null),
  });
}, [year, monthIdx, moodData, habitData, sleepData, journalData, weatherData, currentUser]);

  // ── loadUserMoods ──────────────────────────────────────────────────────────
  // Seeds default moods exactly once (idempotent via user_settings.moods_seeded).
  // Falls back to DEFAULT_MOODS if Supabase is unreachable so app stays usable.
  async function loadUserMoods(userId) {
    setMoodsLoading(true);
    setMoodsError(null);
    try {
      // Check seed flag
      const { data: settings, error: settingsError } = await supabase
        .from("user_settings")
        .select("moods_seeded, month_shapes")
        .eq("user_id", userId)
        .maybeSingle();
      if (settingsError) throw settingsError;
      setMonthShapes(settings?.month_shapes || {});

      // Seed if first time
      if (!settings?.moods_seeded) {
        const seedRows = DEFAULT_MOODS.map(m => ({ ...m, user_id: userId }));
        const { error: seedError } = await supabase
          .from("user_moods")
          .upsert(seedRows, { onConflict: "user_id,mood_id" });
        if (seedError) throw seedError;

        const { error: flagError } = await supabase
          .from("user_settings")
          .upsert({ user_id: userId, moods_seeded: true, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
        if (flagError) throw flagError;
      }

      // Load active moods
      const { data: moods, error: loadError } = await supabase
        .from("user_moods")
        .select("mood_id, name, color, sort_order")
        .eq("user_id", userId)
        .is("deleted_at", null)
        .order("sort_order", { ascending: true });
      if (loadError) throw loadError;

      setUserMoods(moods ?? []);
    } catch (err) {
      console.error("loadUserMoods:", err);
      setMoodsError("Couldn't load your moods. Reload to try again.");
      setUserMoods(DEFAULT_MOODS); // fallback so app isn't broken
    } finally {
      setMoodsLoading(false);
    }
  }
async function loadUserHabits(userId) {
  // Seed if first time
  const { count, error: countError } = await supabase
    .from("user_habits")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId);

  if (countError) { console.error("loadUserHabits count:", countError); return; }

  if (count === 0) {
    const seedRows = DEFAULT_HABITS.map(h => ({ ...h, user_id: userId }));
    const { error: seedError } = await supabase
      .from("user_habits")
      .insert(seedRows);
    if (seedError) { console.error("loadUserHabits seed:", seedError); return; }
  }

  // Fetch active habits
  const { data, error } = await supabase
    .from("user_habits")
    .select("*")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("sort_order", { ascending: true });

  if (error) { console.error("loadUserHabits fetch:", error); return; }
  setUserHabits(data ?? []);
}

// ── saveMoods ──────────────────────────────────────────────────────────────
  // Validates, soft-deletes removed moods, upserts full ordered list.
  // Called by MoodDrawer via onSave prop. Returns { error } or { error: null }.
  async function saveMoods(editedMoods) {
    if (!currentUser) return { error: "Not logged in" };

    // Client-side validation
    for (const m of editedMoods) {
      if (!m.name || m.name.trim().length === 0) {
        return { error: "Every mood needs a name. Please fill in the empty one before saving." };
      }
      if (!/^#[0-9a-fA-F]{6}$/.test(m.color)) {
        return { error: `Invalid color "${m.color}". Must be a 6-digit hex like #FF5733.` };
      }
    }
    if (editedMoods.length > 12) {
      return { error: "You can have a maximum of 12 moods." };
    }

    // Soft-delete moods that were removed in the drawer
    const editedIds  = new Set(editedMoods.map(m => m.mood_id));
    const currentIds = new Set(userMoods.map(m => m.mood_id));
    const deletedIds = [...currentIds].filter(id => !editedIds.has(id));

    if (deletedIds.length > 0) {
      const { error: deleteError } = await supabase
        .from("user_moods")
        .update({ deleted_at: new Date().toISOString() })
        .eq("user_id", currentUser.id)
        .in("mood_id", deletedIds);
      if (deleteError) {
        console.error("saveMoods soft-delete:", deleteError);
        return { error: "Couldn't remove that mood. Please try again." };
      }
    }

    // Upsert remaining moods with fresh sort_order (0, 1, 2…) — no gaps, no ties
    const upsertRows = editedMoods.map((m, i) => ({
      user_id:    currentUser.id,
      mood_id:    m.mood_id,
      name:       m.name.trim(),
      color:      m.color.toLowerCase(),
      sort_order: i,
      deleted_at: null,
    }));

    const { error } = await supabase
      .from("user_moods")
      .upsert(upsertRows, { onConflict: "user_id,mood_id" });

    if (error) {
      console.error("saveMoods upsert:", error);
      return { error: "Couldn't save your moods. Please try again." };
    }

    setUserMoods(editedMoods.map((m, i) => ({ ...m, sort_order: i })));
    return { error: null };
  }

  // ── saveMonthShape ─────────────────────────────────────────────────────────
  async function saveMonthShape(mIdx, shapeKey) {
    if (!currentUser) return;
    const updated = { ...monthShapes, [mIdx + 1]: shapeKey };
    setMonthShapes(updated);
    await supabase.from("user_settings").upsert(
      { user_id: currentUser.id, month_shapes: updated },
      { onConflict: "user_id" }
    );
  }

  // ── Entry mutations ────────────────────────────────────────────────────────
  async function toggleMood(day, moodId) {
    const arr = moodData[day] ? [...moodData[day]] : [];
    const idx = arr.indexOf(moodId);
    if (idx >= 0) arr.splice(idx, 1);
    else if (arr.length < 3) arr.push(moodId);
    else return;
    const nd = { ...moodData };
    if (arr.length === 0) delete nd[day]; else nd[day] = arr;
    setMoodData(nd);
    await upsert(day, { moods: arr });
  }

  async function removeLastMood(day) {
    const arr = moodData[day] ? [...moodData[day]] : [];
    if (arr.length === 0) return;
    arr.pop();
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

  // ── Render guards ──────────────────────────────────────────────────────────
  if (currentUser === undefined) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "DM Sans, sans-serif", color: "var(--vt-text-tertiary)", fontSize: "14px" }}>
        Loading…
      </div>
    );
  }

  // A password-recovery link lands here with an active session but must not
  // fall through to the app until the user sets a new password.
  if (passwordRecovery) return <ResetPasswordScreen onDone={() => setPasswordRecovery(false)} />;

  if (currentUser === null) return <LoginScreen />;

  // ── Render ─────────────────────────────────────────────────────────────────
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
        <button onClick={() => setYear(y => y - 1)} style={{ background: "none", border: "none", cursor: "pointer", fontSize: "16px", color: "var(--vt-text-tertiary)", padding: "4px 8px", lineHeight: 1 }}>‹</button>
        <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: "13px", fontWeight: "500", color: "var(--vt-text-tertiary)", letterSpacing: "0.08em", minWidth: "36px", textAlign: "center" }}>{year}</span>
        <button onClick={() => setYear(y => y + 1)} style={{ background: "none", border: "none", cursor: "pointer", fontSize: "16px", color: "var(--vt-text-tertiary)", padding: "4px 8px", lineHeight: 1 }}>›</button>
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
        <button onClick={() => supabase.auth.signOut()} style={{ marginLeft: "auto", padding: "6px 12px", borderRadius: "20px", border: "none", background: "transparent", color: "var(--vt-text-tertiary)", fontFamily: "'DM Sans', sans-serif", fontSize: "12px", cursor: "pointer", flexShrink: 0 }}>
          Sign out
        </button>
      </div>

      {/* Page header */}
      <div style={{ padding: "18px 24px 8px", textAlign: "center" }}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: "6px", opacity: 0.5 }}>
          <Shape filled={false} fillColor={month.accent} accent={month.accent} size={22} />
        </div>
        <h1 style={{ fontFamily: "'Lora', serif", fontSize: "clamp(26px, 5.5vw, 40px)", fontWeight: "600", color: month.text, margin: "0 0 4px", letterSpacing: "-0.5px" }}>
          {month.name} {year}
        </h1>
        <p style={{ color: "var(--vt-text-tertiary)", fontSize: "12px", margin: 0 }}>
          {logged} of {month.days} days logged
        </p>
      </div>

      {/* Tab selector */}
      <div style={{ display: "flex", justifyContent: "center", padding: "10px 24px 18px" }}>
        {["mood", "habits", "journal", ...(isCurrentMonth ? ["weather"] : []), "stats"].map((t, i, arr) => (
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
        {tab === "mood" && (
          <MoodTab
            month={month} monthIdx={monthIdx} year={year}
            moodData={moodData}
            userMoods={userMoods}
            moodsLoading={moodsLoading}
            moodsError={moodsError}
            toggleMood={toggleMood}
            removeLastMood={removeLastMood}
            onEditMoods={() => setMoodDrawerOpen(true)}
            monthShape={monthShapes[monthIdx + 1] || "stacked"}
            onShapeChange={(key) => saveMonthShape(monthIdx, key)}
          />
        )}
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
        {tab === "journal" && (
          <JournalTab
            month={month} monthIdx={monthIdx} year={year}
            journalData={journalData} moodData={moodData}
            userMoods={userMoods}
            onOpenEntry={day => setOpenEntry(day)}
          />
        )}
        {tab === "weather" && isCurrentMonth && (
          <WeatherTab
            year={year}
            month={monthIdx + 1}
            day={openWeatherDay}
            dayData={{ weather_report: weatherData[openWeatherDay] || null }}
            onSave={(fields) => {
              const w = fields.weather_report;
              setWeatherData(prev => ({ ...prev, [openWeatherDay]: w }));
              upsertDay(currentUser?.id, year, monthIdx + 1, openWeatherDay, { weather_report: w });
            }}
              currentUser={currentUser}
            />
          )}
          {tab === "stats" && (
            <StatsTab
              month={month}
              moodData={moodData} habitData={habitData} sleepData={sleepData}
              userMoods={userMoods}
              habits={userHabits}
            />
          )}
      </div>

      {/* Mood legend — bottom bar (hidden on journal tab) */}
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
          {userMoods.map(m => (
            <div key={m.mood_id} style={{ display: "flex", alignItems: "center", gap: "4px", flexShrink: 0 }}>
              <div style={{ width: "9px", height: "9px", borderRadius: "2px", background: resolveMoodColor(m.color) }} />
              <span style={{ fontSize: "10px", color: "var(--vt-text-tertiary)", whiteSpace: "nowrap" }}>{m.name}</span>
            </div>
          ))}
        </div>
      )}

      {/* Journal entry overlay */}
        {openEntry && (
    <JournalEntry
      day={openEntry} monthIdx={monthIdx} year={year} month={month}
      text={journalData[openEntry] || ""}
      moodData={moodData} habitData={habitData}
      userMoods={userMoods}
      userHabits={userHabits}
      onSave={text => updateJournal(openEntry, text)}
      onBack={() => setOpenEntry(null)}
      dayData={{ weather_report: weatherData[openEntry] || null }}
      onOpenWeather={() => {
        setOpenEntry(null);
        setTab("weather");
      }}
    />
  )}

      {/* Mood drawer */}
      <MoodDrawer
        isOpen={moodDrawerOpen}
        onClose={() => setMoodDrawerOpen(false)}
        userMoods={userMoods}
        onSave={saveMoods}
      />
    </div>
  );
}
