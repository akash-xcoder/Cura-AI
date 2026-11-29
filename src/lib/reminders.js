// AI reminder calls before appointments.
//
// Whenever an appointment is booked or moved (by the patient, the doctor or the care team), the AI
// calls the patient REMINDER_LEAD_HOURS before it to remind them, confirm they are coming, or move it.
// The reminder's state is stored on the appointment (appt.reminder) so every dashboard sees it.
//
// Real phone calls are only placed for the clinic's chosen showcase patient, to the phone number set in
// Settings ("Live demo calls"). Every other reminder call is simulated.

export const REMINDER_LEAD_HOURS = 2;
const OPEN = ['Scheduled', 'Confirmed', 'Rescheduled'];

// Appointment start as a Date (appt.start is an hour like 10.5 = 10:30)
export function startsAt(appt) {
  const d = new Date(`${appt.date}T00:00`);
  const h = Math.floor(appt.start);
  d.setHours(h, Math.round((appt.start - h) * 60), 0, 0);
  return d;
}

export function callAt(appt) {
  return new Date(startsAt(appt).getTime() - REMINDER_LEAD_HOURS * 3600 * 1000);
}

// Appointments that should get a reminder call (open, in the future)
export function needsReminder(appt, now = new Date()) {
  return OPEN.includes(appt.status) && startsAt(appt) > now;
}

// 'scheduled' (not yet due) | 'due' | 'calling' | 'done' | 'no-answer' | 'failed'
export function reminderStatus(appt, now = new Date()) {
  const r = appt.reminder;
  if (r?.status && r.status !== 'scheduled') return r.status;
  if (!needsReminder(appt, now)) return null;
  return callAt(appt) <= now ? 'due' : 'scheduled';
}

export const REMINDER_LABEL = {
  scheduled: 'Reminder scheduled',
  due: 'Reminder due now',
  calling: 'Calling…',
  done: 'Reminder call done',
  'no-answer': 'No answer',
  failed: 'Call failed',
};

// Is this appointment's patient the showcase patient who gets real calls?
export function isLiveTarget(settings, appt) {
  const live = settings?.liveCalls;
  return !!(live?.enabled && live.phone && live.patientId && live.patientId === appt.patientId);
}

// What a simulated reminder call "hears": most patients confirm
export function simulatedOutcome(appt) {
  const n = [...appt.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 10;
  if (n < 7) return { status: 'done', outcome: 'Confirmed', note: 'Patient confirmed they will attend.' };
  if (n < 9) return { status: 'no-answer', outcome: 'No answer', note: 'No answer. The care team should follow up.' };
  return { status: 'done', outcome: 'Asked to reschedule', note: 'Patient asked to move the visit. The care team will call back.' };
}

export const fmtTime = (d) => d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
