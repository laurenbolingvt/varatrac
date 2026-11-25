-- ─────────────────────────────────────────────────────────────────────────────
-- Varatrac — consolidated Supabase schema (single source of truth)
-- Run in: Supabase Dashboard → SQL Editor → New Query → Run
--
-- Idempotent: safe on a fresh project AND on the existing one (every statement
-- is IF NOT EXISTS / DROP-then-CREATE / guarded). Supersedes the per-guide
-- snippets in docs/ and docs/sql/ — if they disagree with this file, this wins.
--
-- Checked against the live Varatrac project on 2026-10-09: tables/columns/RLS
-- match; the live DB is missing refund_weather_generation() and the CHECK
-- constraints below, which this file adds.
-- ─────────────────────────────────────────────────────────────────────────────

-- ── entries: one row per user per day ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS entries (
  id             uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  year           int         NOT NULL,
  month          int         NOT NULL,   -- 1-12
  day            int         NOT NULL,   -- 1-31
  moods          jsonb       NOT NULL DEFAULT '[]'::jsonb,   -- mood_id array, max 3
  habits         jsonb       NOT NULL DEFAULT '[]'::jsonb,   -- habit_id array
  sleep_hours    float,
  journal_text   text,
  weather_report jsonb,
  updated_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, year, month, day)
);
ALTER TABLE entries ADD COLUMN IF NOT EXISTS weather_report jsonb;

-- Structured journal (Guide 12, 2026-11-24). journal_text stays the free write.
-- word/sentence are NULL when empty; joys is [] (never NULL) when empty.
ALTER TABLE entries ADD COLUMN IF NOT EXISTS journal_word     text;
ALTER TABLE entries ADD COLUMN IF NOT EXISTS journal_sentence text;
ALTER TABLE entries ADD COLUMN IF NOT EXISTS journal_joys     jsonb NOT NULL DEFAULT '[]'::jsonb;

-- Data-integrity limits. (moods cap is 10, not the UI's 3: legacy rows such as
-- 2026-03-17 hold 5 and must stay editable.) NOT VALID = enforced for new/updated rows without
-- failing on any legacy row; run the VALIDATE statements at the bottom once
-- you've confirmed existing data is clean.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'entries_month_range') THEN
    ALTER TABLE entries ADD CONSTRAINT entries_month_range CHECK (month BETWEEN 1 AND 12) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'entries_day_range') THEN
    ALTER TABLE entries ADD CONSTRAINT entries_day_range CHECK (day BETWEEN 1 AND 31) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'entries_year_range') THEN
    ALTER TABLE entries ADD CONSTRAINT entries_year_range CHECK (year BETWEEN 1900 AND 2200) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'entries_sleep_range') THEN
    ALTER TABLE entries ADD CONSTRAINT entries_sleep_range CHECK (sleep_hours IS NULL OR (sleep_hours >= 0 AND sleep_hours <= 24)) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'entries_moods_shape') THEN
    ALTER TABLE entries ADD CONSTRAINT entries_moods_shape CHECK (jsonb_typeof(moods) = 'array' AND jsonb_array_length(moods) <= 10) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'entries_habits_shape') THEN
    ALTER TABLE entries ADD CONSTRAINT entries_habits_shape CHECK (jsonb_typeof(habits) = 'array' AND jsonb_array_length(habits) <= 50) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'entries_journal_len') THEN
    ALTER TABLE entries ADD CONSTRAINT entries_journal_len CHECK (journal_text IS NULL OR char_length(journal_text) <= 50000) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'entries_weather_size') THEN
    ALTER TABLE entries ADD CONSTRAINT entries_weather_size CHECK (weather_report IS NULL OR pg_column_size(weather_report) <= 20000) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'entries_journal_word_shape') THEN
    ALTER TABLE entries ADD CONSTRAINT entries_journal_word_shape
      CHECK (journal_word IS NULL OR (char_length(journal_word) BETWEEN 1 AND 24 AND journal_word !~ '\s')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'entries_journal_sentence_shape') THEN
    ALTER TABLE entries ADD CONSTRAINT entries_journal_sentence_shape
      CHECK (journal_sentence IS NULL OR (char_length(journal_sentence) BETWEEN 1 AND 200 AND journal_sentence !~ '[\r\n]')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'entries_journal_joys_shape') THEN
    ALTER TABLE entries ADD CONSTRAINT entries_journal_joys_shape
      CHECK (jsonb_typeof(journal_joys) = 'array' AND jsonb_array_length(journal_joys) <= 5 AND pg_column_size(journal_joys) <= 2000) NOT VALID;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS entries_user_year_month ON entries (user_id, year, month);

