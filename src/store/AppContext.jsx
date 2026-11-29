import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { makeSeed, DEFAULT_SETTINGS, extraInsights } from '../data/seed';
import { addDays, todayISO, uid, fullName, nowStamp, fmtDate, fmtHour } from '../lib/utils';
import { whatsappMessage, taskForCall, reminderSignature } from '../lib/callScript';
import { supabase } from '../lib/supabase';
import { MAX_READINGS } from '../lib/vitals';
import { loadRemote, pushDiff, subscribe, applyRemote, knownFrom, sig } from '../lib/sync';

const VERSION = 4;
const DEMO_INSIGHTS = 2; // raise to hand saved demos a fresh batch of sample insights once
const Ctx = createContext(null);

// Older saved demos (v3) are upgraded in place so nobody loses their data
function migrate(s) {
  return {
    ...s,
    // demos saved before the second batch of insights get it once
    alerts: (s.demoInsights || 0) >= DEMO_INSIGHTS ? s.alerts : [...extraInsights(), ...(s.alerts || [])],
    demoInsights: DEMO_INSIGHTS,
    version: VERSION,
    tasks: s.tasks || [],
    activity: s.activity || [],
    settings: { ...DEFAULT_SETTINGS, ...(s.settings || {}) },
  };
}

const ACTIVE_APPT = (a) => a.status !== 'Completed' && a.status !== 'Missed' && a.status !== 'Cancelled';

function updatePatient(state, id, fn) {
  return { ...state, patients: state.patients.map((p) => (p.id === id ? fn(p) : p)) };
}

function addTimeline(p, text, kind, date = todayISO()) {
  return { ...p, timeline: [...p.timeline, { date, text, kind }].sort((a, b) => a.date.localeCompare(b.date)) };
}

function newTask(fields) {
  return { id: uid('t'), done: false, urgent: false, source: 'Manual', patientId: null, createdAt: nowStamp(), ...fields };
}

// Ensures the patient has one upcoming appointment on (date, start) with the given status
function upsertAppt(state, p, date, start, status, type) {
  const today = todayISO();
  const existing = state.appts.find((a) => a.patientId === p.id && ACTIVE_APPT(a) && a.date >= today);
  if (existing) {
    // a moved appointment gets a fresh reminder call for its new time
    return state.appts.map((a) => (a.id === existing.id ? { ...a, date, start, status, reminder: a.date === date && a.start === start ? a.reminder : null } : a));
  }
  return [
    ...state.appts,
    { id: uid('a'), patientId: p.id, date, start, duration: 0.5, type: type || defaultType(p), status },
  ];
}

// Clinic visit starts: 9:00 AM to 4:30 PM (a 30 min visit ends by 5 PM)
const FIRST_START = 9;
const LAST_START = 16.5;
// The start time to book for patient p on date: the wanted time if the doctor is free, otherwise the
// nearest free time that day in 15-minute steps (the patient's own existing visit doesn't count)
function freeStart(state, p, date, wanted) {
  const want = Math.min(Math.max(wanted, FIRST_START), LAST_START);
  const doctorsPatients = new Set(state.patients.filter((x) => x.doctor === p.doctor && x.id !== p.id).map((x) => x.id));
  const busy = state.appts.filter((a) => a.date === date && doctorsPatients.has(a.patientId) && ACTIVE_APPT(a));
  const free = (s) => !busy.some((a) => s < a.start + (a.duration || 0.5) && a.start < s + 0.5);
  if (free(want)) return want;
  for (let step = 0.25; step <= LAST_START - FIRST_START; step += 0.25) {
    for (const s of [want + step, want - step]) if (s >= FIRST_START && s <= LAST_START && free(s)) return s;
  }
  return want;
}

function defaultType(p) {
  if (p.gapType === 'Pending Lab') return 'Lab review';
  if (p.gapType === 'Missed Appointment') return 'Rebooked visit';
  return 'Follow-up';
}

function confirmVisit(state, id, source) {
  const p = state.patients.find((x) => x.id === id);
  if (!p) return state;
  const today = todayISO();
  // Confirming keeps the visit already booked (same date and time); with none, book the due date
  const existing = state.appts.find((a) => a.patientId === p.id && ACTIVE_APPT(a) && a.date >= today);
  let appts;
  let date;
  if (existing) {
    date = existing.date;
    appts = state.appts.map((a) => (a.id === existing.id ? { ...a, status: 'Confirmed' } : a));
  } else {
    date = p.dueDate > today ? p.dueDate : addDays(today, 1);
    appts = upsertAppt(state, p, date, freeStart(state, p, date, 10), 'Confirmed');
  }
  return updatePatient({ ...state, appts }, id, (x) =>
    addTimeline({ ...x, status: 'Confirmed', dueDate: date }, `Visit confirmed via ${source}`, 'appointment'),
  );
}

