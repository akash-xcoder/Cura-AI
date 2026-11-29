import { addDays, todayISO } from './utils';

// Readings the doctor records at a visit: { date, hr, sys, dia }. Stored on the patient as p.vitals
// (oldest first) and shown on the patient dashboard.
export const MAX_READINGS = 20;

export const patientVitals = (p) => (Array.isArray(p?.vitals) ? p.vitals : []);
export const latestVitals = (p) => patientVitals(p).at(-1) || null;

// Check a reading the doctor typed. Returns an error message, or null when it looks right.
export function checkReading({ hr, sys, dia }) {
  if (hr !== '' && hr != null && (hr < 30 || hr > 220)) return 'Heart rate should be between 30 and 220 BPM';
  if ((sys === '' || sys == null) !== (dia === '' || dia == null)) return 'Enter both blood pressure numbers';
  if (sys !== '' && sys != null) {
    if (sys < 70 || sys > 250) return 'Top blood pressure number should be between 70 and 250';
    if (dia < 40 || dia > 150) return 'Bottom blood pressure number should be between 40 and 150';
    if (dia >= sys) return 'The top number must be bigger than the bottom one';
  }
  if ((hr === '' || hr == null) && (sys === '' || sys == null)) return 'Enter a heart rate or a blood pressure';
  return null;
}

// Medicines taken over the last `days` days, from the patient's own ticks
export function adherence(p, meds, days = 7, today = todayISO()) {
  const names = new Set(meds.map((m) => m.name));
  const total = names.size * days;
  let taken = 0;
  for (let i = 0; i < days; i++) {
    const day = p.medsTaken?.[addDays(today, -i)] || [];
    taken += day.filter((n) => names.has(n)).length;
  }
  return { taken, total, pct: total ? Math.round((taken / total) * 100) : 0 };
}

// Sample visit readings for the demo patients (one every few weeks before the last visit)
export function demoVitals(p, lastVisit = p.lastVisit) {
  let seed = [...p.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7);
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const cardiac = /angioplasty|heart|atrial|hypertension/i.test(p.condition);
  const hrBase = /atrial/i.test(p.condition) ? 92 : cardiac ? 78 : 72;
  const sysBase = cardiac ? 138 : 122;
  return Array.from({ length: 6 }, (_, i) => {
    const sys = Math.round(sysBase + (rnd() - 0.5) * 22);
    return {
      date: addDays(lastVisit, -(5 - i) * 21),
      hr: Math.round(hrBase + (rnd() - 0.5) * (/atrial/i.test(p.condition) ? 18 : 8)),
      sys,
      dia: Math.round(sys * 0.62),
    };
  });
}
