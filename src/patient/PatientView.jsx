import { useEffect, useMemo, useRef, useState } from 'react';
import {
  HeartPulse, Activity, Pill, Upload, Check, Bot, FileText, PhoneIncoming, CalendarDays, Clock,
  Stethoscope, CalendarClock, ChevronDown, ChevronLeft, ChevronRight, Siren, MapPin, Globe,
} from 'lucide-react';
import { RiWhatsappFill } from '@remixicon/react';
import { Modal, Select } from '../components/ui';
import { useApp } from '../store/AppContext';
import { DOCTORS } from '../data/seed';
import { fullName, fmtLongDate, fmtHour, todayISO, addDays, fmtDate, daysOverdue, TIME_SLOTS } from '../lib/utils';
import './patient.css';

export default function PatientView({ userMenu }) {
  const { state, dispatch, notify } = useApp();
  const [pid, setPid] = useState(state.patients[0]?.id);
  const p = state.patients.find((x) => x.id === pid) || state.patients[0];
  const [sheet, setSheet] = useState(false);
  const [upload, setUpload] = useState(null); // { name, progress }
  const [taken, setTaken] = useState({}); // { [patientId]: { [medName]: true } }
  const fileRef = useRef(null);
  const vitals = useMemo(() => (p ? makeVitals(p) : null), [p?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!p) return null;

  const today = todayISO();
  const upcoming = state.appts
    .filter((a) => a.patientId === p.id && a.date >= today && !['Completed', 'Missed', 'Cancelled'].includes(a.status))
    .sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  const next = upcoming[0];
  const isOverdue = p.status === 'Overdue' && p.gapType !== 'Pending Lab';
  const labPending = p.gapType === 'Pending Lab' && !p.labUploaded;
  const urgent = p.call?.redFlag && !p.reviewed;
  const lastWa = [...p.whatsapp.log].reverse().find((m) => m.from === 'clinic');
  const doctor = DOCTORS.find((d) => d.name === p.doctor);
  const meds = medsFor(p.condition);
  const takenNow = taken[p.id] || {};
  const takenCount = meds.filter((m) => takenNow[m.name]).length;
  const todo = [isOverdue, labPending, next && next.status !== 'Confirmed', meds.length > takenCount].filter(Boolean).length;

  const confirm = () => {
    dispatch({ type: 'CONFIRM_VISIT', id: p.id, source: 'patient app' });
    notify('Visit confirmed. Your doctor has been updated.');
  };
  const requestCallback = () => {
    dispatch({ type: 'REQUEST_CALLBACK', id: p.id });
    notify('Call back requested. The care team has been told.');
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
  const toggleMed = (name) => setTaken((t) => ({ ...t, [p.id]: { ...t[p.id], [name]: !t[p.id]?.[name] } }));

  return (
    <div className="pd">
      <div className="pd-main">
        <header className="pd-hello">
          <div>
            <h1>Hello, {p.firstName}</h1>
            <p>
              You have <b>{todo} {todo === 1 ? 'thing' : 'things'}</b> to do today
            </p>
          </div>
          <div className="pd-hello-tools">
          <label className="pd-picker">
            <span>Viewing as</span>
            <Select
              value={p.id}
              aria-label="Viewing as patient"
              onChange={(e) => {
                setPid(e.target.value);
                setSheet(false);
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
          {userMenu}
          </div>
        </header>

        {urgent && (
          <div className="pd-urgent" role="alert">
            <Siren size={18} />
            <p>
              <b>{p.doctor} has been alerted about your symptoms.</b> If they get worse, call 108 or go to the nearest emergency room.
            </p>
          </div>
        )}

        <section className="pd-stats" aria-label="Your health readings" key={p.id}>
          <article className="pd-card pd-stat">
            <div className="pd-stat-top">
              <span>Heart rate</span>
              <i className="pd-ico pd-ico-violet pd-beat"><HeartPulse size={17} /></i>
            </div>
            <Sparkline values={vitals.hr} />
            <p className="pd-num">
              <CountUp value={vitals.hr.at(-1)} /> <small>BPM</small>
            </p>
          </article>

          <article className="pd-card pd-stat">
            <div className="pd-stat-top">
              <span>Blood pressure</span>
              <i className="pd-ico pd-ico-red"><Activity size={17} /></i>
            </div>
            <div className="pd-bars" aria-hidden="true">
              {vitals.sys.map((v, i) => (
                <span key={i} style={{ height: `${Math.max(18, ((v - 100) / 70) * 100)}%`, animationDelay: `${i * 45}ms` }} className={v >= 140 ? 'hi' : ''} />
              ))}
            </div>
            <p className="pd-num">
              <CountUp value={vitals.sys.at(-1)} />/<CountUp value={vitals.dia} /> <small>mmHg</small>
            </p>
          </article>

          <article className="pd-card pd-stat">
            <div className="pd-stat-top">
              <span>Medicines taken</span>
              <i className="pd-ico pd-ico-blue"><Pill size={17} /></i>
            </div>
            <div className="pd-progress" role="progressbar" aria-valuenow={vitals.adherence} aria-valuemin={0} aria-valuemax={100}>
              <i className="pd-grow" style={{ width: `${vitals.adherence}%` }} />
            </div>
            <p className="pd-num">
              <CountUp value={vitals.adherence} />% <small>{Math.round((vitals.adherence / 100) * meds.length * 7)}/{meds.length * 7} doses</small>
            </p>
          </article>

          {labPending ? (
            <article className="pd-card pd-stat pd-widget">
              {upload ? (
                <div className="pd-upload">
                  <FileText size={18} />
                  <span>{upload.name}</span>
                  <div className="pd-progress">
                    <i style={{ width: `${upload.progress}%` }} />
                  </div>
                </div>
              ) : (
                <button className="pd-widget-btn" onClick={() => fileRef.current?.click()}>
                  <span className="pd-round"><Upload size={18} /></span>
                  <b>Upload lab report</b>
                  <small>{p.pendingLab} {p.dueDate < today ? `was due ${fmtDate(p.dueDate)}` : `due ${fmtDate(p.dueDate)}`}</small>
                </button>
              )}
              <input ref={fileRef} type="file" accept=".pdf,image/*" hidden onChange={onFile} />
            </article>
          ) : p.labUploaded ? (
            <article className="pd-card pd-stat pd-widget pd-widget-done">
              <span className="pd-round pd-round-green"><Check size={18} /></span>
              <b>Lab report received</b>
              <small>{p.reviewed ? 'Reviewed by your doctor' : 'Waiting for review'}</small>
            </article>
          ) : (
            <article className={`pd-card pd-stat pd-widget ${p.callbackRequested ? 'pd-widget-done' : ''}`}>
              <button className="pd-widget-btn" onClick={requestCallback} disabled={p.callbackRequested}>
                <span className={`pd-round ${p.callbackRequested ? 'pd-round-green' : ''}`}>{p.callbackRequested ? <Check size={18} /> : <PhoneIncoming size={18} />}</span>
                <b>{p.callbackRequested ? 'Call back requested' : 'Request a call back'}</b>
                <small>{p.callbackRequested ? 'The care team will call today' : 'About visits, tests or medicines'}</small>
              </button>
            </article>
          )}
        </section>

        <div className="pd-lower">
          <section className="pd-card pd-panel pd-messages">
            <div className="pd-panel-head">
              <div>
                <h2>Messages from your clinic</h2>
                <p>Reminders and check-ins from {state.settings.clinicName}.</p>
              </div>
            </div>
            <ul className="pd-list">
              <MessageRow icon={<RiWhatsappFill size={22} />} tone="wa" title="WhatsApp" meta={lastWa?.time} text={lastWa ? lastWa.text.split('\n\n')[1] || lastWa.text : 'No WhatsApp reminders yet.'} />
              <MessageRow icon={<Bot size={18} />} tone="violet" title="Check-in call" meta={p.call ? fmtLongDate(p.call.at) : null} text={p.call ? plainSummary(p) : 'No check-in calls yet.'} />
              <MessageRow
                icon={<Stethoscope size={18} />}
                tone="blue"
                title={p.doctor}
                meta={doctor?.specialty}
                text={p.lastVisit ? `Your last visit was on ${fmtLongDate(p.lastVisit)} for ${p.condition.toLowerCase()}.` : `Your doctor for ${p.condition.toLowerCase()}.`}
              />
            </ul>
          </section>

          <section className="pd-card pd-panel pd-meds">
            <div className="pd-panel-head">
              <div>
                <h2>Your medicines</h2>
                <p>Tap a medicine once you have taken today’s dose.</p>
              </div>
              <span className="pd-count">
                {takenCount}/{meds.length} today
              </span>
            </div>
            <div className="pd-med-grid">
              {meds.map((m, i) => {
                const on = !!takenNow[m.name];
                return (
                  <button key={m.name} className={`pd-med ${on ? 'on' : ''}`} onClick={() => toggleMed(m.name)} aria-pressed={on}>
                    <span className="pd-med-top">
                      <span className={`pd-med-ico pd-tint-${i % 6}`}>
                        <Pill size={22} />
                      </span>
                      <span className="pd-med-n">{on ? <Check size={14} /> : String(i + 1).padStart(2, '0')}</span>
                    </span>
                    <b>{m.name}</b>
                    <small>{m.dose}</small>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      <aside className="pd-visit" aria-label="Your next visit">
        <div className="pd-visit-head">
          <h2>{isOverdue ? 'Visit overdue' : next ? 'Upcoming visit' : 'Your care'}</h2>
          {next && <span className={`pd-status pd-status-${next.status.toLowerCase()}`}>{next.status}</span>}
          {isOverdue && !next && <span className="pd-status pd-status-overdue">{daysOverdue(p)} days late</span>}
        </div>

        <div className="pd-visit-card">
          <div className="pd-doc">
            <div>
              <h3>{p.doctor}</h3>
              <span className="pd-pill">
                <Stethoscope size={14} /> {doctor?.specialty || 'Your doctor'}
              </span>
            </div>
          </div>

          <div className="pd-portrait" aria-hidden="true">
            <span className="pd-blob" />
            <span className="pd-blob pd-blob-2" />
            <DoctorPhoto name={p.doctor} />
          </div>

          <div className="pd-about">
            <h4>{isOverdue ? 'Why this matters' : next ? 'About your visit' : 'All caught up'}</h4>
            <p>
              {isOverdue
                ? `Your ${p.gapType === 'Missed Appointment' ? 'appointment' : 'follow-up'} was due on ${fmtLongDate(p.dueDate)}. Please book a new time so ${p.doctor} can review your treatment.`
                : next
                  ? `${next.type} for your ${p.condition.toLowerCase()}. Bring your previous reports and the medicines you take.`
                  : 'You have no visits waiting right now. We will remind you before the next one.'}
            </p>
            {(next || isOverdue) && (
              <div className="pd-chips">
                <span>
                  <i><CalendarDays size={15} /></i>
                  {next ? `${fmtDate(next.date, { day: 'numeric', month: 'short' })}, ${fmtHour(next.start)}` : `Due ${fmtDate(p.dueDate, { day: 'numeric', month: 'short' })}`}
                </span>
                {next && (
                  <span>
                    <i><Clock size={15} /></i>
                    {Math.round((next.duration || 0.5) * 60)} minutes
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="pd-visit-actions">
            {(isOverdue || (next && next.status !== 'Confirmed')) && (
              <button className="pd-cta" onClick={confirm}>
                <Check size={17} /> Confirm visit
              </button>
            )}
            {(isOverdue || next) && (
              <button className="pd-cta pd-cta-ghost" onClick={() => setSheet(true)}>
                <CalendarClock size={17} /> Reschedule
              </button>
            )}
            {!isOverdue && !next && (
              <button className="pd-cta pd-cta-ghost" onClick={requestCallback} disabled={p.callbackRequested}>
                <PhoneIncoming size={17} /> {p.callbackRequested ? 'Call back requested' : 'Request a call back'}
              </button>
            )}
          </div>
        </div>
      </aside>

      {sheet && <BookingModal p={p} specialty={doctor?.specialty} onClose={() => setSheet(false)} />}
    </div>
  );
}

function MessageRow({ icon, tone, title, meta, text }) {
  const [open, setOpen] = useState(false);
  return (
    <li>
      <button className={`pd-row ${open ? 'open' : ''}`} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className={`pd-row-ico pd-ico-${tone}`}>{icon}</span>
        <span className="pd-row-body">
          <span className="pd-row-title">
            <b>{title}</b>
            {meta && <small>{meta}</small>}
          </span>
          <span className="pd-row-text">{text}</span>
        </span>
        <span className="pd-row-arrow" aria-hidden="true"><ChevronDown size={15} /></span>
      </button>
    </li>
  );
}

function Sparkline({ values }) {
  const w = 220;
  const h = 56;
  const min = Math.min(...values) - 4;
  const max = Math.max(...values) + 4;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - ((v - min) / (max - min)) * h]);
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const cx = (x0 + x1) / 2;
    d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`;
  }
  return (
    <svg className="pd-spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="pd-spark-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--pd-violet)" stopOpacity="0.22" />
          <stop offset="1" stopColor="var(--pd-violet)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L${w},${h} L0,${h} Z`} className="pd-spark-area" fill="url(#pd-spark-fill)" />
      <path d={d} fill="none" stroke="var(--pd-violet)" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// Stable demo readings per patient (same patient, same numbers)
function makeVitals(p) {
  let seed = [...p.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7);
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const cardiac = /angioplasty|heart|atrial|hypertension/i.test(p.condition);
  const hrBase = /atrial/i.test(p.condition) ? 92 : cardiac ? 78 : 72;
  const hr = Array.from({ length: 12 }, () => Math.round(hrBase + (rnd() - 0.5) * (/atrial/i.test(p.condition) ? 18 : 8)));
  const sysBase = cardiac ? 138 : 122;
  const sys = Array.from({ length: 14 }, () => Math.round(sysBase + (rnd() - 0.5) * 22));
  const dia = Math.round(sys.at(-1) * 0.62);
  const adherence = Math.round(p.status === 'Overdue' ? 55 + rnd() * 20 : 78 + rnd() * 20);
  return { hr, sys, dia, adherence };
}

const MEDS = {
  'Post-Angioplasty': [['Aspirin', '75 mg, after breakfast'], ['Clopidogrel', '75 mg, after breakfast'], ['Atorvastatin', '40 mg, at night'], ['Metoprolol', '25 mg, twice a day'], ['Pantoprazole', '40 mg, before breakfast']],
  Hypertension: [['Amlodipine', '5 mg, morning'], ['Telmisartan', '40 mg, morning'], ['Hydrochlorothiazide', '12.5 mg, morning']],
  'COPD with Hypertension': [['Tiotropium inhaler', '1 puff, morning'], ['Salbutamol inhaler', 'When breathless'], ['Amlodipine', '5 mg, morning']],
  'Heart Failure (HFrEF)': [['Sacubitril/Valsartan', '50 mg, twice a day'], ['Bisoprolol', '2.5 mg, morning'], ['Furosemide', '40 mg, morning'], ['Spironolactone', '25 mg, morning'], ['Dapagliflozin', '10 mg, morning']],
  'Atrial Fibrillation': [['Apixaban', '5 mg, twice a day'], ['Metoprolol', '50 mg, twice a day'], ['Atorvastatin', '20 mg, at night']],
  'Type 2 Diabetes': [['Metformin', '500 mg, after meals'], ['Glimepiride', '1 mg, before breakfast'], ['Atorvastatin', '10 mg, at night']],
  'Type 2 Diabetes with CKD': [['Insulin glargine', '14 units, at night'], ['Linagliptin', '5 mg, morning'], ['Telmisartan', '40 mg, morning'], ['Calcium carbonate', '500 mg, with lunch']],
  Hypothyroidism: [['Levothyroxine', '75 mcg, empty stomach'], ['Vitamin D3', '60,000 IU, weekly']],
  'PCOS with Thyroid': [['Levothyroxine', '50 mcg, empty stomach'], ['Metformin', '500 mg, after dinner'], ['Inositol', '2 g, twice a day']],
  prenatal: [['Folic acid', '5 mg, morning'], ['Iron', '100 mg, after lunch'], ['Calcium', '500 mg, twice a day'], ['DHA', '200 mg, after dinner']],
};
function medsFor(condition) {
  const list = MEDS[condition] || (/prenatal/i.test(condition) ? MEDS.prenatal : [['Prescribed medicine', 'As advised']]);
  return list.map(([name, dose]) => ({ name, dose }));
}

function initials(name) {
  return name.replace(/^Dr\.?\s*/i, '').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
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
  return (map[r] || p.call.summary || 'Your check-in call was logged.') + date;
}

// Photos live in public/doctors/<first-last>.jpg; until one is added the initials badge shows instead
function DoctorPhoto({ name, small }) {
  const slug = name.replace(/^Dr\.?\s*/i, '').toLowerCase().replace(/[^a-z]+/g, '-');
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [slug]);
  if (failed) return <span className={small ? 'pd-initials pd-initials-sm' : 'pd-initials'}>{initials(name)}</span>;
  return <img className={small ? 'pd-photo pd-photo-sm' : 'pd-photo'} src={`/doctors/${slug}.jpg`} alt={name} onError={() => setFailed(true)} />;
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Counts up from 0 when the card appears
function CountUp({ value, ms = 900 }) {
  const [n, setN] = useState(() => (reducedMotion() ? value : 0));
  useEffect(() => {
    if (reducedMotion()) {
      setN(value);
      return undefined;
    }
    let raf;
    const t0 = performance.now();
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / ms);
      setN(Math.round(value * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return n;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const longDay = (d) => fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long' });

// Calendly-style picker: visit details, a month calendar, then the free times for the chosen day
function BookingModal({ p, specialty, onClose }) {
  const { state, dispatch, notify } = useApp();
  const first = addDays(todayISO(), 1);
  const last = addDays(todayISO(), 45);
  const isOpenDay = (d) => d >= first && d <= last && new Date(`${d}T00:00`).getDay() !== 0; // clinic shut on Sundays
  const firstOpen = Array.from({ length: 7 }, (_, i) => addDays(first, i)).find(isOpenDay);
  const [date, setDate] = useState(firstOpen);
  const [month, setMonth] = useState(() => {
    const d = new Date(`${firstOpen}T00:00`);
    return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  });
  const [slot, setSlot] = useState(null);

  const m = new Date(month);
  const lead = (m.getDay() + 6) % 7; // Monday-first grid
  const daysInMonth = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => iso(new Date(m.getFullYear(), m.getMonth(), i + 1)))];
  const canPrev = iso(new Date(m.getFullYear(), m.getMonth(), 0)) >= first;
  const canNext = iso(new Date(m.getFullYear(), m.getMonth() + 1, 1)) <= last;
  const shift = (k) => setMonth(new Date(m.getFullYear(), m.getMonth() + k, 1).getTime());

  // Hide times the same doctor already has booked
  const docPatients = new Set(state.patients.filter((x) => x.doctor === p.doctor).map((x) => x.id));
  const busy = state.appts.filter((a) => a.date === date && docPatients.has(a.patientId) && !['Cancelled', 'Missed'].includes(a.status));
  const free = TIME_SLOTS.filter((s) => !busy.some((a) => s >= a.start && s < a.start + (a.duration || 0.5)));

  const book = () => {
    dispatch({ type: 'RESCHEDULE', id: p.id, date, start: slot, source: 'patient app' });
    notify(`Request sent for ${fmtDate(date)}, ${fmtHour(slot)}`, 'blue');
    onClose();
  };

  return (
    <Modal open onClose={onClose} title="Book a new time" width={980}>
      <div className="bk">
        <aside className="bk-info">
          <DoctorPhoto name={p.doctor} small />
          <small>{p.doctor}</small>
          <h3>Follow-up visit</h3>
          <ul>
            <li><Clock size={16} /> 30 min</li>
            <li><MapPin size={16} /> {state.settings.clinicName}</li>
            <li><Stethoscope size={16} /> {specialty || 'Consultation'}, {p.condition}</li>
            {slot != null && (
              <li className="bk-picked"><CalendarDays size={16} /> {fmtHour(slot)}, {longDay(date)}</li>
            )}
          </ul>
        </aside>

        <section className="bk-cal">
          <h4>Select a date and time</h4>
          <div className="bk-month">
            <button onClick={() => shift(-1)} disabled={!canPrev} aria-label="Previous month"><ChevronLeft size={18} /></button>
            <b>{m.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</b>
            <button onClick={() => shift(1)} disabled={!canNext} aria-label="Next month"><ChevronRight size={18} /></button>
          </div>
          <div className="bk-grid">
            {WEEKDAYS.map((w) => <span key={w} className="bk-wd">{w}</span>)}
            {cells.map((d, i) =>
              d ? (
                <button
                  key={d}
                  className={`bk-day ${isOpenDay(d) ? 'open' : ''} ${d === date ? 'on' : ''} ${d === todayISO() ? 'today' : ''}`}
                  disabled={!isOpenDay(d)}
                  onClick={() => {
                    setDate(d);
                    setSlot(null);
                  }}
                  aria-label={longDay(d)}
                  aria-pressed={d === date}
                >
                  {Number(d.slice(8))}
                </button>
              ) : (
                <span key={`x${i}`} />
              ),
            )}
          </div>
          <p className="bk-tz"><Globe size={14} /> India Standard Time (IST)</p>
        </section>

        <section className="bk-slots">
          <h5>{longDay(date)}</h5>
          <div className="bk-slot-list" key={date}>
            {free.length === 0 && <p className="bk-empty">No free times on this day. Try another date.</p>}
            {free.map((s) =>
              slot === s ? (
                <div key={s} className="bk-split">
                  <span>{fmtHour(s)}</span>
                  <button onClick={book}>Confirm</button>
                </div>
              ) : (
                <button key={s} className="bk-slot" onClick={() => setSlot(s)}>
                  {fmtHour(s)}
                </button>
              ),
            )}
          </div>
        </section>
      </div>
    </Modal>
  );
}
