import { useEffect, useState } from 'react';
import {
  HeartPulse, Activity, Pill, Check, Bot, PhoneIncoming, PhoneCall, CalendarDays, Clock,
  Stethoscope, CalendarClock, ChevronDown, ChevronLeft, ChevronRight, Siren, MapPin, Globe,
  Maximize2,
} from 'lucide-react';
import { RiWhatsappFill } from '@remixicon/react';
import { Modal, Select } from '../components/ui';
import { useApp } from '../store/AppContext';
import { useAuth } from '../auth/AuthProvider';
import { allDoctors } from '../lib/doctors';
import { patientMeds, medPhoto } from '../lib/medicines';
import { patientVitals, adherence } from '../lib/vitals';
import { reminderStatus, callAt, fmtTime, REMINDER_LABEL } from '../lib/reminders';
import { fullName, fmtLongDate, fmtHour, todayISO, addDays, fmtDate, daysOverdue, TIME_SLOTS } from '../lib/utils';
import TimePicker from './TimePicker';
import { PatientEmergency, EmergencyCard } from '../components/UrgentCall';
import './patient.css';

export default function PatientView({ userMenu }) {
  const { state, dispatch, notify } = useApp();
  const { user } = useAuth();
  // A signed-in patient whose name matches a record sees their own dashboard by default.
  // Worked out on every render so it still lands once the Supabase data arrives.
  const own = ownPatient(user, state.patients);
  const [pid, setPid] = useState(null); // null = not picked yet, follow the default
  const p = state.patients.find((x) => x.id === pid) || own || state.patients[0];
  const [sheet, setSheet] = useState(false);
  const [photo, setPhoto] = useState(null); // medicine whose photo is open
  if (!p) {
    // A patient login with no linked record gets no rows from the database (row-level security)
    return (
      <div className="pd pd-empty-state">
        <div className="pd-empty-top">{userMenu}</div>
        <div className="pd-empty-card">
          <h1>Your patient record isn't linked yet</h1>
          <p>
            You're signed in, but {state.settings.clinicName} hasn't connected a patient record to this account yet. Ask the clinic's care team to link
            it, then refresh this page.
          </p>
          <button type="button" className="pd-empty-btn" onClick={() => window.location.reload()}>
            Refresh
          </button>
        </div>
      </div>
    );
  }

  const today = todayISO();
  const upcoming = state.appts
    .filter((a) => a.patientId === p.id && a.date >= today && !['Completed', 'Missed', 'Cancelled'].includes(a.status))
    .sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  const next = upcoming[0];
  const isOverdue = p.status === 'Overdue' && p.gapType !== 'Pending Lab';
  const labPending = p.gapType === 'Pending Lab' && !p.labUploaded;
  const urgent = p.call?.redFlag && !p.reviewed;
  const lastWa = [...p.whatsapp.log].reverse().find((m) => m.from === 'clinic');
  const doctor = allDoctors(state).find((d) => d.name === p.doctor);
  const meds = patientMeds(p); // the doctor's prescription, or the condition's usual list until one is set
  // Ticks live on the patient record (synced, visible to doctors), one list per day so they reset daily
  const takenToday = new Set(p.medsTaken?.[today] || []);
  const takenCount = meds.filter((m) => takenToday.has(m.name)).length;
  // Readings come from the doctor (recorded at visits); medicines taken from the patient's own ticks
  const readings = patientVitals(p);
  const hrList = readings.filter((r) => r.hr).map((r) => r.hr);
  const bpList = readings.filter((r) => r.sys);
  const lastBp = bpList.at(-1);
  const lastHrDate = readings.filter((r) => r.hr).at(-1)?.date;
  const taken = adherence(p, meds, 7, today);
  const todo = [isOverdue, labPending, next && next.status !== 'Confirmed', meds.length > takenCount].filter(Boolean).length;

  const confirm = () => {
    dispatch({ type: 'CONFIRM_VISIT', id: p.id, source: 'patient app' });
    notify('Visit confirmed. Your doctor has been updated.');
  };
  const requestCallback = () => {
    dispatch({ type: 'REQUEST_CALLBACK', id: p.id });
    notify('Call back requested. The care team has been told.');
  };
  const toggleMed = (name) => dispatch({ type: 'TOGGLE_MED_TAKEN', id: p.id, name, date: today });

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

        <PatientEmergency p={p} />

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
            {hrList.length > 1 ? <Sparkline values={hrList} /> : <div className="pd-stat-space" />}
            {hrList.length ? (
              <p className="pd-num">
                <CountUp value={hrList.at(-1)} /> <small>BPM</small>
              </p>
            ) : (
              <p className="pd-stat-empty">Your doctor will add this at your visit</p>
            )}
            {lastHrDate && <small className="pd-stat-when">Recorded by {p.doctor}, {fmtDate(lastHrDate)}</small>}
          </article>

          <article className="pd-card pd-stat">
            <div className="pd-stat-top">
              <span>Blood pressure</span>
              <i className="pd-ico pd-ico-red"><Activity size={17} /></i>
            </div>
            {bpList.length ? (
              <div className="pd-bars" aria-hidden="true">
                {bpList.slice(-14).map((r, i) => (
                  <span key={i} style={{ height: `${Math.min(100, Math.max(18, ((r.sys - 100) / 70) * 100))}%`, animationDelay: `${i * 45}ms` }} className={r.sys >= 140 ? 'hi' : ''} title={`${r.sys}/${r.dia} on ${fmtDate(r.date)}`} />
                ))}
              </div>
            ) : (
              <div className="pd-stat-space" />
            )}
            {lastBp ? (
              <p className="pd-num">
                <CountUp value={lastBp.sys} />/<CountUp value={lastBp.dia} /> <small>mmHg</small>
              </p>
            ) : (
              <p className="pd-stat-empty">Your doctor will add this at your visit</p>
            )}
            {lastBp && <small className="pd-stat-when">Recorded by {p.doctor}, {fmtDate(lastBp.date)}</small>}
          </article>

          <article className="pd-card pd-stat">
            <div className="pd-stat-top">
              <span>Medicines taken</span>
              <i className="pd-ico pd-ico-blue"><Pill size={17} /></i>
            </div>
            <div className="pd-progress" role="progressbar" aria-valuenow={taken.pct} aria-valuemin={0} aria-valuemax={100}>
              <i className="pd-grow" style={{ width: `${taken.pct}%` }} />
            </div>
            {meds.length ? (
              <p className="pd-num">
                <CountUp value={taken.pct} />% <small>{taken.taken}/{taken.total} doses</small>
              </p>
            ) : (
              <p className="pd-stat-empty">No medicines prescribed yet</p>
            )}
            {meds.length > 0 && <small className="pd-stat-when">Last 7 days, from the medicines you tick off</small>}
          </article>

          <EmergencyCard p={p} />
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
                <p>{Array.isArray(p.medicines) ? `Prescribed by ${p.doctor}. ` : ''}Tap a medicine once you have taken today’s dose.</p>
              </div>
              <span className="pd-count">
                {takenCount}/{meds.length} today
              </span>
            </div>
            <div className="pd-med-grid">
              {meds.length === 0 && <p className="pd-med-empty">No medicines yet. {p.doctor} will add them after your visit.</p>}
              {meds.map((m, i) => {
                const on = takenToday.has(m.name);
                return (
                  <div key={`${m.name}-${i}`} className="pd-med-wrap">
                  <button className={`pd-med ${on ? 'on' : ''}`} onClick={() => toggleMed(m.name)} aria-pressed={on}>
                    <span className="pd-med-top">
                      {medPhoto(m) ? (
                        <span className="pd-med-photo">
                          <img src={medPhoto(m)} alt="" loading="lazy" />
                        </span>
                      ) : (
                        <span className={`pd-med-ico pd-tint-${i % 6}`}>
                          <Pill size={22} />
                        </span>
                      )}
                      <span className="pd-med-n">{on ? <Check size={14} /> : String(i + 1).padStart(2, '0')}</span>
                    </span>
                    <b>{m.name}</b>
                    <small>{m.dose}</small>
                  </button>
                  {medPhoto(m) && (
                    <button type="button" className="pd-med-zoom" onClick={() => setPhoto({ ...m, photo: medPhoto(m) })} aria-label={`See the photo of ${m.name}`} title="See photo">
                      <Maximize2 size={13} />
                    </button>
                  )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {photo && (
        <Modal open onClose={() => setPhoto(null)} title={photo.name} width={520}>
          <img className="pd-photo-big" src={photo.photo} alt={`${photo.name} strip or box`} />
          <p className="pd-photo-dose">{photo.dose}</p>
        </Modal>
      )}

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
                {next && reminderStatus(next) && (
                  <span>
                    <i><PhoneCall size={15} /></i>
                    {next.reminder?.outcome || (reminderStatus(next) === 'scheduled' ? `AI reminder call at ${fmtTime(callAt(next))}` : REMINDER_LABEL[reminderStatus(next)])}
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
// The patient record for a signed-in patient, matched on full name (case and spacing ignored)
function ownPatient(user, patients) {
  const meta = user?.user_metadata;
  if (meta?.role !== 'patient') return null;
  const linked = patients.find((x) => x.userId === user.id); // record created at sign up
  if (linked) return linked;
  const norm = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
  const name = norm(meta.full_name);
  return (name && patients.find((x) => norm(fullName(x)) === name)) || null;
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

// Every doctor uses the same cut-out photo (public/doctors/doctor.webp); if it fails to load, the initials badge shows
function DoctorPhoto({ name, small }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className={small ? 'pd-initials pd-initials-sm' : 'pd-initials'}>{initials(name)}</span>;
  return <img className={small ? 'pd-photo pd-photo-sm' : 'pd-photo'} src="/doctors/doctor.webp" alt={name} onError={() => setFailed(true)} />;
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
  // Today is bookable too (handy for testing), even on a Sunday; other Sundays the clinic is shut
  const today = todayISO();
  const first = today;
  const last = addDays(today, 45);
  const isOpenDay = (d) => d >= first && d <= last && (d === today || new Date(`${d}T00:00`).getDay() !== 0);
  const nowH = new Date().getHours() + new Date().getMinutes() / 60;
  const isPast = (h) => date === today && h <= nowH; // times already gone today
  const firstOpen = Array.from({ length: 7 }, (_, i) => addDays(first, i)).find(isOpenDay);
  const [date, setDate] = useState(firstOpen);
  const [month, setMonth] = useState(() => {
    const d = new Date(`${firstOpen}T00:00`);
    return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  });
  const [slot, setSlot] = useState(null);
  const [exact, setExact] = useState(''); // "HH:MM" typed into the exact-time field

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
  const free = TIME_SLOTS.filter((s) => !isPast(s) && !busy.some((a) => s >= a.start && s < a.start + (a.duration || 0.5)));

  // Any time to the minute, as fractional hours (10:15 -> 10.25), checked against clinic hours
  // (a 30 min visit starting 9:00 AM to 4:30 PM) and the doctor's existing bookings
  const VISIT = 0.5;
  const exactHours = /^\d{2}:\d{2}$/.test(exact) ? Number(exact.slice(0, 2)) + Number(exact.slice(3)) / 60 : null;
  const exactError =
    exactHours == null
      ? ''
      : exactHours < 9 || exactHours > 16.5
        ? 'The clinic takes visits from 9:00 AM to 4:30 PM.'
        : isPast(exactHours)
          ? 'That time has already passed today. Pick a later time.'
          : busy.some((a) => exactHours < a.start + (a.duration || VISIT) && a.start < exactHours + VISIT)
            ? `${p.doctor} is busy then. Try another time.`
            : '';
  useEffect(() => {
    if (exactHours != null && !exactError) setSlot(exactHours);
    else if (exact) setSlot(null);
  }, [exact, exactError]); // eslint-disable-line react-hooks/exhaustive-deps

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
                    setExact('');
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
          <div className="bk-exact">
            <label htmlFor="bk-exact-time">Pick an exact time</label>
            <div className="bk-exact-row">
              <TimePicker
                id="bk-exact-time"
                value={exact}
                onChange={setExact}
                invalid={!!exactError}
              />
              {exactHours != null && !exactError && (
                <button type="button" className="bk-exact-go confirm" onClick={book}>Confirm</button>
              )}
            </div>
            {exactError && <small className="bk-exact-err">{exactError}</small>}
            <span className="bk-exact-or">or choose a slot</span>
          </div>
          <div className="bk-slot-list" key={date}>
            {free.length === 0 && <p className="bk-empty">No free times on this day. Try another date.</p>}
            {free.map((s) =>
              slot === s ? (
                <div key={s} className="bk-split">
                  <span>{fmtHour(s)}</span>
                  <button onClick={book}>Confirm</button>
                </div>
              ) : (
                <button key={s} className="bk-slot" onClick={() => { setSlot(s); setExact(''); }}>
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
