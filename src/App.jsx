import { useState, useEffect } from "react";
import { supabase } from "./supabase.js";
import { MONTH_DATA, daysInMonth } from "./constants.js";
import { useAuth } from "./hooks/useAuth.js";
import { useToast } from "./hooks/useToast.js";
import { useUserMoods } from "./hooks/useUserMoods.js";
import { useUserHabits } from "./hooks/useUserHabits.js";
import { useEntries } from "./hooks/useEntries.js";
import LoginScreen from "./components/LoginScreen.jsx";
import ResetPasswordScreen from "./components/ResetPasswordScreen.jsx";
import AppNav from "./components/layout/AppNav.jsx";
import PageHeader from "./components/layout/PageHeader.jsx";
import TabBar from "./components/layout/TabBar.jsx";
import { SHAPES } from "./components/shapes/index.jsx";
import Toast from "./components/layout/Toast.jsx";
import MoodTab     from "./components/MoodTab.jsx";
import MoodDrawer  from "./components/MoodDrawer.jsx";
import HabitsTab   from "./components/HabitsTab.jsx";
import StatsTab    from "./components/StatsTab.jsx";
import JournalTab, { JournalEntry } from "./components/JournalTab.jsx";
import WeatherTab from "./components/WeatherTab";
import AccountPanel from "./components/AccountPanel.jsx";

