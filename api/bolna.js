// Server-side proxy to the Bolna voice AI API. Keeps BOLNA_API_KEY out of the browser.
// Runs as a Vercel Function in production and as Vite dev middleware locally (see vite.config.js).
//
//   GET  /api/bolna?action=health          -> account + agent check
//   POST /api/bolna?action=call            -> { phone, patient } starts an outbound call
//   GET  /api/bolna?action=status&id=<id>  -> execution status, transcript, extracted data

const BASE = 'https://api.bolna.ai';

async function bolna(path, init = {}) {
  const key = process.env.BOLNA_API_KEY;
  if (!key) throw Object.assign(new Error('BOLNA_API_KEY is not set'), { status: 500 });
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

function readBody(req) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body);
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(Object.assign(new Error('Invalid JSON body'), { status: 400 }));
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

async function startCall(body) {
  const agentId = body.agentId || process.env.BOLNA_AGENT_ID;
  if (!agentId) throw Object.assign(new Error('BOLNA_AGENT_ID is not set'), { status: 500 });
  const recipient = toE164(body.phone);
  if (!recipient) throw Object.assign(new Error('Enter a valid phone number, e.g. +919876543210'), { status: 400 });
  const payload = { agent_id: agentId, recipient_phone_number: recipient, user_data: body.patient || {} };
  if (process.env.BOLNA_FROM_NUMBER) payload.from_phone_number = process.env.BOLNA_FROM_NUMBER;
  const r = await bolna('/call', { method: 'POST', body: JSON.stringify(payload) });
  return { executionId: r.execution_id, status: r.status };
}

async function status(id) {
  if (!/^[0-9a-f-]{36}$/i.test(id || '')) throw Object.assign(new Error('Invalid execution id'), { status: 400 });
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
    if (action === 'health' && req.method === 'GET') return send(res, 200, await health());
    if (action === 'call' && req.method === 'POST') return send(res, 200, await startCall(await readBody(req)));
    if (action === 'status' && req.method === 'GET') return send(res, 200, await status(url.searchParams.get('id')));
    return send(res, 404, { error: 'Unknown action' });
  } catch (err) {
    return send(res, err.status && err.status < 600 ? err.status : 500, { error: err.message });
  }
}
