-- ─────────────────────────────────────────────────────────────────────────────
-- Mood Tracker — Supabase Schema
-- Run this in: Supabase Dashboard → SQL Editor → New Query → Run
-- ─────────────────────────────────────────────────────────────────────────────

-- One row per user per calendar day.
-- All four data types (moods, habits, sleep, journal) live together in one row
-- so a single upsert keeps everything in sync.

CREATE TABLE IF NOT EXISTS entries (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  year         int         NOT NULL,
  month        int         NOT NULL,   -- 1-12
  day          int         NOT NULL,   -- 1-31
  moods        jsonb       NOT NULL DEFAULT '[]'::jsonb,   -- array of mood ids e.g. [1, 4]
  habits       jsonb       NOT NULL DEFAULT '[]'::jsonb,   -- array of habit ids e.g. ["meds","dogs"]
  sleep_hours  float,                                      -- e.g. 7.5
  journal_text text,
  updated_at   timestamptz NOT NULL DEFAULT now(),

  -- Enforce one row per user per day
  UNIQUE (user_id, year, month, day)
);

-- ── Row Level Security ────────────────────────────────────────────────────────
-- This ensures users can ONLY ever read and write their own rows.

ALTER TABLE entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read their own entries"
  ON entries FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own entries"
  ON entries FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own entries"
  ON entries FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own entries"
  ON entries FOR DELETE
  USING (auth.uid() = user_id);

-- ── Index for fast monthly queries ───────────────────────────────────────────
CREATE INDEX IF NOT EXISTS entries_user_year_month
  ON entries (user_id, year, month);
