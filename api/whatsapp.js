// Server-side proxy to the WhatsApp Cloud API (Meta). Keeps WHATSAPP_TOKEN out of the browser.
// Runs as a Vercel Function in production and as Vite dev middleware locally (see vite.config.js).
//
//   GET  /api/whatsapp?action=health  -> sender number check
//   POST /api/whatsapp?action=send    -> { phone, text } sends a WhatsApp text message
//
// Every request must carry the caller's Supabase session and the caller must be clinic staff (care
// team or doctor). Messages only go to the live demo phone saved in the clinic's settings, the same
// rule as real AI calls, so the endpoint can't be used to message arbitrary numbers.
//
// WhatsApp only allows free text within 24 hours of the recipient's last message to this number;
// outside that window Meta needs an approved template, and the error says so.

const GRAPH = 'https://graph.facebook.com/v21.0';
const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

const fail = (message, status) => Object.assign(new Error(message), { status });

async function graph(path, init = {}) {
  const token = process.env.WHATSAPP_TOKEN;
  if (!token) throw fail('WHATSAPP_TOKEN is not set on the server', 500);
  const res = await fetch(`${GRAPH}/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...init.headers },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(friendly(data.error)), { status: res.status >= 500 ? 502 : 400, code: data.error?.code });
  return data;
}

// Meta's error codes, in words a care coordinator can act on
function friendly(e = {}) {
  const sender = process.env.WHATSAPP_TEST_NUMBER || 'the clinic WhatsApp number';
  if (e.code === 131031 || e.code === 141006 || e.code === 141010)
    return "Meta has locked this WhatsApp account until the business setup is finished (business info, payment method, verification). Fix it in Meta Business Suite; Cura can't send until then.";
  if (e.code === 190) return 'The WhatsApp access token has expired. Generate a new one in Meta and update WHATSAPP_TOKEN.';
  if (e.code === 131047 || e.code === 131026)
    return `WhatsApp only allows a free-text message within 24 hours of the patient's last message. For testing, send "Hi" from the patient's phone to ${sender}, then try again.`;
  if (e.code === 131030) return "This phone isn't on the test number's allowed list. Add it under Recipient in Meta's WhatsApp API setup.";
  if (e.code === 100 && /phone/i.test(e.message || '')) return 'WhatsApp rejected the phone number. Check it includes the country code.';
  return e.error_user_msg || e.message || 'WhatsApp request failed';
}

async function caller(req) {
  if (!SUPABASE_URL || !SUPABASE_KEY) throw fail('Supabase is not configured on the server', 500);
  const auth = req.headers.authorization || req.headers.Authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) throw fail('Sign in to send WhatsApp messages', 401);
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` } });
  if (!res.ok) throw fail('Your session has expired. Sign in again.', 401);
  const user = await res.json();
  const role = user?.app_metadata?.role;
  if (role !== 'care' && role !== 'doctor') throw fail('Only clinic staff can send WhatsApp messages', 403);
  return { user, token };
}

async function liveSettings(token) {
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
      } catch {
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

// "+91 99671 80937" -> "919967180937" (Cloud API wants digits only, with country code)
function toWaId(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (/^\d{10}$/.test(digits)) return `91${digits}`;
  return /^\d{8,15}$/.test(digits) ? digits : null;
}

async function health() {
  const id = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!id) throw fail('WHATSAPP_PHONE_NUMBER_ID is not set', 500);
  const p = await graph(`${id}?fields=display_phone_number,verified_name,quality_rating`);
  return { ok: true, number: p.display_phone_number, name: p.verified_name, quality: p.quality_rating };
}

async function sendText(body, token) {
  const id = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!id) throw fail('WHATSAPP_PHONE_NUMBER_ID is not set', 500);
  const to = toWaId(body.phone);
  if (!to) throw fail('Enter a valid phone number with the country code', 400);
  const text = String(body.text || '').trim();
  if (!text) throw fail('The message is empty', 400);
  if (text.length > 4096) throw fail('The message is too long for WhatsApp', 400);
  const live = await liveSettings(token);
  if (!live.enabled || !live.phone) throw fail('Live demo messages are switched off in Settings', 403);
  if (toWaId(live.phone) !== to) throw fail('Real WhatsApp messages can only go to the live demo number set in Settings', 403);
  // Meta accepts a send even when the account can't deliver, then fails it seconds later. Ask first,
  // so Cura never shows "Sent" for a message Meta will reject.
  const health = await graph(`${id}?fields=health_status`).catch(() => null);
  if (health?.health_status?.can_send_message === 'BLOCKED') {
    const why = (health.health_status.entities || []).flatMap((e) => e.errors || []).filter((e) => !/SIP|calling/i.test(e.error_description || ''));
    throw fail(`Meta is blocking sends from this WhatsApp account: ${why.map((e) => e.error_description).join(' ') || 'see WhatsApp Manager.'}`, 409);
  }
  const r = await graph(`${id}/messages`, {
    method: 'POST',
    body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'text', text: { preview_url: false, body: text } }),
  });
  return { messageId: r.messages?.[0]?.id || null };
}

export default async function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const action = url.searchParams.get('action');
  try {
    const { token } = await caller(req);
    if (action === 'health' && req.method === 'GET') return send(res, 200, await health());
    if (action === 'send' && req.method === 'POST') return send(res, 200, await sendText(await readBody(req), token));
    return send(res, 404, { error: 'Unknown action' });
  } catch (err) {
    return send(res, err.status && err.status < 600 ? err.status : 500, { error: err.message, code: err.code || null });
  }
}