function reschedule(state, id, date, start, source) {
  const p = state.patients.find((x) => x.id === id);
  if (!p) return state;
  const appts = upsertAppt(state, p, date, start, 'Rescheduled');
  return updatePatient({ ...state, appts }, id, (x) =>
    addTimeline({ ...x, status: 'Rescheduled', dueDate: date }, `Rescheduled via ${source}`, 'appointment', todayISO()),
  );
}

function base(state, action) {
  switch (action.type) {
    case 'ADD_PATIENT': {
      const p = action.patient;
      let appts = state.appts;
      if (p.dueDate && p.dueDate >= todayISO()) {
        const start = freeStart({ ...state, patients: [p, ...state.patients] }, p, p.dueDate, 11);
        appts = [...appts, { id: uid('a'), patientId: p.id, date: p.dueDate, start, duration: 0.5, type: defaultType(p), status: 'Scheduled' }];
      }
      return { ...state, patients: [p, ...state.patients], appts };
    }

    case 'SEND_WHATSAPP':
      return updatePatient(state, action.id, (p) => {
        const lang = action.lang || state.settings.language;
        const log = [...p.whatsapp.log, { from: 'clinic', text: whatsappMessage(p, lang, reminderSignature(state.settings)), time: nowStamp() }];
        return addTimeline({ ...p, whatsapp: { status: 'Sent', log } }, 'WhatsApp reminder sent', 'whatsapp');
      });

    case 'WA_REPLY': {
      const { id, reply } = action;
      const replyText = {
        confirm: '1️⃣ Confirm',
        reschedule: `2️⃣ Reschedule — ${action.label || ''}`.trim(),
        upload: '3️⃣ Upload report 📎',
      };
      if (reply === 'noreply') {
        return updatePatient(state, id, (p) =>
          addTimeline({ ...p, status: 'Overdue', whatsapp: { ...p.whatsapp, status: 'No reply' } }, 'No WhatsApp reply — marked overdue', 'overdue'),
        );
      }
      let s = updatePatient(state, id, (p) => ({
        ...p,
        whatsapp: {
          status: reply === 'confirm' ? 'Confirmed' : reply === 'upload' ? 'Report received' : 'Reschedule requested',
          log: [...p.whatsapp.log, { from: 'patient', text: replyText[reply], time: nowStamp() }],
        },
      }));
      if (reply === 'confirm') s = confirmVisit(s, id, 'WhatsApp');
      if (reply === 'reschedule') s = reschedule(s, id, action.date, action.start, 'WhatsApp');
      if (reply === 'upload') s = base(s, { type: 'UPLOAD_LAB', id, fileName: 'report_from_whatsapp.pdf' });
      return s;
    }

    case 'COMPLETE_CALL': {
      const { id, transcript, extracted } = action;
      const p = state.patients.find((x) => x.id === id);
      if (!p) return state;
      if (extracted.executionId && p.call?.executionId === extracted.executionId) return state; // already saved (another tab)
      let s = updatePatient(state, id, (x) => {
        const next = {
          ...x,
          call: { status: 'Completed', at: todayISO(), transcript, ...extracted },
          reviewed: extracted.redFlag ? false : x.reviewed,
          risk: extracted.redFlag ? 'High' : x.risk,
        };
        return addTimeline(next, `AI call — ${extracted.outcome} (${extracted.reason})`, extracted.redFlag ? 'redflag' : 'call');
      });
      s = { ...s, callsTriggered: s.callsTriggered + 1 };
      let booked = null;
      if (extracted.preferredDate && !extracted.redFlag) {
        // the date AND time the patient asked for, or the nearest free time if the doctor is busy then
        const asked = extracted.preferredTime ?? 10;
        const start = freeStart(s, p, extracted.preferredDate, asked);
        s = reschedule(s, id, extracted.preferredDate, start, 'AI voice call');
        booked = { date: extracted.preferredDate, start, asked, moved: start !== asked, reminder: false };
        s = updatePatient(s, id, (x) => ({ ...x, call: { ...x.call, booked } }));
      }
      const alert = extracted.redFlag
        ? { id: uid('al'), kind: 'redflag', patientId: id, text: `${fullName(p)} reported worsening symptoms on AI call — ${p.doctor} notified`, time: nowStamp(), ack: false }
        : { id: uid('al'), kind: 'insight', patientId: id, text: `AI call with ${fullName(p)}: ${extracted.reason.toLowerCase()} — ${extracted.outcome.toLowerCase()}`, time: nowStamp(), ack: false };
      // Every call leaves one follow-up job for the care team
      const task = taskForCall(p, extracted);
      if (booked) {
        task.text = `Visit booked from the AI call for ${fmtDate(booked.date)}, ${fmtHour(booked.start)}${
          booked.moved ? ` (asked for ${fmtHour(booked.asked)}; ${p.doctor} was busy)` : ''
        }. Confirm it with ${p.firstName}.`;
        task.due = todayISO();
      }
      const tasks = state.settings.autoTasks === false ? s.tasks : [newTask(task), ...s.tasks];
      return { ...s, alerts: [alert, ...s.alerts], tasks };
    }

    case 'CONFIRM_VISIT':
      return confirmVisit(state, action.id, action.source || 'patient app');

    case 'RESCHEDULE':
      return reschedule(state, action.id, action.date, action.start, action.source || 'patient app');

    case 'UPLOAD_LAB':
      return updatePatient(state, action.id, (p) =>
        addTimeline(
          { ...p, labUploaded: true, labFile: action.fileName, status: 'Resolved', reviewed: false },
          `Lab report uploaded (${action.fileName})`,
          'lab',
        ),
      );

    case 'MARK_REVIEWED': {
      const s = updatePatient(state, action.id, (p) => addTimeline({ ...p, reviewed: true }, 'Reviewed by doctor', 'review'));
      return { ...s, alerts: s.alerts.map((a) => (a.patientId === action.id ? { ...a, ack: true } : a)) };
    }

    case 'UPDATE_APPT': {
      const appt = state.appts.find((a) => a.id === action.apptId);
      if (!appt) return state;
      const moved = appt.date !== action.date || appt.start !== action.start;
      let status = action.status;
      if (moved && status === appt.status && status !== 'Completed') status = 'Rescheduled';
      let s = { ...state, appts: state.appts.map((a) => (a.id === appt.id ? { ...a, date: action.date, start: action.start, status, reminder: moved ? null : a.reminder } : a)) };
      s = updatePatient(s, appt.patientId, (p) => {
        if (status === 'Completed') return addTimeline({ ...p, status: 'Returned' }, 'Returned to care — visit completed', 'visit', action.date);
        if (status === 'Missed') return addTimeline({ ...p, status: 'Overdue', gapType: p.gapType === 'Pending Lab' ? p.gapType : 'Missed Appointment' }, 'Appointment missed', 'overdue', action.date);
        if (status === 'Confirmed') return addTimeline({ ...p, status: 'Confirmed', dueDate: action.date }, 'Appointment confirmed by doctor', 'appointment');
        if (moved || status === 'Rescheduled') return addTimeline({ ...p, status: 'Rescheduled', dueDate: action.date }, 'Rescheduled by doctor', 'appointment');
        return p;
      });
      return s;
    }

    // Reception marks the patient as arrived for today's appointment
    case 'CHECK_IN': {
      const appt = state.appts.find((a) => a.id === action.apptId);
      if (!appt || appt.arrivedAt) return state;
      const s = { ...state, appts: state.appts.map((a) => (a.id === appt.id ? { ...a, arrivedAt: nowStamp() } : a)) };
      return updatePatient(s, appt.patientId, (p) => addTimeline(p, 'Checked in at reception', 'visit'));
    }

    // Doctor books a brand-new slot from the calendar
    case 'ADD_APPT': {
      const p = state.patients.find((x) => x.id === action.patientId);
      if (!p) return state;
      const appt = { id: uid('a'), patientId: p.id, date: action.date, start: action.start, duration: 0.5, type: action.apptType || defaultType(p), status: 'Scheduled' };
      const open = p.status === 'Due' || p.status === 'Overdue';
      const s = { ...state, appts: [...state.appts, appt] };
      return updatePatient(s, p.id, (x) =>
        addTimeline(open && action.date >= todayISO() ? { ...x, status: 'Rescheduled', dueDate: action.date } : x, `Appointment booked by ${p.doctor}`, 'appointment'),
      );
    }

    case 'ADD_NOTE':
      return updatePatient(state, action.id, (p) =>
        addTimeline(
          { ...p, notes: [{ id: uid('n'), text: action.text, author: action.author || 'Care team', at: nowStamp() }, ...(p.notes || [])] },
          `Note added by ${action.author || 'care team'}`,
          'note',
        ),
      );

    case 'UPDATE_PATIENT':
      return updatePatient(state, action.id, (p) => {
        const changes = Object.entries(action.patch)
          .filter(([k, v]) => p[k] !== v)
          .map(([k, v]) => `${k === 'risk' ? 'Risk level' : 'Doctor'} changed to ${v}`);
        if (changes.length === 0) return p;
        return addTimeline({ ...p, ...action.patch }, changes.join(', '), 'review');
      });

    // Emergency video consult: patient asks, staff send a Meet/Zoom link, then close it
    case 'URGENT_REQUEST': {
      const p = state.patients.find((x) => x.id === action.id);
      if (!p || ['requested', 'link-sent'].includes(p.urgentCall?.status)) return state;
      const at = new Date().toISOString();
      let s = updatePatient(state, p.id, (x) => addTimeline({ ...x, urgentCall: { status: 'requested', at, link: null } }, 'Pressed Emergency: asked to talk to a doctor now', 'redflag'));
      const alert = { id: uid('al'), kind: 'redflag', patientId: p.id, text: `EMERGENCY: ${fullName(p)} asked to talk to a doctor now. Send a video call link.`, time: nowStamp(), ack: false };
      const task = newTask({ text: `Emergency: video call with ${fullName(p)} (send a Meet or Zoom link)`, due: todayISO(), patientId: p.id, source: 'Patient request', urgent: true });
      s = { ...s, alerts: [alert, ...s.alerts], tasks: [task, ...s.tasks] };
      return s;
    }
    case 'URGENT_LINK':
      return updatePatient(state, action.id, (p) =>
        p.urgentCall
          ? addTimeline({ ...p, urgentCall: { ...p.urgentCall, status: 'link-sent', link: action.link, by: action.by, sentAt: new Date().toISOString() } }, `Video call link sent by ${action.by}`, 'call')
          : p,
      );
    case 'URGENT_CLOSE': {
      let s = updatePatient(state, action.id, (p) =>
        p.urgentCall ? addTimeline({ ...p, urgentCall: { ...p.urgentCall, status: 'closed', closedAt: new Date().toISOString(), closedBy: action.by } }, `Emergency request handled by ${action.by}`, 'review') : p,
      );
      // its alert is dealt with
      s = { ...s, alerts: s.alerts.map((a) => (a.patientId === action.id && a.text.startsWith('EMERGENCY:') ? { ...a, ack: true } : a)) };
      return s;
    }

    // The visit booked from an AI call has had its reminder call queued
    case 'BOOKED_REMINDER_QUEUED':
      return updatePatient(state, action.id, (p) => (p.call?.booked ? { ...p, call: { ...p.call, booked: { ...p.call.booked, reminder: true } } } : p));

    // Doctor schedules an AI call (placed by Bolna a couple of minutes before the set time)
    case 'SCHEDULE_CALL':
      return updatePatient(state, action.id, (p) =>
        addTimeline({ ...p, scheduledCall: action.call }, `AI call scheduled for ${fmtDate(action.call.at.slice(0, 10))}, ${action.call.callTime} by ${action.call.by}`, 'call'),
      );
    case 'UPDATE_SCHEDULED_CALL':
      return updatePatient(state, action.id, (p) => (p.scheduledCall ? { ...p, scheduledCall: { ...p.scheduledCall, ...action.patch } } : p));
    case 'CANCEL_SCHEDULED_CALL':
      return updatePatient(state, action.id, (p) => addTimeline({ ...p, scheduledCall: { ...p.scheduledCall, status: 'stopped' } }, 'Scheduled AI call cancelled', 'call'));

    // The care team created a sign-in for this patient (server: api/patient-account.js)
    case 'LINK_PATIENT_ACCOUNT':
      return updatePatient(state, action.id, (p) => addTimeline({ ...p, userId: action.userId, email: action.email }, `Patient login created (${action.email})`, 'review'));

    // Care team edits a patient's details from the drawer
    case 'EDIT_PATIENT':
      return updatePatient(state, action.id, (p) => {
        const changed = Object.keys(action.patch).filter((k) => p[k] !== action.patch[k]);
        if (changed.length === 0) return p;
        const next = { ...p, ...action.patch };
        // A new due date moves an open care gap between Due and Overdue
        if (changed.includes('dueDate') && (p.status === 'Due' || p.status === 'Overdue')) {
          next.status = next.dueDate < todayISO() ? 'Overdue' : 'Due';
        }
        return addTimeline(next, 'Patient details updated by the care team', 'review');
      });

    case 'ADD_TASK':
      return { ...state, tasks: [newTask(action.task), ...state.tasks] };

    case 'TOGGLE_TASK': {
      const task = state.tasks.find((t) => t.id === action.id);
      if (!task) return state;
      const done = !task.done;
      let s = { ...state, tasks: state.tasks.map((t) => (t.id === action.id ? { ...t, done, doneAt: done ? nowStamp() : null } : t)) };
      // Closing a call-back request frees the patient to ask again
      if (done && task.source === 'Patient request' && task.patientId) {
        s = updatePatient(s, task.patientId, (p) => ({ ...p, callbackRequested: false }));
      }
      return s;
    }

    case 'DELETE_TASK':
      return { ...state, tasks: state.tasks.filter((t) => t.id !== action.id) };

    case 'REQUEST_CALLBACK': {
      const p = state.patients.find((x) => x.id === action.id);
      if (!p || p.callbackRequested) return state;
      const s = updatePatient(state, p.id, (x) => addTimeline({ ...x, callbackRequested: true }, 'Call back requested from patient app', 'call'));
      return {
        ...s,
        tasks: [newTask({ text: `Call back ${fullName(p)} (asked from the patient app)`, due: todayISO(), patientId: p.id, source: 'Patient request' }), ...s.tasks],
        alerts: [{ id: uid('al'), kind: 'insight', patientId: p.id, text: `${fullName(p)} asked for a call back from the patient app`, time: nowStamp(), ack: false }, ...s.alerts],
      };
    }

    // Doctor sets the patient's medicines (the whole list); shown in the patient app
    case 'SET_MEDICINES': {
      const p = state.patients.find((x) => x.id === action.id);
      if (!p) return state;
      return updatePatient(state, p.id, (x) => addTimeline({ ...x, medicines: action.medicines }, action.note || `${x.doctor} updated the medicines`, 'note'));
    }

    // Doctor records a heart rate / blood pressure reading; shown on the patient dashboard
    case 'ADD_VITALS':
      return updatePatient(state, action.id, (p) => {
        const list = [...(Array.isArray(p.vitals) ? p.vitals : []), action.reading].sort((a, b) => a.date.localeCompare(b.date)).slice(-MAX_READINGS);
        const r = action.reading;
        const parts = [r.hr ? `heart rate ${r.hr}` : '', r.sys ? `BP ${r.sys}/${r.dia}` : ''].filter(Boolean).join(', ');
        return addTimeline({ ...p, vitals: list }, `${p.doctor} recorded ${parts}`, 'note');
      });
    case 'REMOVE_VITALS':
      return updatePatient(state, action.id, (p) => ({ ...p, vitals: (p.vitals || []).filter((_, i) => i !== action.index) }));

    // Patient ticks a medicine as taken (or not) for a day; one list per date so ticks reset daily
    case 'TOGGLE_MED_TAKEN':
      return updatePatient(state, action.id, (p) => {
        const day = p.medsTaken?.[action.date] || [];
        const list = day.includes(action.name) ? day.filter((n) => n !== action.name) : [...day, action.name];
        // keep the last 30 days of history
        const kept = Object.entries({ ...(p.medsTaken || {}), [action.date]: list })
          .sort(([x], [y]) => y.localeCompare(x))
          .slice(0, 30);
        return { ...p, medsTaken: Object.fromEntries(kept) };
      });

    // AI reminder call before an appointment: progress and outcome are stored on the appointment
    case 'SET_REMINDER': {
      const appt = state.appts.find((a) => a.id === action.apptId);
      if (!appt) return state;
      const reminder = { ...(appt.reminder || {}), ...action.reminder };
      let s = { ...state, appts: state.appts.map((a) => (a.id === appt.id ? { ...a, reminder } : a)) };
      const final = reminder.status === 'done' || reminder.status === 'no-answer' || reminder.status === 'failed';
      if (!final || appt.reminder?.status === reminder.status) return s;
      const p = s.patients.find((x) => x.id === appt.patientId);
      if (!p) return s;
      if (!reminder.live) {
        // simulated calls are a demo: log them, never change the visit or create work
        s = updatePatient(s, p.id, (x) => addTimeline(x, `Simulated reminder call: ${(reminder.outcome || reminder.status).toLowerCase()}`, 'call'));
      } else if (reminder.outcome === 'Confirmed') {
        s = { ...s, appts: s.appts.map((a) => (a.id === appt.id ? { ...a, status: 'Confirmed' } : a)) };
        s = updatePatient(s, p.id, (x) => addTimeline({ ...x, status: 'Confirmed' }, 'Confirmed the visit on the AI reminder call', 'call'));
      } else {
        s = updatePatient(s, p.id, (x) => addTimeline(x, `AI reminder call: ${(reminder.outcome || reminder.status).toLowerCase()}`, 'call'));
        if (state.settings.autoTasks !== false) {
          const text = reminder.outcome === 'Asked to reschedule' ? `Call ${fullName(p)} to move their ${fmtDate(appt.date)} visit` : `Reach ${fullName(p)} about their ${fmtDate(appt.date)}, ${fmtHour(appt.start)} visit (reminder call ${reminder.status === 'failed' ? 'failed' : 'not answered'})`;
          s = { ...s, tasks: [newTask({ text, due: todayISO(), patientId: p.id, source: 'AI reminder call' }), ...s.tasks] };
        }
      }
      return s;
    }

    case 'ACK_ALERT':
      return { ...state, alerts: state.alerts.map((a) => (a.id === action.id ? { ...a, ack: true } : a)) };

    // Refill the insights feed with the sample batch (demo helper)
    case 'ADD_DEMO_INSIGHTS': {
      const known = new Set(state.patients.map((p) => p.id));
      return { ...state, alerts: [...extraInsights().filter((a) => known.has(a.patientId)), ...state.alerts] };
    }

    case 'ACK_ALL':
      return { ...state, alerts: state.alerts.map((a) => ({ ...a, ack: true })) };

    case 'SET_SETTINGS':
      return { ...state, settings: { ...state.settings, ...action.patch } };

    // Restore a backup file made with Export in Settings
    case 'IMPORT_STATE':
      return migrate(action.data);

    // Supabase: replace everything with what the database holds (on start / sign-in)
    case 'HYDRATE':
      return migrate({ ...state, ...action.data, version: VERSION });

    // Supabase realtime: a row changed on another device or dashboard
    case 'REMOTE_CHANGE':
      return applyRemote(state, action.change);

    case 'RESET': {
      // Back to the demo data, but never break sign-ins: demo patients keep their linked logins,
      // patients who have their own login (e.g. signed up themselves) are kept, and the live-call
      // setting survives. A plain reset used to unlink every patient account.
      const seed = makeSeed();
      const linked = Object.fromEntries(state.patients.filter((p) => p.userId).map((p) => [p.id, p]));
      const seedIds = new Set(seed.patients.map((p) => p.id));
      const patients = seed.patients.map((p) => (linked[p.id] ? { ...p, userId: linked[p.id].userId, email: linked[p.id].email } : p));
      const ownLogins = state.patients.filter((p) => p.userId && !seedIds.has(p.id));
      return { ...seed, patients: [...ownLogins, ...patients], settings: { ...seed.settings, liveCalls: state.settings.liveCalls || seed.settings.liveCalls } };
    }

    default:
      return state;
  }
}

