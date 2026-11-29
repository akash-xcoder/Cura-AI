import { createClient } from '@supabase/supabase-js';

// Browser client for the Cura database. Uses the publishable key only; the secret / service_role
// key must never reach the browser. When the env vars are missing, the app runs on in-memory demo data.
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// The sign-in session is kept in sessionStorage, not localStorage: it survives a page refresh but
// ends when the tab is closed. Apart from that and the 'cura.next' return-page note (also sessionStorage),
// nothing is stored in the browser; clinic data lives in Supabase.
const sessionStore = typeof window !== 'undefined' ? window.sessionStorage : undefined;
export const supabase =
  url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, storage: sessionStore } }) : null;
export const hasSupabase = !!supabase;
