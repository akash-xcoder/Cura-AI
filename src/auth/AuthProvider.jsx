import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase, hasSupabase } from '../lib/supabase';

// Supabase Auth session for the whole app. Without Supabase env vars the app runs as before
// (local demo data), so we treat the visitor as signed in with no user.
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(hasSupabase);
  const [recovery, setRecovery] = useState(false); // arrived from a password reset link

  useEffect(() => {
    if (!hasSupabase) return undefined;
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setSession(data.session);
      setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      if (event === 'SIGNED_OUT') setRecovery(false);
      setSession(next);
      setLoading(false);
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw error;
    return data;
  }, []);

  // role is only a preference for which dashboard to open first, never used for authorization
  const signUp = useCallback(async ({ email, password, fullName, role }) => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: fullName.trim(), role }, emailRedirectTo: window.location.origin },
    });
    if (error) throw error;
    return data;
  }, []);

  const signOut = useCallback(async () => {
    if (!hasSupabase) return;
    // Drop the current page from the URL so the next login uses that user's role landing
    window.history.replaceState(null, '', '/login'); // next person to sign in gets their own landing page
    // Sign out this tab only. The default ('global') ends the account's sessions everywhere, so one
    // person signing out of a shared demo login logged every other tab and computer out mid-task.
    await supabase.auth.signOut({ scope: 'local' });
  }, []);

  const resetPassword = useCallback(async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
    if (error) throw error;
  }, []);

  const updatePassword = useCallback(async (password) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    setRecovery(false);
  }, []);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      signedIn: !hasSupabase || !!session,
      enabled: hasSupabase,
      recovery,
      signIn,
      signUp,
      signOut,
      resetPassword,
      updatePassword,
    }),
    [session, loading, recovery, signIn, signUp, signOut, resetPassword, updatePassword],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

// Display name for the signed-in user: full name from sign up, else the email
export function displayNameOf(user) {
  return user?.user_metadata?.full_name?.trim() || user?.email || '';
}

