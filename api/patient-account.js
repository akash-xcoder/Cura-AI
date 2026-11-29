// Creates a sign-in for a patient the care team registered, so the patient can log in to their own
// dashboard. Runs on the server because creating someone else's account needs the Supabase
// secret (service role) key, which must never reach the browser.
//
//   POST /api/patient-account                 -> { patientId, email, password }  =>  { userId }
//   POST /api/patient-account?action=doctor   -> { name, email, password }       =>  { userId }
//
// The doctor action is for the care team only: it creates a sign-in with the doctor role.
//
// Only signed-in clinic staff (care team or doctor) can call it. The new account is always a
// patient (never staff), its email is marked confirmed, and it is linked to that patient record
// only, so row-level security shows the patient just their own data.

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const PUBLISHABLE = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const SECRET = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

const fail = (message, status) => Object.assign(new Error(message), { status });
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

async function caller(req) {
  if (!SUPABASE_URL || !PUBLISHABLE) throw fail('Supabase is not configured on the server', 500);
  const auth = req.headers.authorization || req.headers.Authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) throw fail('Sign in to create patient logins', 401);
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: PUBLISHABLE, Authorization: `Bearer ${token}` } });
  if (res.status === 401 || res.status === 403) throw fail('Your session has expired. Sign in again.', 401);
  if (!res.ok) throw fail('Could not check your sign-in right now. Try again.', 502);
  const user = await res.json();
  const role = user?.app_metadata?.role;
  if (role !== 'care' && role !== 'doctor') throw fail('Only clinic staff can create patient logins', 403);
  return { ...user, role };
}

// Calls Supabase with the secret key (server only)
async function admin(path, init = {}) {
  const res = await fetch(`${SUPABASE_URL}${path}`, {
    ...init,
    headers: { apikey: SECRET, Authorization: `Bearer ${SECRET}`, 'Content-Type': 'application/json', ...init.headers },
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text };
  }
  if (!res.ok) {
    const msg = data?.msg || data?.message || data?.error_description || data?.error || `Supabase ${res.status}`;
    throw fail(/already (been )?registered|already exists/i.test(msg) ? 'An account with this email already exists. Use a different email.' : msg, res.status === 422 || res.status === 400 ? 400 : 502);
  }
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

async function createLogin(body) {
  if (!SECRET) throw fail('Patient logins are not set up yet: add SUPABASE_SECRET_KEY on the server.', 500);
  const patientId = String(body.patientId || '');
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  if (!/^[\w-]{1,80}$/.test(patientId)) throw fail('Unknown patient', 400);
  if (!EMAIL_RE.test(email)) throw fail('Enter a valid email address', 400);
  if (password.length < 8) throw fail('The password must be at least 8 characters', 400);

  const rows = await admin(`/rest/v1/patients?id=eq.${encodeURIComponent(patientId)}&select=id,user_id,first_name,last_name,data`);
  const patient = rows?.[0];
  if (!patient) throw fail('That patient was not found. Save the patient first, then try again.', 404);
  if (patient.user_id) throw fail('This patient already has a login', 409);

  const fullName = `${patient.first_name || ''} ${patient.last_name || ''}`.trim() || 'Patient';
  // role 'patient' here is what the database trigger copies into the account's permanent role
  const user = await admin('/auth/v1/admin/users', {
    method: 'POST',
    body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { full_name: fullName, role: 'patient' } }),
  });
  const userId = user?.id || user?.user?.id;
  if (!userId) throw fail('Supabase did not return the new account', 502);

  // Link the record to the login (both the column RLS uses and the copy inside the app's data)
  await admin(`/rest/v1/patients?id=eq.${encodeURIComponent(patientId)}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ user_id: userId, data: { ...(patient.data || {}), userId, email } }),
  });
  return { userId, email };
}

async function createDoctor(body) {
  if (!SECRET) throw fail('Doctor logins are not set up yet: add SUPABASE_SECRET_KEY on the server.', 500);
  const name = String(body.name || '').trim().replace(/\s+/g, ' ').slice(0, 80);
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  if (name.replace(/^dr\.?\s+/i, '').length < 2) throw fail("Enter the doctor's name", 400);
  if (!EMAIL_RE.test(email)) throw fail('Enter a valid email address', 400);
  if (password.length < 8) throw fail('The password must be at least 8 characters', 400);
  // role 'doctor' in user_metadata is what the sign-up trigger copies; app_metadata sets it directly too
  const user = await admin('/auth/v1/admin/users', {
    method: 'POST',
    body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { full_name: name, role: 'doctor' }, app_metadata: { role: 'doctor' } }),
  });
  const userId = user?.id || user?.user?.id;
  if (!userId) throw fail('Supabase did not return the new account', 502);
  return { userId, email };
}

export default async function handler(req, res) {
  try {
    if (req.method !== 'POST') return send(res, 405, { error: 'Use POST' });
    const who = await caller(req);
    const action = new URL(req.url || '/', 'http://x').searchParams.get('action');
    if (action === 'doctor') {
      if (who.role !== 'care') throw fail('Only the care team can add doctors', 403);
      return send(res, 200, await createDoctor(await readBody(req)));
    }
    return send(res, 200, await createLogin(await readBody(req)));
  } catch (err) {
    return send(res, err.status && err.status < 600 ? err.status : 500, { error: err.message });
  }
}
