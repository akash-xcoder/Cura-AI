// Browser client for /api/bolna (the server holds the API key).
import { DROP_OFF_REASONS, todayISO } from './utils';
import { supabase } from './supabase';

async function api(action, { method = 'GET', body, id } = {}) {
  const qs = new URLSearchParams({ action, ...(id ? { id } : {}) });
  const send = async (token) =>
    fetch(`/api/bolna?${qs}`, {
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

export const bolnaHealth = () => api('health');
export const startBolnaCall = (phone, patient) => api('call', { method: 'POST', body: { phone, patient } });
export const getBolnaCall = (id) => api('status', { id });
// Queues a call on Bolna for a future time (a Date or ISO string); Bolna dials it then
export const scheduleBolnaCall = (phone, patient, at) => api('call', { method: 'POST', body: { phone, patient, scheduledAt: new Date(at).toISOString() } });
export const stopBolnaCall = (id) => api('stop', { method: 'POST', id });

// Statuses after which nothing more will change
export const FINAL = ['completed', 'no-answer', 'busy', 'failed', 'canceled', 'stopped', 'error', 'balance-low'];

// "assistant: Hi\nuser: Hello" -> [{ s: 'ai', t: 'Hi' }, { s: 'patient', t: 'Hello' }]
export function parseTranscript(text) {
  return String(text || '')
    .split('\n')
    .map((line) => line.match(/^\s*(assistant|agent|bot|user|human|customer)\s*:\s*(.*)$/i))
    .filter((m) => m && m[2].trim())
    .map((m) => ({ s: /^(assistant|agent|bot)$/i.test(m[1]) ? 'ai' : 'patient', t: m[2].trim() }));
}

// Maps a finished Bolna execution onto the app's call result shape.
export function toExtracted(exec) {
  const x = exec.extracted || {};
  const pick = (...keys) => keys.map((k) => x[k]).find((v) => v !== undefined && v !== null && v !== '');
  const reasonRaw = String(pick('reason', 'drop_off_reason', 'dropoff_reason') || '');
  const reason = exec.status !== 'completed' ? `Call ${exec.status}` : DROP_OFF_REASONS.find((r) => r.toLowerCase() === reasonRaw.toLowerCase()) || reasonRaw || 'Not captured';
  const flag = pick('red_flag', 'redFlag', 'symptoms_worsened');
  const redFlag = flag === true || /^(true|yes)$/i.test(String(flag ?? '')) || reason === 'Symptoms Worsened';
  const date = pick('preferred_date', 'preferredDate', 'reschedule_date');
  const preferredDate = date && /^\d{4}-\d{2}-\d{2}/.test(String(date)) && String(date).slice(0, 10) >= todayISO() ? String(date).slice(0, 10) : null;

  let outcome;
  if (exec.status !== 'completed') outcome = 'Remind to call'; // unanswered or failed: try again later
  else if (redFlag) outcome = 'Red flag escalated';
  else if (preferredDate) outcome = 'Agreed to visit';
  else outcome = 'Drop-off reason logged';

  return { outcome, reason, redFlag, preferredDate, summary: exec.summary || '', source: 'bolna', executionId: exec.id, recordingUrl: exec.recordingUrl, duration: exec.duration || null };
}
