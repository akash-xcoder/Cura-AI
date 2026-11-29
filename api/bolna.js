// Server-side proxy to the Bolna voice AI API. Keeps BOLNA_API_KEY out of the browser.
// Runs as a Vercel Function in production and as Vite dev middleware locally (see vite.config.js).
//
//   GET  /api/bolna?action=health          -> account + agent check
//   POST /api/bolna?action=call            -> { phone, patient, scheduledAt? } starts an outbound call now,
//                                             or queues it on Bolna for scheduledAt (ISO time)
//   POST /api/bolna?action=stop&id=<id>    -> cancels a queued or scheduled call
//   GET  /api/bolna?action=status&id=<id>  -> execution status, transcript, extracted data
//
// Every request must carry the caller's Supabase session (Authorization: Bearer <access token>) and the
// caller must be clinic staff (care team or doctor). Calls are only placed to the verified phone
// numbers saved in the clinic's settings, so the endpoint can't be used to ring arbitrary numbers.

const BASE = 'https://api.bolna.ai';
const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

const fail = (message, status) => Object.assign(new Error(message), { status });

async function bolna(path, init = {}) {
  const key = process.env.BOLNA_API_KEY;
  if (!key) throw fail('BOLNA_API_KEY is not set', 500);
  const res = await fetch(BASE + path, {
    ...init,
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...init.headers },
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text };
  }
  if (!res.ok) throw Object.assign(new Error(data?.message || data?.detail || `Bolna ${res.status}`), { status: res.status, data });
  return data;
}

// Who is calling? Verifies the Supabase access token and returns { user, token }.
async function caller(req) {
  if (!SUPABASE_URL || !SUPABASE_KEY) throw fail('Supabase is not configured on the server', 500);
  const auth = req.headers.authorization || req.headers.Authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) throw fail('Sign in to place calls', 401);
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` } });
  if (!res.ok) throw fail('Your session has expired. Sign in again.', 401);
  const user = await res.json();
  const role = user?.app_metadata?.role;
  if (role !== 'care' && role !== 'doctor') throw fail('Only clinic staff can place calls', 403);
  return { user, token };
}

// The clinic's live-call settings, read with the caller's own session (RLS applies)
async function liveCallSettings(token) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/app_settings?id=eq.main&select=data`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` },
  });
  const rows = res.ok ? await res.json() : [];
  return rows?.[0]?.data?.settings?.liveCalls || {};
}

function readBody(req) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body);
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(fail('Invalid JSON body', 400));
      }
    });
    req.on('error', reject);
  });
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

// "+91 98102 34567" -> "+919810234567"
function toE164(phone) {
  const digits = String(phone || '').replace(/[^\d+]/g, '');
  if (/^\+\d{8,15}$/.test(digits)) return digits;
  if (/^\d{10}$/.test(digits)) return `+91${digits}`;
  return null;
}

async function health() {
  const agentId = process.env.BOLNA_AGENT_ID;
  const me = await bolna('/user/me');
  let agent = null;
  if (agentId) {
    const a = await bolna(`/v2/agent/${agentId}`);
    agent = { id: a.id, name: a.agent_name, status: a.agent_status };
  }
  return { ok: true, account: { wallet: me.wallet, concurrency: me.concurrency }, agent };
}

async function startCall(body, token) {
  const agentId = process.env.BOLNA_AGENT_ID;
  if (!agentId) throw fail('BOLNA_AGENT_ID is not set', 500);
  const recipient = toE164(body.phone);
  if (!recipient) throw fail('Enter a valid phone number, e.g. +919876543210', 400);
  const live = await liveCallSettings(token);
  // The verified numbers in Settings (the Bolna account can only ring numbers verified there)
  const allowed = [live.phone, ...(Array.isArray(live.phones) ? live.phones : [])].map(toE164).filter(Boolean);
  if (!live.enabled || allowed.length === 0) throw fail('Live calls are switched off in Settings', 403);
  if (!allowed.includes(recipient)) throw fail("This patient's number isn't on the verified list in Settings, so no real call was placed", 403);
  const payload = {
    agent_id: agentId,
    recipient_phone_number: recipient,
    user_data: body.patient || {},
    bypass_call_guardrails: true, // demo: ignore the agent's calling-hours window
  };
  if (process.env.BOLNA_FROM_NUMBER) payload.from_phone_number = process.env.BOLNA_FROM_NUMBER;
  if (body.scheduledAt) {
    // Bolna places the call itself at this time, so nobody needs the app open then
    const at = new Date(body.scheduledAt);
    const ms = at.getTime() - Date.now();
    if (Number.isNaN(ms)) throw fail('Invalid scheduled time', 400);
    if (ms < 30 * 1000) throw fail('The call time has already passed. Pick a later time.', 400);
    if (ms > 30 * 24 * 3600 * 1000) throw fail('Calls can be scheduled up to 30 days ahead', 400);
    payload.scheduled_at = at.toISOString().replace('Z', '+00:00'); // ISO 8601 with an explicit offset
    // Bolna documents this flag as "make call immediately", so a scheduled call must not send it
    delete payload.bypass_call_guardrails;
  }
  const r = await bolna('/call', { method: 'POST', body: JSON.stringify(payload) });
  return { executionId: r.execution_id, status: r.status, scheduledAt: payload.scheduled_at || null };
}

async function stopCall(id) {
  if (!/^[0-9a-f-]{36}$/i.test(id || '')) throw fail('Invalid execution id', 400);
  const r = await bolna(`/call/${id}/stop`, { method: 'POST' });
  return { status: r.status || 'stopped' };
}

async function status(id) {
  if (!/^[0-9a-f-]{36}$/i.test(id || '')) throw fail('Invalid execution id', 400);
  const e = await bolna(`/executions/${id}`);
  return {
    id: e.id,
    status: e.status,
    duration: e.conversation_duration ?? e.telephony_data?.duration ?? null,
    transcript: e.transcript || '',
    summary: e.summary || '',
    extracted: e.extracted_data || null,
    recordingUrl: e.telephony_data?.recording_url || null,
    error: e.error_message || null,
  };
}

export default async function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const action = url.searchParams.get('action');
  try {
    const { token } = await caller(req);
    if (action === 'health' && req.method === 'GET') return send(res, 200, await health());
    if (action === 'call' && req.method === 'POST') return send(res, 200, await startCall(await readBody(req), token));
    if (action === 'status' && req.method === 'GET') return send(res, 200, await status(url.searchParams.get('id')));
    if (action === 'stop' && req.method === 'POST') return send(res, 200, await stopCall(url.searchParams.get('id')));
    return send(res, 404, { error: 'Unknown action' });
  } catch (err) {
    return send(res, err.status && err.status < 600 ? err.status : 500, { error: err.message });
  }
}
