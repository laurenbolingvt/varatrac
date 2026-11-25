import { useState, useEffect, useCallback, useRef } from "react";
import { loadMonth, upsertDay } from "../supabase.js";
import { normalizeWord, normalizeSentence, normalizeJoys } from "../journalParts.js";

// The signed-in user's data for one month (moods, habits, sleep, journal,
// weather) and every mutation on it.
//
// Writes send ONLY the columns that changed. A row-wide upsert built from React
// state would overwrite columns we haven't loaded (failed load, stale tab,
// another device) with empty values — Postgres leaves omitted columns alone.
// On failure a mutation rolls back (where sensible) and reports via `onError`,
// so the UI never claims data is saved when it isn't.
//
// `userId`: undefined = auth still loading, null = signed out (data is cleared).
const JOURNAL_ERR = "Couldn't save your journal entry. Keep this page open and we'll retry on your next edit.";

const PARTS = {
  word:     { column: "journal_word",     clean: normalizeWord,     isEmpty: v => v === "",       emptyDb: null, setter: s => s.setWordData },
  sentence: { column: "journal_sentence", clean: normalizeSentence, isEmpty: v => v === "",       emptyDb: null, setter: s => s.setSentenceData },
  joys:     { column: "journal_joys",     clean: normalizeJoys,     isEmpty: v => v.length === 0, emptyDb: [],   setter: s => s.setJoyData },
};

export function useEntries(userId, year, monthIdx, onError) {
  const [moodData,    setMoodData]    = useState({});
  const [habitData,   setHabitData]   = useState({});
  const [sleepData,   setSleepData]   = useState({});
  const [journalData, setJournalData] = useState({});
  const [wordData,     setWordData]     = useState({});
  const [sentenceData, setSentenceData] = useState({});
  const [joyData,      setJoyData]      = useState({});
  const [weatherData, setWeatherData] = useState({});

  // Different user (or signed out) → drop the previous user's data immediately.
  useEffect(() => {
    setMoodData({}); setHabitData({}); setSleepData({}); setJournalData({}); setWeatherData({});
    setWordData({}); setSentenceData({}); setJoyData({});
  }, [userId]);

  // Keyed on the user's id (not the user object, which changes identity on every
  // token refresh) and cancellable, so a slow response for a month the user has
  // already left can't overwrite the one they're looking at.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    loadMonth(year, monthIdx + 1).then(({ error, moodData: m, habitData: h, sleepData: s, journalData: j, wordData: wd, sentenceData: sd, joyData: jd, weatherData: w }) => {
      if (cancelled) return;
      if (error) onError?.("Couldn't load this month. Reload to try again — anything you add won't overwrite existing entries.");
      setMoodData(m || {});
      setHabitData(h || {});
      setSleepData(s || {});
      setJournalData(j || {});
      setWordData(wd || {});
      setSentenceData(sd || {});
      setJoyData(jd || {});
      setWeatherData(w || {});
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, monthIdx, year]);

  // Rollbacks only run if the user is still on the month the write started in;
  // otherwise they'd patch the wrong month's state (loadMonth refetches anyway).
  const monthKeyRef = useRef("");
  monthKeyRef.current = `${year}-${monthIdx}`;

  const persist = useCallback(async (day, fields, { rollback, message } = {}) => {
    const startKey = monthKeyRef.current;
    const { error } = await upsertDay(userId, year, monthIdx + 1, day, fields);
    if (error) {
      if (monthKeyRef.current === startKey) rollback?.();
      onError?.(message || "Couldn't save that change. Check your connection and try again.");
    }
    return { error };
  }, [userId, year, monthIdx, onError]);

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
    return persist(day, { journal_text: empty ? null : text }, { message: JOURNAL_ERR });
  }

  // Guide 12: the structured parts. part = "word" | "sentence" | "joys". Each
  // sends ONLY its own column (so two devices can edit different parts of the
  // same day without clobbering each other). Empty word/sentence is stored as
  // NULL; an empty joy list as [] (the column is NOT NULL). Like free write, a
  // failed save keeps the text on screen — the next autosave retries.
  async function updateJournalPart(day, part, raw) {
    const p = PARTS[part];
    if (!p) throw new Error(`Unknown journal part: ${part}`);
    const value = p.clean(raw);
    const empty = p.isEmpty(value);
    setDay(p.setter({ setWordData, setSentenceData, setJoyData }), day, empty ? undefined : value);
    return persist(day, { [p.column]: empty ? p.emptyDb : value }, { message: JOURNAL_ERR });
  }

  // report === null means "Redo": clear the saved report.
  async function saveWeather(day, report) {
    setDay(setWeatherData, day, report);
    return persist(day, { weather_report: report }, {
      message: report === null
        ? "Couldn't clear that report. Please try again."
        : "Your report was generated but couldn't be saved. Take a screenshot before leaving this page.",
    });
  }

  return {
    moodData, habitData, sleepData, journalData, wordData, sentenceData, joyData, weatherData,
    toggleMood, removeLastMood, toggleHabit, updateSleep, updateJournal, updateJournalPart, saveWeather,
  };
}
