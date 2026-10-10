import { useState, useEffect } from "react";
import { supabase } from "../supabase.js";
import { DEFAULT_MOODS } from "../constants.js";

// The user's mood definitions plus their per-month shape preference.
// Seeds defaults exactly once (idempotent via user_settings.moods_seeded) and
// falls back to DEFAULT_MOODS if Supabase is unreachable so the app stays usable.
// `userId`: undefined = auth still loading (do nothing), null = signed out (reset).
export function useUserMoods(userId, onError) {
  const [userMoods,    setUserMoods]    = useState([]);
  const [moodsLoading, setMoodsLoading] = useState(true);
  const [moodsError,   setMoodsError]   = useState(null);
  const [monthShapes,  setMonthShapes]  = useState({});

  useEffect(() => {
    if (userId === undefined) return;
    if (userId === null) {
      setUserMoods([]); setMonthShapes({}); setMoodsError(null); setMoodsLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      setMoodsLoading(true);
      setMoodsError(null);
      try {
        const { data: settings, error: settingsError } = await supabase
          .from("user_settings")
          .select("moods_seeded, month_shapes")
          .eq("user_id", userId)
          .maybeSingle();
        if (settingsError) throw settingsError;
        if (cancelled) return;
        setMonthShapes(settings?.month_shapes || {});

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

        const { data: moods, error: loadError } = await supabase
          .from("user_moods")
          .select("mood_id, name, color, sort_order")
          .eq("user_id", userId)
          .is("deleted_at", null)
          .order("sort_order", { ascending: true });
        if (loadError) throw loadError;

        if (!cancelled) setUserMoods(moods ?? []);
      } catch (err) {
        console.error("loadUserMoods:", err);
        if (cancelled) return;
        setMoodsError("Couldn't load your moods. Reload to try again.");
        setUserMoods(DEFAULT_MOODS);
      } finally {
        if (!cancelled) setMoodsLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [userId]);

  // Validates, soft-deletes removed moods, upserts the full ordered list.
  // Called by MoodDrawer. Returns { error } (string) or { error: null }.
  async function saveMoods(editedMoods) {
    if (!userId) return { error: "Not logged in" };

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

    const editedIds  = new Set(editedMoods.map(m => m.mood_id));
    const currentIds = new Set(userMoods.map(m => m.mood_id));
    const deletedIds = [...currentIds].filter(id => !editedIds.has(id));

    if (deletedIds.length > 0) {
      const { error: deleteError } = await supabase
        .from("user_moods")
        .update({ deleted_at: new Date().toISOString() })
        .eq("user_id", userId)
        .in("mood_id", deletedIds);
      if (deleteError) {
        console.error("saveMoods soft-delete:", deleteError);
        return { error: "Couldn't remove that mood. Please try again." };
      }
    }

    // Fresh sort_order (0, 1, 2…) — no gaps, no ties
    const upsertRows = editedMoods.map((m, i) => ({
      user_id:    userId,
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

  // Optimistic; rolls back and reports if the save fails.
  async function saveMonthShape(mIdx, shapeKey) {
    if (!userId) return;
    const prev = monthShapes;
    setMonthShapes({ ...prev, [mIdx + 1]: shapeKey });
    const { error } = await supabase.from("user_settings").upsert(
      { user_id: userId, month_shapes: { ...prev, [mIdx + 1]: shapeKey } },
      { onConflict: "user_id" }
    );
    if (error) {
      console.error("saveMonthShape:", error);
      setMonthShapes(prev);
      onError?.("Couldn't save that shape. Please try again.");
    }
  }

  return { userMoods, moodsLoading, moodsError, monthShapes, saveMoods, saveMonthShape };
}