// One line for the activity log: [who did it, what happened, patient]
function describe(action, prev, next) {
  const name = (id) => {
    const p = next.patients.find((x) => x.id === id) || prev.patients.find((x) => x.id === id);
    return p ? fullName(p) : 'A patient';
  };
  const { id } = action;
  switch (action.type) {
    case 'ADD_PATIENT':
      return ['Care team', `Registered ${fullName(action.patient)}`, action.patient.id];
    case 'SEND_WHATSAPP':
      return ['Care team', `Sent a WhatsApp reminder to ${name(id)}`, id];
    case 'WA_REPLY':
      if (action.reply === 'noreply') return ['System', `${name(id)} did not reply on WhatsApp and was marked overdue`, id];
      if (action.reply === 'confirm') return ['Patient', `${name(id)} confirmed the visit on WhatsApp`, id];
      if (action.reply === 'upload') return ['Patient', `${name(id)} sent a lab report on WhatsApp`, id];
      return ['Patient', `${name(id)} asked on WhatsApp to move the visit to ${action.label}`, id];
    case 'COMPLETE_CALL':
      return ['AI agent', `Called ${name(id)}: ${action.extracted.outcome.toLowerCase()} (${action.extracted.reason})`, id];
    case 'CONFIRM_VISIT':
      return ['Patient', `${name(id)} confirmed the visit from the patient app`, id];
    case 'RESCHEDULE': {
      const when = `${fmtDate(action.date)}, ${fmtHour(action.start)}`;
      if ((action.source || '').startsWith('Dr.')) return ['Doctor', `${action.source} booked ${name(id)} for ${when}`, id];
      if (action.source === 'care team') return ['Care team', `Rebooked ${name(id)} for ${when}`, id];
      if (action.source === 'AI voice call') return ['AI agent', `Booked ${name(id)} for ${when} from the AI call`, id];
      return ['Patient', `${name(id)} asked to move the visit to ${when}`, id];
    }
    case 'UPLOAD_LAB':
      return ['Patient', `${name(id)} uploaded a lab report (${action.fileName})`, id];
    case 'MARK_REVIEWED': {
      const p = next.patients.find((x) => x.id === id);
      return ['Doctor', `${p?.doctor || 'Doctor'} reviewed ${name(id)}`, id];
    }
    case 'UPDATE_APPT': {
      const appt = next.appts.find((a) => a.id === action.apptId);
      if (!appt) return null;
      return ['Doctor', `Appointment for ${name(appt.patientId)} on ${fmtDate(appt.date)} set to ${appt.status.toLowerCase()}`, appt.patientId];
    }
    case 'CHECK_IN': {
      const appt = next.appts.find((a) => a.id === action.apptId);
      return appt ? ['Care team', `Checked in ${name(appt.patientId)} at reception`, appt.patientId] : null;
    }
    case 'ADD_APPT':
      return ['Doctor', `Booked ${name(action.patientId)} for ${fmtDate(action.date)}, ${fmtHour(action.start)}`, action.patientId];
    case 'ADD_NOTE':
      return [action.author?.startsWith('Dr.') ? 'Doctor' : 'Care team', `Added a note for ${name(id)}`, id];
    case 'UPDATE_PATIENT': {
      const what = Object.entries(action.patch)
        .map(([k, v]) => `${k === 'risk' ? 'risk level' : 'doctor'} to ${v}`)
        .join(' and ');
      return ['Care team', `Changed ${name(id)}: ${what}`, id];
    }
    case 'EDIT_PATIENT':
      return ['Care team', `Updated details for ${name(id)}`, id];
    case 'LINK_PATIENT_ACCOUNT':
      return ['Care team', `Created a patient login for ${name(id)}`, id];
    case 'URGENT_REQUEST':
      return ['Patient', `${name(id)} pressed Emergency and asked to talk to a doctor now`, id];
    case 'URGENT_LINK':
      return [String(action.by || '').startsWith('Dr.') ? 'Doctor' : 'Care team', `${action.by} sent ${name(id)} a video call link`, id];
    case 'URGENT_CLOSE':
      return [String(action.by || '').startsWith('Dr.') ? 'Doctor' : 'Care team', `${action.by} marked ${name(id)}'s emergency request handled`, id];
    case 'SCHEDULE_CALL':
      return ['Doctor', `${action.call.by} scheduled an AI call to ${name(id)} at ${action.call.callTime}`, id];
    case 'CANCEL_SCHEDULED_CALL':
      return ['Doctor', `Cancelled the scheduled AI call to ${name(id)}`, id];
    case 'ADD_TASK':
      return ['Care team', `Added a task: ${action.task.text}`, action.task.patientId || null];
    case 'TOGGLE_TASK': {
      const t = next.tasks.find((x) => x.id === id);
      return t?.done ? ['Care team', `Completed a task: ${t.text}`, t.patientId] : null;
    }
    case 'REQUEST_CALLBACK':
      return ['Patient', `${name(id)} asked for a call back from the patient app`, id];
    case 'SET_REMINDER': {
      const r = action.reminder || {};
      if (!['done', 'no-answer', 'failed'].includes(r.status)) return null;
      const appt = next.appts.find((a) => a.id === action.apptId);
      return appt ? ['AI agent', `${r.live ? 'Real' : 'Simulated'} reminder call to ${name(appt.patientId)}: ${(r.outcome || r.status).toLowerCase()}`, appt.patientId] : null;
    }
    case 'ADD_VITALS':
      return ['Doctor', `Recorded vitals for ${name(id)}`, id];
    case 'SET_MEDICINES':
      return ['Doctor', action.note ? `${action.note} for ${name(id)}` : `Updated medicines for ${name(id)}`, id];
    case 'SET_SETTINGS':
      return ['Care team', 'Updated clinic settings', null];
    case 'IMPORT_STATE':
      return ['Care team', 'Restored the clinic data from a backup file', null];
    default:
      return null;
  }
}

