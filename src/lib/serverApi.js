// Browser client for the server functions in /api (the server holds the API keys).
import { supabase } from './supabase';

// Calls /api/<fn>?action=... with the signed-in user's session. A rejected session is refreshed
// once and retried; if it's really gone, this tab is signed out and the caller gets a clear error.
export async function callApi(fn, action, { method = 'GET', body, id } = {}) {
  const qs = new URLSearchParams({ action, ...(id ? { id } : {}) });
  const send = async (token) =>
    fetch(`/api/${fn}?${qs}`, {
      method,
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  // the server only accepts calls from signed-in clinic staff
  let token = supabase ? (await supabase.auth.getSession()).data.session?.access_token : null;
  let res = await send(token);
  if (res.status === 401 && supabase) {
    // The session was rejected (expired, or ended elsewhere): refresh once and retry
    const { data: refreshed } = await supabase.auth.refreshSession();
    token = refreshed?.session?.access_token;
    if (token) res = await send(token);
    if (!token || res.status === 401) {
      // Really gone: sign this tab out so the login page shows instead of failing quietly
      await supabase.auth.signOut({ scope: 'local' });
      throw new Error('Your session ended. Please sign in again.');
    }
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
