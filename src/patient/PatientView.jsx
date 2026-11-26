import { Btn, Select } from '../components/ui';
import { useRef, useState } from 'react';
import { CalendarCheck, CalendarClock, FlaskConical, AlertCircle, Upload, Check, MessageCircle, Bot, FileText, PhoneIncoming } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { fullName, fmtLongDate, fmtHour, todayISO, addDays, fmtDate, daysOverdue, TIME_SLOTS } from '../lib/utils';

export default function PatientView() {
  const { state, dispatch, notify } = useApp();
  const [pid, setPid] = useState(state.patients[0]?.id);
  const p = state.patients.find((x) => x.id === pid) || state.patients[0];
  const [sheet, setSheet] = useState(null); // 'reschedule'
  const [upload, setUpload] = useState(null); // {name, progress}
  const fileRef = useRef(null);
  if (!p) return null;

  const today = todayISO();
  const upcoming = state.appts
    .filter((a) => a.patientId === p.id && a.date >= today && !['Completed', 'Missed', 'Cancelled'].includes(a.status))
    .sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  const next = upcoming[0];
  const isOverdue = p.status === 'Overdue' && p.gapType !== 'Pending Lab';
  const labPending = p.gapType === 'Pending Lab' && !p.labUploaded;
  const lastWa = [...p.whatsapp.log].reverse().find((m) => m.from === 'clinic');

  const confirm = () => {
    dispatch({ type: 'CONFIRM_VISIT', id: p.id, source: 'patient app' });
    notify('Visit confirmed. Your doctor has been updated.');
  };

  const onFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUpload({ name: file.name, progress: 0 });
    let prog = 0;
    const t = setInterval(() => {
      prog += 20;
      setUpload({ name: file.name, progress: prog });
      if (prog >= 100) {
        clearInterval(t);
        dispatch({ type: 'UPLOAD_LAB', id: p.id, fileName: file.name });
        notify('Report uploaded. Your doctor will review it.');
        setTimeout(() => setUpload(null), 600);
      }
    }, 220);
    e.target.value = '';
  };

  return (
    <div className="patient-stage">
      <div className="patient-picker">
        <label>
          <span className="small muted">Viewing as patient</span>
          <Select
            value={p.id}
            onChange={(e) => {
              setPid(e.target.value);
              setSheet(null);
              setUpload(null);
            }}
          >
            {state.patients.map((x) => (
              <option key={x.id} value={x.id}>
                {fullName(x)}, {x.condition}
              </option>
            ))}
          </Select>
        </label>
        <p className="small muted">Actions here update the care team and doctor dashboards instantly. Switch roles at the top to see them.</p>
      </div>

      <div className="phone">
        <div className="phone-notch" />
        <div className="phone-screen">
          <header className="pv-head">
            <small>Namaste,</small>
            <h2>{p.firstName}</h2>
            <p>
              {p.doctor}'s clinic, {p.condition}
            </p>
          </header>

          <section className="pv-section">
            <h3>Your reminders</h3>

            {isOverdue && (
              <div className="pv-card pv-red">
                <div className="pv-card-top">
                  <AlertCircle size={18} />
                  <b>{p.gapType === 'Missed Appointment' ? 'Missed appointment' : 'Overdue follow-up'}</b>
                </div>
                <p>
                  Your visit was due on {fmtLongDate(p.dueDate)}, {daysOverdue(p)} days ago. Please book a new time so {p.doctor} can review your treatment.
                </p>
                <div className="pv-actions">
                  <Btn variant="primary" onClick={confirm}>
                    <Check size={16} /> Confirm visit
                  </Btn>
                  <Btn variant="outline-blue" onClick={() => setSheet('reschedule')}>
                    <CalendarClock size={16} /> Reschedule
                  </Btn>
                </div>
              </div>
            )}

            {labPending && (
              <div className="pv-card pv-amber">
                <div className="pv-card-top">
                  <FlaskConical size={18} />
                  <b>Pending lab test</b>
                </div>
                <p>
                  {p.pendingLab} {p.dueDate < today ? `was due on ${fmtDate(p.dueDate)}` : `is due on ${fmtDate(p.dueDate)}`}. Upload your report once it’s ready.
                </p>
                {upload ? (
                  <div className="upload-prog">
                    <FileText size={16} />
                    <span>{upload.name}</span>
                    <div className="bar">
                      <i style={{ width: `${upload.progress}%` }} />
                    </div>
                  </div>
                ) : (
                  <div className="pv-actions">
                    <Btn variant="amber" onClick={() => fileRef.current?.click()}>
                      <Upload size={16} /> Upload lab report
                    </Btn>
                  </div>
                )}
                <input ref={fileRef} type="file" accept=".pdf,image/*" hidden onChange={onFile} />
              </div>
            )}

            {p.labUploaded && (
              <div className="pv-card pv-green">
                <div className="pv-card-top">
                  <Check size={18} />
                  <b>Lab report received</b>
                </div>
                <p>
                  {p.labFile} was sent to {p.doctor}. {p.reviewed ? 'Your doctor has reviewed it.' : 'You’ll hear back after review.'}
                </p>
              </div>
            )}

            {next && (
              <div className={`pv-card ${next.status === 'Confirmed' ? 'pv-green' : 'pv-blue'}`}>
                <div className="pv-card-top">
                  <CalendarCheck size={18} />
                  <b>Upcoming appointment</b>
                  <span className="pv-tag">{next.status}</span>
                </div>
                <p>
                  {fmtLongDate(next.date)} at {fmtHour(next.start)}
                  <br />
                  {next.type} with {p.doctor}
                </p>
                <div className="pv-actions">
                  {next.status !== 'Confirmed' && (
                    <Btn variant="primary" onClick={confirm}>
                      <Check size={16} /> Confirm visit
                    </Btn>
                  )}
                  <Btn variant="outline-blue" onClick={() => setSheet('reschedule')}>
                    <CalendarClock size={16} /> Reschedule
                  </Btn>
                </div>
              </div>
            )}

            {!isOverdue && !labPending && !next && !p.labUploaded && (
              <div className="pv-card pv-green">
                <div className="pv-card-top">
                  <Check size={18} />
                  <b>You’re all caught up</b>
                </div>
                <p>No pending visits or tests right now.</p>
              </div>
            )}
          </section>

          <section className="pv-section">
            <h3>Messages from your clinic</h3>
            <div className="pv-msg">
              <MessageCircle size={16} className="wa-icon" />
              <div>
                <b>WhatsApp reminder</b>
                <p>{lastWa ? lastWa.text.split('\n\n')[1] || lastWa.text : 'No WhatsApp reminders yet.'}</p>
                {lastWa && <small>{lastWa.time}</small>}
              </div>
            </div>
            <div className="pv-msg">
              <Bot size={16} className="ai-icon" />
              <div>
                <b>Last check-in call</b>
                <p>{p.call ? plainSummary(p) : 'No check-in calls yet.'}</p>
                {p.call && <small>{fmtLongDate(p.call.at)}</small>}
              </div>
            </div>
          </section>

          <section className="pv-section">
            <h3>Need to talk to us?</h3>
            <div className="pv-card pv-help">
              <p>{p.callbackRequested ? 'We have your request. The care team will call you back today.' : `Ask ${state.settings.clinicName} to call you back about your visit, tests or medicines.`}</p>
              <div className="pv-actions">
                <Btn
                  variant={p.callbackRequested ? 'ghost' : 'primary'}
                  disabled={p.callbackRequested}
                  onClick={() => {
                    dispatch({ type: 'REQUEST_CALLBACK', id: p.id });
                    notify('Call back requested. The care team has been told.');
                  }}
                >
                  {p.callbackRequested ? <Check size={16} /> : <PhoneIncoming size={16} />}
                  {p.callbackRequested ? 'Call back requested' : 'Request a call back'}
                </Btn>
              </div>
              {p.call?.redFlag && !p.reviewed && <p className="pv-urgent">If your symptoms get worse, call 108 or go to the nearest emergency room.</p>}
            </div>
          </section>

          {sheet === 'reschedule' && <RescheduleSheet p={p} onClose={() => setSheet(null)} />}
        </div>
      </div>
    </div>
  );
}

