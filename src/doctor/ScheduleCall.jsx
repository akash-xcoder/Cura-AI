import { useEffect, useState } from 'react';
import { PhoneCall, PhoneOff, RefreshCw, Clock } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { Btn } from '../components/ui';
import { fullName, todayISO, fmtDate } from '../lib/utils';
import { scheduleBolnaCall, stopBolnaCall, getBolnaCall, parseTranscript, toExtracted, FINAL } from '../lib/bolna';
import { gapPhrase } from '../lib/callScript';

const LEAD_MINUTES = 2; // the AI calls this many minutes before the time the doctor sets

const pad = (n) => String(n).padStart(2, '0');
const hhmm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const fmt12 = (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
// Default: the next round 5 minutes, at least 5 minutes from now
function defaultTime() {
  const d = new Date(Date.now() + 5 * 60 * 1000);
  d.setMinutes(Math.ceil(d.getMinutes() / 5) * 5, 0, 0);
  return d;
}

const STATUS_LABEL = {
  scheduled: 'Scheduled',
  queued: 'Scheduled',
  initiated: 'Dialling…',
  ringing: 'Ringing…',
  'in-progress': 'On the call',
  'call-disconnected': 'Call ended, processing…',
  completed: 'Call completed',
  'no-answer': 'No answer',
  busy: 'Line busy',
  failed: 'Call failed',
  canceled: 'Cancelled',
  stopped: 'Cancelled',
  error: 'Call failed',
  'balance-low': 'Bolna balance too low',
};

// Doctor schedules a real AI phone call to the patient. Bolna holds the call and dials it
// LEAD_MINUTES before the chosen time, so it happens even if nobody has Cura open.
export default function ScheduleCall({ p }) {
  const { state, dispatch, notify } = useApp();
  const sc = p.scheduledCall;
  const active = sc && !FINAL.includes(sc.status);
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(() => {
    const d = defaultTime();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  });
  const [time, setTime] = useState(() => hhmm(defaultTime()));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const live = state.settings.liveCalls || {};
  const target = new Date(`${date}T${time}`);
  const callAt = new Date(target.getTime() - LEAD_MINUTES * 60 * 1000);
  const tooSoon = !(callAt.getTime() - Date.now() >= 60 * 1000);

  const schedule = async () => {
    setErr('');
    if (Number.isNaN(target.getTime())) return setErr('Pick a date and time');
    if (tooSoon) return setErr(`Pick a time at least ${LEAD_MINUTES + 1} minutes from now`);
    setBusy(true);
    try {
      const r = await scheduleBolnaCall(
        p.phone,
        { patient_name: fullName(p), first_name: p.firstName, doctor: p.doctor, condition: p.condition, overdue_item: gapPhrase(p) },
        callAt,
      );
      dispatch({
        type: 'SCHEDULE_CALL',
        id: p.id,
        call: {
          executionId: r.executionId,
          status: 'scheduled',
          at: target.toISOString(), // time the doctor set
          callAt: callAt.toISOString(), // when Bolna dials
          time: fmt12(target),
          callTime: fmt12(callAt),
          phone: p.phone,
          by: p.doctor,
          logged: false,
        },
      });
      notify(`AI will call ${p.firstName} at ${fmt12(callAt)}`, 'blue');
      setOpen(false);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    setBusy(true);
    try {
      await stopBolnaCall(sc.executionId);
      dispatch({ type: 'CANCEL_SCHEDULED_CALL', id: p.id });
      notify('Scheduled call cancelled');
    } catch (e) {
      notify(e.message, 'red');
    } finally {
      setBusy(false);
    }
  };

  // Check Bolna for the call's progress; a finished call is logged like any other AI call
  const check = async (quiet) => {
    if (!sc?.executionId) return;
    try {
      const exec = await getBolnaCall(sc.executionId);
      if (exec.status !== sc.status) dispatch({ type: 'UPDATE_SCHEDULED_CALL', id: p.id, patch: { status: exec.status, error: exec.error || null } });
      if (FINAL.includes(exec.status) && !sc.logged && exec.status !== 'stopped' && exec.status !== 'canceled') {
        dispatch({ type: 'UPDATE_SCHEDULED_CALL', id: p.id, patch: { logged: true } });
        dispatch({ type: 'COMPLETE_CALL', id: p.id, transcript: parseTranscript(exec.transcript), extracted: toExtracted(exec) });
        notify(`Scheduled call to ${p.firstName}: ${STATUS_LABEL[exec.status] || exec.status}`, exec.status === 'completed' ? 'green' : 'red');
      }
    } catch (e) {
      if (!quiet) notify(e.message, 'red');
    }
  };

  // While this is open and the call time has come, follow the call every few seconds
  useEffect(() => {
    if (!active) return;
    const wait = new Date(sc.callAt).getTime() - Date.now();
    let timer;
    const tick = () => {
      check(true);
      timer = setTimeout(tick, 5000);
    };
    timer = setTimeout(tick, Math.max(wait, 0) + 3000);
    return () => clearTimeout(timer);
  }, [active, sc?.executionId, sc?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  if (sc && (active || !open)) {
    const done = FINAL.includes(sc.status);
    return (
      <div className={`sched-call ${done ? 'sched-done' : ''}`}>
        <div className="sched-call-head">
          <span className="sched-call-icon"><PhoneCall size={16} /></span>
          <div>
            <b>{STATUS_LABEL[sc.status] || sc.status}</b>
            <small className="muted block">
              Visit time {fmtDate(sc.at.slice(0, 10))}, {sc.time}. AI calls {sc.phone} at <b>{sc.callTime}</b>.
            </small>
            {sc.error && <small className="field-err block">{sc.error}</small>}
          </div>
        </div>
        <div className="sched-call-actions">
          {active ? (
            <>
              <Btn variant="ghost" disabled={busy} onClick={() => check(false)}>
                <RefreshCw size={15} /> Check status
              </Btn>
              <Btn variant="ghost" disabled={busy} onClick={cancel}>
                <PhoneOff size={15} /> Cancel call
              </Btn>
            </>
          ) : (
            <Btn variant="ghost" onClick={() => setOpen(true)}>
              <Clock size={15} /> Schedule another
            </Btn>
          )}
        </div>
      </div>
    );
  }

  if (!open) {
    return (
      <Btn variant="ghost" className="sched-call-open" onClick={() => setOpen(true)}>
        <Clock size={16} /> Schedule AI call
      </Btn>
    );
  }

  return (
    <div className="sched-call">
      <div className="resched">
        <label>
          Date
          <input type="date" value={date} min={todayISO()} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label>
          Time
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </label>
      </div>
      <p className="small muted sched-call-note">
        {Number.isNaN(target.getTime()) ? 'Pick a date and time.' : <>The AI will call <b>{p.phone}</b> at <b>{fmt12(callAt)}</b>, {LEAD_MINUTES} minutes before {fmt12(target)}.</>}
      </p>
      {!live.enabled && <p className="small field-err">Live calls are switched off. Turn them on in Care team → Settings first.</p>}
      {err && <p className="small field-err">{err}</p>}
      <div className="resched-actions">
        <Btn variant="ghost" onClick={() => { setOpen(false); setErr(''); }}>Back</Btn>
        <Btn variant="primary" disabled={busy} onClick={schedule}>
          <PhoneCall size={15} /> {busy ? 'Scheduling…' : 'Schedule call'}
        </Btn>
      </div>
    </div>
  );
}