// App = auth gate + navigation state + layout. Data lives in the hooks:
//   useAuth        who is signed in
//   useUserMoods   mood definitions + per-month shapes
//   useUserHabits  habit definitions
//   useEntries     the month's moods/habits/sleep/journal/weather + saves
export default function App() {
  const today = new Date();

  const { currentUser, userId, passwordRecovery, endPasswordRecovery } = useAuth();
  const toast = useToast();

  // ── Navigation ─────────────────────────────────────────────────────────────
  const [year,     setYear]     = useState(today.getFullYear());
  const [monthIdx, setMonthIdx] = useState(today.getMonth());
  const [tab,      setTab]      = useState("mood");
  const month = { ...MONTH_DATA[monthIdx], days: daysInMonth(year, monthIdx) };
  const isCurrentMonth = year === today.getFullYear() && monthIdx === today.getMonth();

  // ── Overlays ───────────────────────────────────────────────────────────────
  const [openEntry,      setOpenEntry]      = useState(null);   // journal day being edited
  const [moodDrawerOpen, setMoodDrawerOpen] = useState(false);
  const [accountOpen,    setAccountOpen]    = useState(false);
  // Day the weather tab shows: today unless the user jumped here from a journal entry.
  const [weatherDay, setWeatherDay] = useState(null);
  const openWeatherDay = weatherDay ?? today.getDate();

  // ── Data ───────────────────────────────────────────────────────────────────
  const { userMoods, moodsLoading, moodsError, monthShapes, saveMoods, saveMonthShape } = useUserMoods(userId, toast.show);
  const { userHabits, reloadHabits } = useUserHabits(userId);
  const entries = useEntries(userId, year, monthIdx, toast.show);

  // Signed out: close anything that belonged to the previous user.
  useEffect(() => {
    if (userId === null) { setOpenEntry(null); setMoodDrawerOpen(false); setAccountOpen(false); }
  }, [userId]);

  useEffect(() => {
    if (!isCurrentMonth && tab === "weather") setTab("mood");
  }, [isCurrentMonth, tab]);

  // Leaving the weather tab forgets the journal-entry day so the next visit shows today.
  useEffect(() => {
    if (tab !== "weather") setWeatherDay(null);
  }, [tab]);

  // ── Render guards ──────────────────────────────────────────────────────────
  if (currentUser === undefined) {
    const Shape = SHAPES[month.shape];
    return (
      <div role="status" aria-label="Loading" style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--vt-bg-primary)" }}>
        <style>{`
          @keyframes vtBreathe { 0%, 100% { opacity: 0.35; } 50% { opacity: 0.9; } }
          @media (prefers-reduced-motion: reduce) { .vt-breathe { animation: none !important; opacity: 0.7 !important; } }
        `}</style>
        <div className="vt-breathe" style={{ animation: "vtBreathe 1.8s ease-in-out infinite" }}>
          <Shape filled={false} fillColor={month.accent} accent={month.accent} size={44} />
        </div>
      </div>
    );
  }

  // A password-recovery link lands here with an active session but must not
  // fall through to the app until the user sets a new password.
  if (passwordRecovery) return <ResetPasswordScreen onDone={endPasswordRecovery} />;

  if (currentUser === null) return <LoginScreen />;

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div style={{
      minHeight: "100vh",
      // Accent glow: the old month.bg tint turned muddy grey in dark mode.
      background: `radial-gradient(ellipse at 15% 0%, color-mix(in srgb, ${month.accent} var(--vt-glow-a), transparent), transparent 50%), radial-gradient(ellipse at 90% 100%, color-mix(in srgb, ${month.accent} var(--vt-glow-b), transparent), transparent 55%), var(--vt-bg-primary)`,
      fontFamily: "'DM Sans', sans-serif",
      color: "var(--vt-text-primary)",
      transition: "background 0.6s ease",
      paddingBottom: "calc(88px + env(safe-area-inset-bottom, 0px))",   // room for the fixed tab bar
    }}>
      <AppNav
        year={year} monthIdx={monthIdx} accent={month.accent} email={currentUser.email}
        onYearChange={setYear} onMonthChange={setMonthIdx}
        onAccount={() => setAccountOpen(true)}
        onSignOut={() => supabase.auth.signOut()}
      />

      <PageHeader month={month} year={year} logged={Object.keys(entries.moodData).length} />

      <div style={{ padding: "0 14px", maxWidth: "720px", margin: "0 auto" }}>
        {tab === "mood" && (
          <MoodTab
            month={month} monthIdx={monthIdx} year={year}
            moodData={entries.moodData}
            userMoods={userMoods}
            moodsLoading={moodsLoading}
            moodsError={moodsError}
            toggleMood={entries.toggleMood}
            removeLastMood={entries.removeLastMood}
            onEditMoods={() => setMoodDrawerOpen(true)}
            monthShape={monthShapes[monthIdx + 1] || "stacked"}
            onShapeChange={(key) => saveMonthShape(monthIdx, key)}
          />
        )}
        {tab === "habits" && (
          <HabitsTab
            month={month} monthIdx={monthIdx} year={year}
            habitData={entries.habitData} sleepData={entries.sleepData}
            toggleHabit={entries.toggleHabit} updateSleep={entries.updateSleep}
            userHabits={userHabits}
            onHabitsChange={reloadHabits}
            currentUser={currentUser}
          />
        )}
        {tab === "journal" && (
          <JournalTab
            month={month} monthIdx={monthIdx} year={year}
            journalData={entries.journalData} moodData={entries.moodData}
            wordData={entries.wordData} sentenceData={entries.sentenceData} joyData={entries.joyData}
            userMoods={userMoods}
            onOpenEntry={setOpenEntry}
          />
        )}
        {tab === "stats" && (
          <StatsTab
            month={month}
            moodData={entries.moodData} habitData={entries.habitData} sleepData={entries.sleepData}
            userMoods={userMoods}
            habits={userHabits}
          />
        )}
      </div>

      {/* Weather is full-bleed, so it renders outside the padded, width-capped column. */}
      {tab === "weather" && isCurrentMonth && (
        <WeatherTab
          year={year}
          month={monthIdx + 1}
          day={openWeatherDay}
          dayData={{ weather_report: entries.weatherData[openWeatherDay] || null }}
          onSave={(fields) => entries.saveWeather(openWeatherDay, fields.weather_report)}
          currentUser={currentUser}
        />
      )}

      <TabBar tab={tab} onTabChange={setTab} accent={month.accent} textColor={month.text} showWeather={isCurrentMonth} />

      {openEntry && (
        <JournalEntry
          day={openEntry} monthIdx={monthIdx} year={year} month={month}
          text={entries.journalData[openEntry] || ""}
          word={entries.wordData[openEntry] || ""}
          sentence={entries.sentenceData[openEntry] || ""}
          joys={entries.joyData[openEntry] || []}
          moodData={entries.moodData} habitData={entries.habitData}
          userMoods={userMoods}
          userHabits={userHabits}
          onSave={text => entries.updateJournal(openEntry, text)}
          onSavePart={(part, value) => entries.updateJournalPart(openEntry, part, value)}
          onBack={() => setOpenEntry(null)}
          dayData={{ weather_report: entries.weatherData[openEntry] || null }}
          onOpenWeather={() => {
            setWeatherDay(openEntry);
            setOpenEntry(null);
            setTab("weather");
          }}
        />
      )}

      {accountOpen && <AccountPanel user={currentUser} onClose={() => setAccountOpen(false)} />}

      <Toast message={toast.message} onDismiss={toast.dismiss} />

      <MoodDrawer
        isOpen={moodDrawerOpen}
        onClose={() => setMoodDrawerOpen(false)}
        userMoods={userMoods}
        onSave={saveMoods}
      />
    </div>
  );
}
