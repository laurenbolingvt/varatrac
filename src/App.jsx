import { useState, useEffect, useRef, useCallback } from "react";
import { supabase, loadMonth, upsertDay } from "./supabase.js";
import { MONTH_DATA, DEFAULT_MOODS, DEFAULT_HABITS, daysInMonth } from "./constants.js";
import { SHAPES, resolveMoodColor } from "./components/shapes/index.jsx";
import LoginScreen from "./components/LoginScreen.jsx";
import ResetPasswordScreen from "./components/ResetPasswordScreen.jsx";
import MoodTab     from "./components/MoodTab.jsx";
import MoodDrawer  from "./components/MoodDrawer.jsx";
import HabitsTab   from "./components/HabitsTab.jsx";
import StatsTab    from "./components/StatsTab.jsx";
import JournalTab, { JournalEntry } from "./components/JournalTab.jsx";
import WeatherTab from "./components/WeatherTab";
import AccountPanel from "./components/AccountPanel.jsx";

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
  const month  = { ...MONTH_DATA[monthIdx], days: daysInMonth(year, monthIdx) };

  const now = new Date();
  const isCurrentMonth = year === now.getFullYear() && monthIdx === now.getMonth();

  // ── Entry data ─────────────────────────────────────────────────────────────
  const [moodData,    setMoodData]    = useState({});
  const [habitData,   setHabitData]   = useState({});
  const [sleepData,   setSleepData]   = useState({});
  const [journalData, setJournalData] = useState({});
  const [weatherData, setWeatherData] = useState({});
  const [openEntry,   setOpenEntry]   = useState(null);
  // Day the weather tab shows: today unless the user jumped here from a journal entry.
  const [weatherDay, setWeatherDay] = useState(null);
  const openWeatherDay = weatherDay ?? today.getDate();

  // ── Moods ──────────────────────────────────────────────────────────────────
  const [userMoods,    setUserMoods]    = useState([]);
  const [moodsLoading, setMoodsLoading] = useState(true);
  const [moodsError,   setMoodsError]   = useState(null);
  const [userHabits, setUserHabits] = useState([]);
  const [moodDrawerOpen, setMoodDrawerOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [monthShapes, setMonthShapes] = useState({});

  // ── Auth listener ──────────────────────────────────────────────────────────
  // Single authoritative source of truth for currentUser.
  // getSession() and onAuthStateChange both report the same session on startup,
  // and the latter fires again on every token refresh — so user-scoped loading
  // and clearing only happen when the user's *id* actually changes. Without
  // this, each refresh refetched everything and could overwrite in-flight edits.
  const activeUserIdRef = useRef(undefined);
  useEffect(() => {
    function applyUser(user) {
      const id = user?.id ?? null;
      // Keep the same object identity when nothing meaningful changed.
      setCurrentUser(prev => (prev && prev.id === id ? prev : user));
      if (activeUserIdRef.current === id) return;
      activeUserIdRef.current = id;

      if (user) {
        loadUserMoods(user.id);
        loadUserHabits(user.id);
      } else {
        setUserMoods([]);
        setMoodsLoading(false);
        setUserHabits([]);
        setMonthShapes({});
        // Clear all entry data on sign-out
        setMoodData({}); setHabitData({}); setSleepData({}); setJournalData({}); setWeatherData({});
        setOpenEntry(null); setMoodDrawerOpen(false); setAccountOpen(false);
      }
    }

    supabase.auth.getSession().then(({ data: { session } }) => applyUser(session?.user ?? null));

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setPasswordRecovery(true);
      applyUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  // ── Load month data ────────────────────────────────────────────────────────
  // Keyed on the user's id (not the user object, which changes identity on
  // every token refresh) and guarded so a slow response for a month the user
  // has already left can't overwrite the one they're looking at.
  const userId = currentUser?.id;
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    loadMonth(year, monthIdx + 1).then(({ error, moodData: m, habitData: h, sleepData: s, journalData: j, weatherData: w }) => {
      if (cancelled) return;
      if (error) {
        showSaveError("Couldn't load this month. Reload to try again — anything you add won't overwrite existing entries.");
      }
      setMoodData(m || {});
      setHabitData(h || {});
      setSleepData(s || {});
      setJournalData(j || {});
      setWeatherData(w || {});
    });
    return () => { cancelled = true; };
  }, [userId, monthIdx, year]);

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

  // Leaving the weather tab forgets the journal-entry day so the next visit shows today.
  useEffect(() => {
    if (tab !== "weather") setWeatherDay(null);
  }, [tab]);

  // ── save helper ────────────────────────────────────────────────────────────
  // Sends ONLY the columns that changed. A row-wide upsert built from React
  // state would overwrite columns we haven't loaded (failed load, stale tab,
  // another device) with empty values — Postgres leaves omitted columns alone.
  // On failure: runs `rollback` (if given) and shows a visible error, so the UI
  // never claims data is saved when it isn't.
  const [saveError, setSaveError] = useState(null);
  const saveErrorTimer = useRef(null);
  const showSaveError = useCallback((msg) => {
    setSaveError(msg);
    clearTimeout(saveErrorTimer.current);
    saveErrorTimer.current = setTimeout(() => setSaveError(null), 6000);
  }, []);
  useEffect(() => () => clearTimeout(saveErrorTimer.current), []);

  // Rollbacks only run if the user is still on the month the write started in;
  // otherwise they'd patch the wrong month's state (loadMonth refetches anyway).
  const monthKeyRef = useRef("");
  monthKeyRef.current = `${year}-${monthIdx}`;

  const persist = useCallback(async (day, fields, { rollback, message } = {}) => {
    const startKey = monthKeyRef.current;
    const { error } = await upsertDay(currentUser?.id, year, monthIdx + 1, day, fields);
    if (error) {
      if (monthKeyRef.current === startKey) rollback?.();
      showSaveError(message || "Couldn't save that change. Check your connection and try again.");
    }
    return { error };
  }, [currentUser?.id, year, monthIdx, showSaveError]);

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
  // Seed if first time. Upsert + ignoreDuplicates (not a bare insert) so two
  // concurrent first-login loads can't collide on UNIQUE (user_id, habit_id)
  // and leave the user with no habits.
  const { count, error: countError } = await supabase
    .from("user_habits")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId);

  if (countError) { console.error("loadUserHabits count:", countError); return; }

  if (count === 0) {
    const seedRows = DEFAULT_HABITS.map(h => ({ ...h, user_id: userId }));
    const { error: seedError } = await supabase
      .from("user_habits")
      .upsert(seedRows, { onConflict: "user_id,habit_id", ignoreDuplicates: true });
    if (seedError) console.error("loadUserHabits seed:", seedError); // still try to fetch below
  }

  // Fetch active habits
  const { data, error } = await supabase
    .from("user_habits")
    .select("*")
    .eq("user_id", userId)
    .is("deleted_at", null)
    .order("sort_order", { ascending: true });

  if (error) { console.error("loadUserHabits fetch:", error); return; }
  // Ignore the result if the user signed out / switched while this was in flight.
  if (activeUserIdRef.current !== userId) return;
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
  function setDay(setter, day, value) {
    setter(prev => {
      const nd = { ...prev };
      if (value === undefined) delete nd[day]; else nd[day] = value;
      return nd;
    });
  }

  async function toggleMood(day, moodId) {
    const prevArr = moodData[day];
    const arr = prevArr ? [...prevArr] : [];
    const idx = arr.indexOf(moodId);
    if (idx >= 0) arr.splice(idx, 1);
    else if (arr.length < 3) arr.push(moodId);
    else return;
    setDay(setMoodData, day, arr.length ? arr : undefined);
    await persist(day, { moods: arr }, { rollback: () => setDay(setMoodData, day, prevArr) });
  }

  async function removeLastMood(day) {
    const prevArr = moodData[day];
    if (!prevArr?.length) return;
    const arr = prevArr.slice(0, -1);
    setDay(setMoodData, day, arr.length ? arr : undefined);
    await persist(day, { moods: arr }, { rollback: () => setDay(setMoodData, day, prevArr) });
  }

  async function toggleHabit(day, habitId) {
    const prevArr = habitData[day];
    const s = new Set(prevArr || []);
    s.has(habitId) ? s.delete(habitId) : s.add(habitId);
    const arr = [...s];
    setDay(setHabitData, day, arr);
    await persist(day, { habits: arr }, { rollback: () => setDay(setHabitData, day, prevArr) });
  }

  async function updateSleep(day, hours) {
    const prev = sleepData[day];
    // Only accept a real number in a sane range; anything else clears the cell.
    const valid = typeof hours === "number" && Number.isFinite(hours) && hours >= 0 && hours <= 24;
    const next = valid ? hours : undefined;
    setDay(setSleepData, day, next);
    await persist(day, { sleep_hours: next ?? null }, { rollback: () => setDay(setSleepData, day, prev) });
  }

  // Journal and weather keep the user's text on screen if a save fails (rolling
  // back would discard what they just wrote); the next autosave retries.
  async function updateJournal(day, text) {
    const empty = !text || text.trim() === "";
    setDay(setJournalData, day, empty ? undefined : text);
    await persist(day, { journal_text: empty ? null : text }, {
      message: "Couldn't save your journal entry. Keep this page open and we'll retry on your next edit.",
    });
  }

  async function saveWeather(day, report) {
    setDay(setWeatherData, day, report);
    return persist(day, { weather_report: report }, {
      message: "Your report was generated but couldn't be saved. Take a screenshot before leaving this page.",
    });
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
        <button onClick={() => setAccountOpen(true)} style={{ marginLeft: "auto", padding: "6px 12px", borderRadius: "20px", border: "none", background: "transparent", color: "var(--vt-text-tertiary)", fontFamily: "'DM Sans', sans-serif", fontSize: "12px", cursor: "pointer", flexShrink: 0 }}>
          Account
        </button>
        <button onClick={() => supabase.auth.signOut()} style={{ padding: "6px 12px", borderRadius: "20px", border: "none", background: "transparent", color: "var(--vt-text-tertiary)", fontFamily: "'DM Sans', sans-serif", fontSize: "12px", cursor: "pointer", flexShrink: 0 }}>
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
            onSave={(fields) => saveWeather(openWeatherDay, fields.weather_report)}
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
        setWeatherDay(openEntry);
        setOpenEntry(null);
        setTab("weather");
      }}
    />
  )}

      {accountOpen && <AccountPanel user={currentUser} onClose={() => setAccountOpen(false)} />}

      {/* Save-failure toast */}
      {saveError && (
        <div role="alert" onClick={() => setSaveError(null)} style={{
          position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: "84px",
          maxWidth: "min(92vw, 420px)", padding: "10px 16px", borderRadius: "12px",
          background: "#7a2a2a", color: "#fff", fontSize: "13px", lineHeight: 1.4,
          boxShadow: "0 4px 18px rgba(0,0,0,0.25)", zIndex: 300, cursor: "pointer",
          fontFamily: "'DM Sans', sans-serif",
        }}>{saveError}</div>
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