-- ── user_moods: per-user mood definitions (soft-delete) ──────────────────────
-- mood_id is bigint: user-created moods use Date.now() ids.
-- There is no emoji column (older docs declared one; the live table never had it).
CREATE TABLE IF NOT EXISTS user_moods (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mood_id     bigint      NOT NULL,
  name        text        NOT NULL,
  color       text        NOT NULL,   -- raw hex (#RRGGBB), never a CSS var()
  sort_order  int         NOT NULL DEFAULT 0,
  deleted_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, mood_id)
);
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_moods_color_check') THEN
    ALTER TABLE user_moods ADD CONSTRAINT user_moods_color_check CHECK (color ~ '^#[0-9a-fA-F]{6}$') NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_moods_name_len') THEN
    ALTER TABLE user_moods ADD CONSTRAINT user_moods_name_len CHECK (char_length(name) BETWEEN 1 AND 40) NOT VALID;
  END IF;
END $$;

-- ── user_habits: per-user habit definitions (soft-delete) ────────────────────
-- habit_id is TEXT: seeds use slugs ("am_teeth"), user-created use "custom_<ts>".
-- (CLAUDE.md previously said bigint — that does not match the code.)
CREATE TABLE IF NOT EXISTS user_habits (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  habit_id    text        NOT NULL,
  name        text        NOT NULL,
  icon        text        NOT NULL DEFAULT '',
  sort_order  int         NOT NULL DEFAULT 0,
  deleted_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, habit_id)
);
-- The live table was created without this default (icon is optional in the app).
ALTER TABLE user_habits ALTER COLUMN icon SET DEFAULT '';
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_habits_name_len') THEN
    ALTER TABLE user_habits ADD CONSTRAINT user_habits_name_len CHECK (char_length(name) BETWEEN 1 AND 60) NOT VALID;
  END IF;
END $$;

-- ── user_settings: per-user flags ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_settings (
  user_id       uuid        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  moods_seeded  boolean     NOT NULL DEFAULT false,
  month_shapes  jsonb,                                      -- { "1": "stacked", … }; null = defaults
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS month_shapes jsonb;
ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS created_at   timestamptz NOT NULL DEFAULT now();
ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS updated_at   timestamptz NOT NULL DEFAULT now();

-- ── weather_generation_counts: server-side daily cap for AI weather ──────────
CREATE TABLE IF NOT EXISTS weather_generation_counts (
  user_id  uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  gen_date date NOT NULL DEFAULT CURRENT_DATE,
  count    int  NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, gen_date)
);

-- ── Row Level Security: auth.uid() = user_id on EVERY table, no exceptions ───
ALTER TABLE entries                   ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_moods                ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_habits               ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_settings             ENABLE ROW LEVEL SECURITY;
ALTER TABLE weather_generation_counts ENABLE ROW LEVEL SECURITY;

-- entries / user_moods / user_habits / user_settings: full access to own rows.
-- WITH CHECK is explicit so a user can never insert or re-assign a row to
-- someone else's user_id.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['entries','user_moods','user_habits','user_settings'] LOOP
    -- drop the older per-command / per-guide policy names, then recreate one policy
    EXECUTE format('DROP POLICY IF EXISTS "Users can read their own entries"   ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS "Users can insert their own entries" ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS "Users can update their own entries" ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS "Users can delete their own entries" ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS "Users manage own habits"            ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS "Users manage own moods"             ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS "Users manage own settings"          ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS "Users manage own rows"              ON %I', t);
    EXECUTE format('CREATE POLICY "Users manage own rows" ON %I FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)', t);
  END LOOP;