function reducer(state, action) {
  const next = base(state, action);
  if (next === state || action.type === 'RESET') return next;
  const entry = describe(action, state, next);
  if (!entry) return next;
  const [actor, text, patientId] = entry;
  return { ...next, activity: [{ id: uid('ac'), actor, text, patientId, at: nowStamp() }, ...next.activity].slice(0, 300) };
}

export function AppProvider({ children }) {
  // Clinic data lives only in Supabase. The demo seed is used just to fill an empty database
  // (or, with no Supabase configured, as in-memory demo data).
  const [state, dispatch] = useReducer(reducer, undefined, makeSeed);
  const [toasts, setToasts] = useState([]);
  // 'local' (no Supabase configured) | 'connecting' | 'live' | 'saving' | 'offline'
  const [sync, setSync] = useState(supabase ? 'connecting' : 'local');
  const [ready, setReady] = useState(!supabase); // true once the database has been loaded (or seeded)
  const [attempt, setAttempt] = useState(0); // bump to retry loading
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const stateRef = useRef(state);
  const knownRef = useRef(null); // what the database holds; null until loaded, and nothing is written before that
  const queueRef = useRef(Promise.resolve());
  stateRef.current = state;

  // Load from Supabase (or seed an empty database), then follow realtime changes.
  // The provider is only mounted while someone is signed in (see the auth gate in App.jsx), and remounts per user.
  useEffect(() => {
    if (!supabase) return undefined;
    let cancelled = false;
    let unsubscribe = () => {};

    const start = async () => {
      unsubscribe();
      knownRef.current = null;
      setSync('connecting');
      try {
        // never read or seed without a session: an RLS-filtered empty result must not look like an empty database
        let { data: auth } = await supabase.auth.getSession();
        if (!auth.session) {
          if (!cancelled) setSync('offline');
          return;
        }
        // Sessions started before roles existed carry no role in their token: refresh once to pick it up
        if (!auth.session.user.app_metadata?.role) {
          const refreshed = await supabase.auth.refreshSession();
          if (refreshed.data?.session) auth = refreshed.data;
        }
        const role = auth.session.user.app_metadata?.role;
        const staff = role === 'care' || role === 'doctor';
        const remote = await loadRemote();
        if (cancelled) return;
        if (remote || !staff) {
          // A patient only sees their own rows, so "nothing visible" never means an empty database
          const data = remote || { patients: [], appts: [], tasks: [], alerts: [], activity: [] };
          dispatch({ type: 'HYDRATE', data });
          knownRef.current = knownFrom(migrate({ ...stateRef.current, ...data, version: VERSION }));
          if (staff) importLegacyBrowserData(data, dispatch);
          else dropLegacyBrowserData();
          setReady(true);
        } else {
          // empty database: the in-memory demo seed becomes the starting point
          const known = knownFrom({ patients: [], appts: [], tasks: [], alerts: [], activity: [] });
          known.settings = null;
          await pushDiff(stateRef.current, known);
          knownRef.current = known;
          setReady(true);
        }
        if (cancelled) return;
        unsubscribe = subscribe(
          (change) => {
            const known = knownRef.current;
            if (!known) return;
            if (change.key === 'settings') {
              if (!change.data || sig(change.data) === known.settings) return;
              known.settings = sig(change.data);
            } else if (change.op === 'delete') {
              if (!known[change.key]?.has(change.id)) return; // our own delete coming back
              known[change.key].delete(change.id);
            } else {
              if (!change.data || known[change.key]?.get(change.id) === sig(change.data)) return; // our own write coming back
              known[change.key].set(change.id, sig(change.data));
            }
            dispatch({ type: 'REMOTE_CHANGE', change });
          },
          (status) => {
            if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') setSync('offline');
          },
        );
        setSync('live');
      } catch (e) {
        console.warn('[cura] Supabase unavailable; changes are not being saved:', e?.message || e);
        if (!cancelled) setSync('offline');
      }
    };

    start();
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [attempt]);

  // Write changes (only the rows that differ) shortly after each update; writes run one at a time
  useEffect(() => {
    if (!supabase || !knownRef.current) return undefined;
    const t = setTimeout(() => {
      queueRef.current = queueRef.current
        .then(async () => {
          const known = knownRef.current;
          if (!known) return;
          setSync('saving');
          await pushDiff(stateRef.current, known);
          setSync('live');
        })
        .catch((e) => {
          console.warn('[cura] Could not save to Supabase:', e?.message || e);
          setSync('offline');
        });
    }, 350);
    return () => clearTimeout(t);
  }, [state]);

  const notify = useCallback((text, tone = 'green') => {
    const id = uid('t');
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const value = useMemo(() => ({ state, dispatch, notify, toasts, sync, ready, retry }), [state, notify, toasts, sync, ready, retry]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// Before the switch to Supabase, data lived in localStorage under this key. On a staff member's first
// load, patients registered there that the database doesn't have yet are uploaded; then the key is
// removed so nothing is left in localStorage.
const LEGACY_KEY = 'cura-ai-state-v3';
function readLegacy() {
  try {
    return JSON.parse(window.localStorage.getItem(LEGACY_KEY) || 'null');
  } catch (e) {
    return null;
  }
}
function dropLegacyBrowserData() {
  try {
    window.localStorage.removeItem(LEGACY_KEY);
  } catch (e) {
    /* storage blocked: nothing to remove */
  }
}
function importLegacyBrowserData(remote, dispatch) {
  const legacy = readLegacy();
  if (legacy && Array.isArray(legacy.patients)) {
    const have = new Set(remote.patients.map((p) => p.id));
    // demo patients have ids like p1..p15; anything else was registered by hand
    const added = legacy.patients.filter((p) => p && p.id && !/^p\d+$/.test(p.id) && !have.has(p.id));
    for (const patient of added) dispatch({ type: 'ADD_PATIENT', patient });
    if (added.length) console.info(`[cura] Uploaded ${added.length} patient(s) found in this browser's old local data`);
  }
  dropLegacyBrowserData();
}

export function useApp() {
  return useContext(Ctx);
}

export function usePatient(id) {
  const { state } = useApp();
  return state.patients.find((p) => p.id === id);
}

export const OPEN_STATUSES = ['Due', 'Overdue'];
