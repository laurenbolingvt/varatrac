import { useState, useEffect } from "react";
import { supabase } from "../supabase.js";

// Single source of truth for who is signed in.
//
// currentUser: undefined = still loading, null = signed out, object = signed in.
// userId mirrors that tri-state (undefined | null | id) so data hooks can tell
// "not known yet" from "signed out".
//
// getSession() and onAuthStateChange both report the same session on startup,
// and the latter fires again on every token refresh. The user object keeps its
// identity while the id is unchanged, so consumers keyed on userId don't refetch
// (and can't clobber in-flight edits) on a refresh.
export function useAuth() {
  const [currentUser, setCurrentUser] = useState(undefined);
  const [passwordRecovery, setPasswordRecovery] = useState(false);

  useEffect(() => {
    const apply = (user) => setCurrentUser(prev => (prev && user && prev.id === user.id ? prev : user));

    supabase.auth.getSession().then(({ data: { session } }) => apply(session?.user ?? null));

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setPasswordRecovery(true);
      apply(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  const userId = currentUser === undefined ? undefined : (currentUser?.id ?? null);
  return { currentUser, userId, passwordRecovery, endPasswordRecovery: () => setPasswordRecovery(false) };
}