END $$;
-- Verified against the live project (2026-10-09): the pre-existing policy names
-- on these four tables are all dropped above before the new one is created.

-- Generation counts: read-only for users; all writes go through the RPCs below.
DROP POLICY IF EXISTS "Users can read own generation counts" ON weather_generation_counts;
CREATE POLICY "Users can read own generation counts"
  ON weather_generation_counts FOR SELECT USING (auth.uid() = user_id);

-- ── RPC: atomic check-and-increment (used by api/weather.js) ─────────────────
CREATE OR REPLACE FUNCTION increment_weather_generation(p_max int DEFAULT 2)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_new_count int;
  -- Backstop against mass signups: total AI generations per day across ALL users.
  -- Per-user caps alone can't stop many throwaway accounts. Raise as you grow.
  v_global_max constant int := 300;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED' USING ERRCODE = 'P0001';
  END IF;

  IF (SELECT COALESCE(SUM(count), 0) FROM weather_generation_counts WHERE gen_date = CURRENT_DATE) >= v_global_max THEN
    RAISE EXCEPTION 'GLOBAL_LIMIT_REACHED' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO weather_generation_counts (user_id, gen_date, count)
  VALUES (auth.uid(), CURRENT_DATE, 1)
  ON CONFLICT (user_id, gen_date)
  DO UPDATE SET count = weather_generation_counts.count + 1
  WHERE weather_generation_counts.count < p_max
  RETURNING count INTO v_new_count;

  IF v_new_count IS NULL THEN
    RAISE EXCEPTION 'GENERATION_LIMIT_REACHED' USING ERRCODE = 'P0001';
  END IF;

  RETURN v_new_count;
END;
$$;

-- ── RPC: give a slot back when generation fails (used by api/weather.js) ─────
CREATE OR REPLACE FUNCTION refund_weather_generation()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED' USING ERRCODE = 'P0001';
  END IF;

  UPDATE weather_generation_counts
     SET count = GREATEST(count - 1, 0)
   WHERE user_id = auth.uid() AND gen_date = CURRENT_DATE;
END;
$$;

-- Supabase also grants EXECUTE directly to anon on new public functions, so
-- revoke it explicitly: only signed-in users may call these.
-- ── RPC: let a signed-in user delete their own account (used by Account panel) ─
-- Deleting the auth.users row cascades (ON DELETE CASCADE) to entries,
-- user_moods, user_habits, user_settings and weather_generation_counts, and
-- Supabase removes the user's sessions/refresh tokens with it. Browsers can't
-- delete auth users directly, hence SECURITY DEFINER. Only ever touches
-- auth.uid() — there is no user-id argument to abuse. Empty search_path +
-- fully-qualified names so nothing can be shadowed.
CREATE OR REPLACE FUNCTION delete_my_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED' USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM auth.users WHERE id = auth.uid();
END;
$$;

REVOKE ALL ON FUNCTION increment_weather_generation(int) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION refund_weather_generation()       FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION delete_my_account()               FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION increment_weather_generation(int) TO authenticated;
GRANT EXECUTE ON FUNCTION refund_weather_generation()       TO authenticated;
GRANT EXECUTE ON FUNCTION delete_my_account()               TO authenticated;

-- All CHECK constraints were VALIDATEd against the live project on 2026-10-09
-- (every existing row passes). On a fresh project there is nothing to validate.

-- Guide 12 (2026-11-24): the three journal CHECK constraints above are new on
-- brand-new columns, so every existing row already passes — validate right away.
-- (Run after the constraints exist; harmless to re-run.)
ALTER TABLE entries VALIDATE CONSTRAINT entries_journal_word_shape;
ALTER TABLE entries VALIDATE CONSTRAINT entries_journal_sentence_shape;
ALTER TABLE entries VALIDATE CONSTRAINT entries_journal_joys_shape;
