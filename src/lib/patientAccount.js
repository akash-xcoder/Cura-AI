// Browser client for /api/patient-account (creates a patient's sign-in; the server holds the key).
import { callApi } from './serverApi';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// A just-registered patient reaches the database a moment after "Register", so retry a "not found"
// a few times before giving up.
export async function createPatientLogin(patientId, email, password) {
  for (let i = 0; ; i++) {
    try {
      return await callApi('patient-account', 'create', { method: 'POST', body: { patientId, email, password } });
    } catch (e) {
      if (i < 5 && /not found/i.test(e.message)) {
        await wait(1500);
        continue;
      }
      throw e;
    }
  }
}
