// Date helpers — everything is relative to "today" so the demo always looks fresh.
export const DAY = 24 * 60 * 60 * 1000;

export function todayISO() {
  return toISO(new Date());
}

export function toISO(d) {
  const x = new Date(d);
  const m = String(x.getMonth() + 1).padStart(2, '0');
  const day = String(x.getDate()).padStart(2, '0');
  return `${x.getFullYear()}-${m}-${day}`;
}

export function addDays(iso, n) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

export function parseISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function daysBetween(fromISO, toISOStr) {
  return Math.round((parseISO(toISOStr) - parseISO(fromISO)) / DAY);
}

export function fmtDate(iso, opts = { day: 'numeric', month: 'short' }) {
  if (!iso) return '—';
  return parseISO(iso).toLocaleDateString('en-IN', opts);
}

export function fmtLongDate(iso) {
  return fmtDate(iso, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

export function fmtHour(h) {
  const hr = Math.floor(h);
  const min = Math.round((h - hr) * 60);
  const suffix = hr >= 12 ? 'PM' : 'AM';
  const h12 = hr % 12 === 0 ? 12 : hr % 12;
  return `${h12}:${String(min).padStart(2, '0')} ${suffix}`;
}

export function nowStamp() {
  return new Date().toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

export function startOfWeek(iso) {
  const d = parseISO(iso);
  const dow = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - dow);
  return toISO(d);
}

export function uid(prefix = 'id') {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function fullName(p) {
  return `${p.firstName} ${p.lastName}`.trim();
}

export function initials(p) {
  return `${p.firstName?.[0] ?? ''}${p.lastName?.[0] ?? ''}`.toUpperCase();
}

// Days a patient is past their due date (negative = due in future)
export function daysOverdue(p) {
  return daysBetween(p.dueDate, todayISO());
}

export const TIME_SLOTS = [9, 9.5, 10, 10.5, 11, 11.5, 12, 12.5, 14, 14.5, 15, 15.5, 16, 16.5];

export const DROP_OFF_REASONS = [
  'Forgot / Busy',
  'Transport Issue',
  'Financial Concern',
  'Feeling Better',
  'Pending Labs',
  'Symptoms Worsened',
];

export const GAP_TYPES = ['Missed Appointment', 'Pending Lab', 'Overdue Follow-up'];

// "62 yrs, Male, Hypertension", leaving out whatever isn't filled in (patients who signed up
// themselves start with no age or gender)
const given = (v) => v !== undefined && v !== null && String(v).trim() !== '' && String(v).trim() !== '—';
export function patientLine(p, { gender = true } = {}) {
  return [given(p.age) ? `${p.age} yrs` : null, gender && given(p.gender) ? p.gender : null, given(p.condition) ? p.condition : null].filter(Boolean).join(', ');
}
// "Baner, Pune 411045", or "Not given"
export function addressLine(p) {
  const place = [p.area, p.city].filter(given).join(', ');
  return [place, given(p.pin) ? p.pin : null].filter(Boolean).join(' ') || 'Not given';
}
