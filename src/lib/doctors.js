// The clinic's doctors: the built-in ones plus the doctors the care team added (kept in
// state.settings.doctors, so they sync to every dashboard through Supabase like other settings).
import { DOCTORS } from '../data/seed';
import { callApi } from './serverApi';

export function allDoctors(state) {
  const added = Array.isArray(state?.settings?.doctors) ? state.settings.doctors : [];
  const seen = new Set(DOCTORS.map((d) => d.name));
  return [...DOCTORS, ...added.filter((d) => d?.name && !seen.has(d.name) && seen.add(d.name))];
}

// "priya sharma" -> "Dr. Priya Sharma"
export function doctorTitle(name) {
  const bare = String(name || '').trim().replace(/^dr\.?\s+/i, '').replace(/\s+/g, ' ');
  return bare ? `Dr. ${bare}` : '';
}

// Creates the doctor's sign-in on the server (the secret key stays there)
export const createDoctorLogin = (name, email, password) =>
  callApi('patient-account', 'doctor', { method: 'POST', body: { name, email, password } });
