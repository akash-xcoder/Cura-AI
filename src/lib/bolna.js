// Browser client for /api/bolna (the server holds the API key).
import { DROP_OFF_REASONS, todayISO } from './utils';
import { callApi } from './serverApi';

const api = (action, opts) => callApi('bolna', action, opts);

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

// Bolna "dispositions" come back as extracted_data[category][name] = { subjective, objective, ... };
// older calls used flat keys. Flatten both into { normalised_name: value }, with "null" as null.
function flattenExtracted(x) {
  const out = {};
  const norm = (k) => String(k).trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const isField = (v) => v && typeof v === 'object' && ('subjective' in v || 'objective' in v);
  const val = (v) => {
    if (isField(v)) v = v.objective ?? v.subjective;
    if (typeof v !== 'string') return v ?? null;
    const t = v.trim().replace(/^"(.*)"$/, '$1');
    return !t || /^(null|none|n\/a|not (given|mentioned))$/i.test(t) ? null : t;
  };
  for (const [k, v] of Object.entries(x || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v) && !isField(v)) {
      for (const [k2, v2] of Object.entries(v)) out[norm(k2)] = val(v2); // a category of fields
    } else out[norm(k)] = val(v);
  }
  return out;
}

// "16:30" / "4:30 pm" -> 16.5 (fractional hours), or null
function parseTime(t) {
  const m = String(t || '').trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] || 0);
  if (m[3]) h = (h % 12) + (/pm/i.test(m[3]) ? 12 : 0);
  return h <= 23 && min <= 59 ? h + min / 60 : null;
}

// Maps a finished Bolna execution onto the app's call result shape.
export function toExtracted(exec) {
  const x = flattenExtracted(exec.extracted);
  const pick = (...keys) => keys.map((k) => x[k]).find((v) => v !== undefined && v !== null && v !== '');
  const reasonRaw = String(pick('reason', 'drop_off_reason', 'dropoff_reason') || '');
  const reason = exec.status !== 'completed' ? `Call ${exec.status}` : DROP_OFF_REASONS.find((r) => r.toLowerCase() === reasonRaw.toLowerCase()) || reasonRaw || 'Not captured';
  const flag = pick('red_flag', 'redflag', 'symptoms_worsened');
  const redFlag = flag === true || /^(true|yes)$/i.test(String(flag ?? '')) || reason === 'Symptoms Worsened';
  const date = pick('preferred_date', 'preferreddate', 'reschedule_date');
  const preferredDate = date && /^\d{4}-\d{2}-\d{2}/.test(String(date)) && String(date).slice(0, 10) >= todayISO() ? String(date).slice(0, 10) : null;
  const preferredTime = preferredDate ? parseTime(pick('preferred_time', 'preferredtime', 'reschedule_time')) : null;
  const preferredWhenSaid = pick('preferred_when_said') || null;

  let outcome;
  if (exec.status !== 'completed') outcome = 'Remind to call'; // unanswered or failed: try again later
  else if (redFlag) outcome = 'Red flag escalated';
  else if (preferredDate) outcome = 'Agreed to visit';
  else outcome = 'Drop-off reason logged';

  return { outcome, reason, redFlag, preferredDate, preferredTime, preferredWhenSaid, summary: exec.summary || '', source: 'bolna', executionId: exec.id, recordingUrl: exec.recordingUrl, duration: exec.duration || null };
}