function plainSummary(p) {
  const r = p.call.reason;
  const map = {
    'Forgot / Busy': 'You told us you were busy and agreed to come in.',
    'Transport Issue': 'You mentioned getting to the clinic is hard. We’re finding a slot that works for your family.',
    'Financial Concern': 'You shared concerns about cost. Our care coordinator will call you about support options.',
    'Feeling Better': 'You said you’re feeling better. We’ll check in again soon, please keep taking your medicines.',
    'Pending Labs': `You planned to finish your ${p.pendingLab || 'test'} before visiting.`,
    'Symptoms Worsened': 'You told us your symptoms got worse. Your doctor was alerted right away. If it gets worse, call 108.',
  };
  const date = p.call.preferredDate && !p.call.redFlag ? ` Preferred visit: ${fmtDate(p.call.preferredDate)}.` : '';
  return map[r] + date;
}

function RescheduleSheet({ p, onClose }) {
  const { dispatch, notify } = useApp();
  const days = Array.from({ length: 7 }, (_, i) => addDays(todayISO(), i + 1));
  const [date, setDate] = useState(days[0]);
  const [slot, setSlot] = useState(null);

  return (
    <div className="sheet-wrap" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-label="Choose a new time">
        <span className="sheet-grip" />
        <h3>Choose a new time</h3>
        <div className="day-chips">
          {days.map((d) => (
            <button key={d} className={date === d ? 'on' : ''} onClick={() => setDate(d)}>
              <small>{fmtDate(d, { weekday: 'short' })}</small>
              <b>{fmtDate(d, { day: 'numeric' })}</b>
            </button>
          ))}
        </div>
        <div className="slot-chips">
          {TIME_SLOTS.map((s) => (
            <button key={s} className={slot === s ? 'on' : ''} onClick={() => setSlot(s)}>
              {fmtHour(s)}
            </button>
          ))}
        </div>
        <Btn
          variant="primary" block
          disabled={slot == null}
          onClick={() => {
            dispatch({ type: 'RESCHEDULE', id: p.id, date, start: slot, source: 'patient app' });
            notify(`Request sent for ${fmtDate(date)}, ${fmtHour(slot)}`, 'blue');
            onClose();
          }}
        >
          {slot == null ? 'Pick a time slot' : `Request ${fmtDate(date)}, ${fmtHour(slot)}`}
        </Btn>
        <Btn variant="ghost" block onClick={onClose}>
          Cancel
        </Btn>
      </div>
    </div>
  );
}
