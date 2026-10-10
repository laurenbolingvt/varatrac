import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "../supabase.js";
import { DEFAULT_HABITS } from "../constants.js";

// The user's habit definitions. Seeds the defaults on first login.
// `userId`: undefined = auth still loading, null = signed out (reset).
export function useUserHabits(userId) {
  const [userHabits, setUserHabits] = useState([]);
  const activeId = useRef(userId);
  activeId.current = userId;

  const load = useCallback(async (id) => {
    // Seed if first time. Upsert + ignoreDuplicates (not a bare insert) so two
    // concurrent first-login loads can't collide on UNIQUE (user_id, habit_id)
    // and leave the user with no habits.
    const { count, error: countError } = await supabase
      .from("user_habits")
      .select("*", { count: "exact", head: true })
      .eq("user_id", id);
    if (countError) { console.error("loadUserHabits count:", countError); return; }

    if (count === 0) {
      const seedRows = DEFAULT_HABITS.map(h => ({ ...h, user_id: id }));
      const { error: seedError } = await supabase
        .from("user_habits")
        .upsert(seedRows, { onConflict: "user_id,habit_id", ignoreDuplicates: true });
      if (seedError) console.error("loadUserHabits seed:", seedError); // still try to fetch below
    }

    const { data, error } = await supabase
      .from("user_habits")
      .select("*")
      .eq("user_id", id)
      .is("deleted_at", null)
      .order("sort_order", { ascending: true });
    if (error) { console.error("loadUserHabits fetch:", error); return; }

    // Ignore the result if the user signed out / switched while this was in flight.
    if (activeId.current !== id) return;
    setUserHabits(data ?? []);
  }, []);

  useEffect(() => {
    if (userId === undefined) return;
    if (userId === null) { setUserHabits([]); return; }
    load(userId);
  }, [userId, load]);

  // Called by HabitsTab after the habit drawer saves.
  const reloadHabits = useCallback(() => { if (activeId.current) load(activeId.current); }, [load]);

  return { userHabits, reloadHabits };
}
