import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState } from 'react';
import { makeSeed } from '../data/seed';
import { addDays, todayISO, uid, fullName, nowStamp } from '../lib/utils';
import { whatsappMessage } from '../lib/callScript';

const KEY = 'cura-ai-state-v3';
const Ctx = createContext(null);

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && s.version === 3 && Array.isArray(s.patients)) return s;
    }
  } catch (e) {
    /* storage unavailable — fall back to seed */
  }
  return makeSeed();
}

const ACTIVE_APPT = (a) => a.status !== 'Completed' && a.status !== 'Missed' && a.status !== 'Cancelled';

function updatePatient(state, id, fn) {
  return { ...state, patients: state.patients.map((p) => (p.id === id ? fn(p) : p)) };
}

function addTimeline(p, text, kind, date = todayISO()) {
  return { ...p, timeline: [...p.timeline, { date, text, kind }].sort((a, b) => a.date.localeCompare(b.date)) };
}

// Ensures the patient has one upcoming appointment on (date, start) with the given status
function upsertAppt(state, p, date, start, status, type) {
  const today = todayISO();
  const existing = state.appts.find((a) => a.patientId === p.id && ACTIVE_APPT(a) && a.date >= today);
  if (existing) {
    return state.appts.map((a) => (a.id === existing.id ? { ...a, date, start, status } : a));
  }
  return [
    ...state.appts,
    { id: uid('a'), patientId: p.id, date, start, duration: 0.5, type: type || defaultType(p), status },
  ];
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
  const date = p.dueDate > today ? p.dueDate : addDays(today, 1);
  const appts = upsertAppt(state, p, date, 10, 'Confirmed');
  const next = updatePatient({ ...state, appts }, id, (x) =>
    addTimeline({ ...x, status: 'Confirmed', dueDate: date }, `Visit confirmed via ${source}`, 'appointment'),
  );
  return next;
}

function reschedule(state, id, date, start, source) {
  const p = state.patients.find((x) => x.id === id);
  if (!p) return state;
  const appts = upsertAppt(state, p, date, start, 'Rescheduled');
  return updatePatient({ ...state, appts }, id, (x) =>
    addTimeline({ ...x, status: 'Rescheduled', dueDate: date }, `Rescheduled via ${source}`, 'appointment', todayISO()),
  );
}

function reducer(state, action) {
  switch (action.type) {
    case 'ADD_PATIENT': {
      const p = action.patient;
      let appts = state.appts;
      if (p.gapType === 'Missed Appointment' || p.dueDate >= todayISO()) {
        appts = [...appts, { id: uid('a'), patientId: p.id, date: p.dueDate, start: 11, duration: 0.5, type: defaultType(p), status: 'Scheduled' }];
      }
      return { ...state, patients: [p, ...state.patients], appts };
    }

    case 'SEND_WHATSAPP':
      return updatePatient(state, action.id, (p) => {
        const log = [...p.whatsapp.log, { from: 'clinic', text: whatsappMessage(p), time: nowStamp() }];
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
      if (reply === 'upload') s = reducer(s, { type: 'UPLOAD_LAB', id, fileName: 'report_from_whatsapp.pdf' });
      return s;
    }

    case 'COMPLETE_CALL': {
      const { id, transcript, extracted } = action;
      const p = state.patients.find((x) => x.id === id);
      let s = updatePatient(state, id, (x) => {
        let next = {
          ...x,
          call: { status: 'Completed', at: todayISO(), transcript, ...extracted },
          reviewed: extracted.redFlag ? false : x.reviewed,
          risk: extracted.redFlag ? 'High' : x.risk,
        };
        next = addTimeline(next, `AI call — ${extracted.outcome} (${extracted.reason})`, extracted.redFlag ? 'redflag' : 'call');
        return next;
      });
      s = { ...s, callsTriggered: s.callsTriggered + 1 };
      if (extracted.preferredDate && !extracted.redFlag) {
        s = reschedule(s, id, extracted.preferredDate, 10, 'AI voice call');
      }
      const alert = extracted.redFlag
        ? { id: uid('al'), kind: 'redflag', patientId: id, text: `${fullName(p)} reported worsening symptoms on AI call — ${p.doctor} notified`, time: nowStamp(), ack: false }
        : { id: uid('al'), kind: 'insight', patientId: id, text: `AI call with ${fullName(p)}: ${extracted.reason.toLowerCase()} — ${extracted.outcome.toLowerCase()}`, time: nowStamp(), ack: false };
      return { ...s, alerts: [alert, ...s.alerts] };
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
      let s = { ...state, appts: state.appts.map((a) => (a.id === appt.id ? { ...a, date: action.date, start: action.start, status } : a)) };
      s = updatePatient(s, appt.patientId, (p) => {
        if (status === 'Completed') return addTimeline({ ...p, status: 'Returned' }, 'Returned to care — visit completed', 'visit', action.date);
        if (status === 'Missed') return addTimeline({ ...p, status: 'Overdue', gapType: p.gapType === 'Pending Lab' ? p.gapType : 'Missed Appointment' }, 'Appointment missed', 'overdue', action.date);
        if (status === 'Confirmed') return addTimeline({ ...p, status: 'Confirmed', dueDate: action.date }, 'Appointment confirmed by doctor', 'appointment');
        if (moved || status === 'Rescheduled') return addTimeline({ ...p, status: 'Rescheduled', dueDate: action.date }, 'Rescheduled by doctor', 'appointment');
        return p;
      });
      return s;
    }

    case 'ACK_ALERT':
      return { ...state, alerts: state.alerts.map((a) => (a.id === action.id ? { ...a, ack: true } : a)) };

    case 'RESET':
      return makeSeed();

    default:
      return state;
  }
}

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, load);
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      /* ignore */
    }
  }, [state]);

  const notify = useCallback((text, tone = 'green') => {
    const id = uid('t');
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const value = useMemo(() => ({ state, dispatch, notify, toasts }), [state, notify, toasts]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  return useContext(Ctx);
}

export function usePatient(id) {
  const { state } = useApp();
  return state.patients.find((p) => p.id === id);
}

export const OPEN_STATUSES = ['Due', 'Overdue'];
