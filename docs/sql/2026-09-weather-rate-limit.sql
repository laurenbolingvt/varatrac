-- ─────────────────────────────────────────────────────────────────────────────
-- Weather AI generation rate limit — server-side enforcement
-- Run this in: Supabase Dashboard → SQL Editor → New Query → Run
--
-- Why: api/weather.js previously trusted the client's own count of how many
-- reports it had generated today (WeatherTab.jsx generationCount state).
-- Anyone who called the endpoint directly (curl, devtools) could bypass the
-- "2 per day" cap entirely and run up the Anthropic bill with no limit.
-- This table + function make the cap authoritative in Postgres instead.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS weather_generation_counts (
  user_id  uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  gen_date date NOT NULL DEFAULT CURRENT_DATE,
  count    int  NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, gen_date)
);

ALTER TABLE weather_generation_counts ENABLE ROW LEVEL SECURITY;

-- Users may read their own counter (handy for debugging from the client),
-- but there is deliberately no INSERT/UPDATE/DELETE policy — all writes go
-- through increment_weather_generation() below.
CREATE POLICY "Users can read own generation counts"
  ON weather_generation_counts FOR SELECT
  USING (auth.uid() = user_id);

-- Atomic check-and-increment: bumps today's count for the calling user
-- (auth.uid(), taken from the caller's JWT) only if it's still under p_max.
-- Returns the new count on success; raises GENERATION_LIMIT_REACHED if the
-- cap is already hit. SECURITY DEFINER lets it write despite the table
-- having no direct-write RLS policy for regular users — it's the one
-- sanctioned way in.
CREATE OR REPLACE FUNCTION increment_weather_generation(p_max int DEFAULT 2)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_new_count int;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED' USING ERRCODE = 'P0001';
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

REVOKE ALL ON FUNCTION increment_weather_generation(int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION increment_weather_generation(int) TO authenticated;
