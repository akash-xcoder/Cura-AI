import { createClient } from '@supabase/supabase-js';

// Browser client for the Cura database. Uses the publishable key only; the secret / service_role
// key must never reach the browser. When the env vars are missing, the app runs on localStorage alone.
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabase = url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } }) : null;
export const hasSupabase = !!supabase;
