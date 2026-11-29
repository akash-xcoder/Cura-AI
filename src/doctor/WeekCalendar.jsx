import { Btn, Select } from '../components/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { addDays, todayISO, startOfWeek, parseISO, toISO, fmtHour, fullName } from '../lib/utils';
import TimePicker, { hoursToHHMM, hhmmToHours } from '../patient/TimePicker';
import { useVisitCalls } from '../lib/visitCalls';

// The whole day, 12 AM to 12 AM (visits can be booked at any time, e.g. a late-night demo).
// The grid scrolls; it opens at the current time.
const FIRST_HOUR = 0;
const HOURS = Array.from({ length: 25 }, (_, i) => i);
const HOUR_PX = 72;
const STATUSES = ['Scheduled', 'Confirmed', 'Rescheduled', 'Completed', 'Missed', 'Cancelled'];

export default function WeekCalendar({ doctor }) {
  const { state, dispatch, notify } = useApp();
  const { callForVisit } = useVisitCalls(); // AI call 1 hour before each visit
  const [weekStart, setWeekStart] = useState(startOfWeek(workWeekAnchor()));
  const [month, setMonth] = useState(() => {
    const d = parseISO(todayISO());
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [edit, setEdit] = useState(null); // { appt, x, y }
  const [book, setBook] = useState(null); // { date, start, x, y }
  const today = todayISO();
  const scrollRef = useRef(null);
  // Open the grid an hour before the current time
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = Math.max(0, (new Date().getHours() - 1 - FIRST_HOUR) * HOUR_PX);
  }, [weekStart]);

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)); // Monday to Sunday
  const patientsById = useMemo(() => Object.fromEntries(state.patients.map((p) => [p.id, p])), [state.patients]);
  const appts = state.appts.filter((a) => patientsById[a.patientId]?.doctor === doctor);
  const apptDays = new Set(appts.filter((a) => a.status !== 'Cancelled').map((a) => a.date));

  const goWeek = (iso) => {
    const ws = startOfWeek(iso);
    setWeekStart(ws);
    const d = parseISO(ws);
    setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
  };

  // mini month grid
  const first = toISO(month);
  const gridStart = startOfWeek(first);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const monthLabel = month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const weekLabel = `${parseISO(days[0]).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – ${parseISO(days[6]).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;

  const openEdit = (e, a) => {
    const r = e.currentTarget.getBoundingClientRect();
    const w = 300;
    const x = Math.min(Math.max(12, r.right + 8 + w > window.innerWidth ? r.left - w - 8 : r.right + 8), window.innerWidth - w - 12);
    const y = Math.min(Math.max(12, r.top), window.innerHeight - 340);
    setEdit({ appt: a, x, y });
  };

  // Clicking empty space in a day column starts a booking at the nearest half hour
  const openBook = (e, date) => {
    if (e.target !== e.currentTarget && !e.target.classList.contains('wg-line')) return;
    const col = e.currentTarget.getBoundingClientRect();
    const start = Math.min(Math.max(FIRST_HOUR + Math.floor(((e.clientY - col.top) / HOUR_PX) * 2) / 2, 0), 23.5);
    const w = 300;
    const x = Math.min(Math.max(12, e.clientX + 12 + w > window.innerWidth ? e.clientX - w - 12 : e.clientX + 12), window.innerWidth - w - 12);
    const y = Math.min(Math.max(12, e.clientY - 20), window.innerHeight - 320);
    setBook({ date, start, x, y });
  };
  const myPatients = state.patients.filter((p) => p.doctor === doctor);

  return (
    <article className="card cal-card">
      <div className="cal-layout">
        <aside className="mini-cal">
          <div className="mini-head">
            <button className="icon-btn" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>
              <ChevronLeft size={16} />
            </button>
            <b>{monthLabel}</b>
            <button className="icon-btn" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="mini-grid">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
              <span key={i} className="mini-dow">
                {d}
              </span>
            ))}
            {cells.map((c) => {
              const d = parseISO(c);
              const inMonth = d.getMonth() === month.getMonth();
              const inWeek = c >= weekStart && c <= addDays(weekStart, 6);
              return (
                <button
                  key={c}
                  className={`mini-day ${inMonth ? '' : 'out'} ${inWeek ? 'in-week' : ''} ${c === today ? 'today' : ''}`}
                  onClick={() => goWeek(c)}
                  aria-label={d.toDateString()}
                >
                  {d.getDate()}
                  {apptDays.has(c) && <i />}
                </button>
              );
            })}
          </div>
          <ul className="cal-legend">
            {['Scheduled', 'Confirmed', 'Rescheduled', 'Completed', 'Missed'].map((s) => (
              <li key={s}>
                <span className={`swatch st-${s}`} /> {s}
              </li>
            ))}
          </ul>
        </aside>

        <div className="week">
          <div className="week-bar">
            <h2>Weekly appointments</h2>
            <div className="week-nav">
              <button className="icon-btn" aria-label="Previous week" onClick={() => goWeek(addDays(weekStart, -7))}>
                <ChevronLeft size={16} />
              </button>
              <Btn variant="ghost" size="sm" onClick={() => goWeek(workWeekAnchor())}>
                Today
              </Btn>
              <button className="icon-btn" aria-label="Next week" onClick={() => goWeek(addDays(weekStart, 7))}>
                <ChevronRight size={16} />
              </button>
              <span className="muted small">{weekLabel}</span>
            </div>
          </div>

          <div className="week-scroll" ref={scrollRef}>
            <div className="week-grid" style={{ '--hour': `${HOUR_PX}px` }}>
              <div className="wg-corner" />
              {days.map((d) => {
                const dt = parseISO(d);
                return (
                  <div key={d} className={`wg-dayhead ${d === today ? 'today' : ''}`}>
                    <small>{dt.toLocaleDateString('en-IN', { weekday: 'short' })}</small>
                    <b>{dt.getDate()}</b>
                  </div>
                );
              })}

              <div className="wg-times">
                {HOURS.map((h) => (
                  <span key={h} style={{ top: (h - FIRST_HOUR) * HOUR_PX, transform: h === FIRST_HOUR ? 'none' : undefined }}>
                    {fmtHour(h).replace(':00', '')}
                  </span>
                ))}
              </div>
              {days.map((d) => (
                <div key={d} className={`wg-col ${d === today ? 'today' : ''}`} style={{ height: (HOURS.length - 1) * HOUR_PX }} onClick={(e) => openBook(e, d)} title="Click an empty slot to book a patient">
                  {HOURS.slice(0, -1).map((h) => (
                    <span key={h} className="wg-line" style={{ top: (h - FIRST_HOUR) * HOUR_PX }} />
                  ))}
                  {layoutDay(appts.filter((a) => a.date === d && a.status !== 'Cancelled')).map(({ a, lane, lanes }) => {
                      const p = patientsById[a.patientId];
                      return (
                        <button
                          key={a.id}
                          className={`appt st-${a.status}`}
                          style={{
                            top: (a.start - FIRST_HOUR) * HOUR_PX + 2,
                            height: Math.max(a.duration * HOUR_PX - 4, 26),
                            left: `calc(${(lane / lanes) * 100}% + 3px)`,
                            width: `calc(${100 / lanes}% - 6px)`,
                          }}
                          onClick={(e) => openEdit(e, a)}
                          title={`${fullName(p)}, ${a.type}`}
                        >
                          <b>{fullName(p)}</b>
                          <small>
                            {fmtHour(a.start)} {a.type}
                          </small>
                        </button>
                      );
                    })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {edit && patientsById[edit.appt.patientId] && (
        <EditPopover
          key={edit.appt.id}
          edit={edit}
          patient={patientsById[edit.appt.patientId]}
          onClose={() => setEdit(null)}
          onSave={(vals) => {
            dispatch({ type: 'UPDATE_APPT', apptId: edit.appt.id, ...vals });
            notify(`Appointment updated: ${vals.status}`, 'blue');
            callForVisit(edit.appt.patientId, vals.date, vals.start, vals.status);
            setEdit(null);
            if (vals.date < weekStart || vals.date > addDays(weekStart, 6)) goWeek(vals.date);
          }}
        />
      )}

      {book && (
        <BookPopover
          key={`${book.date}-${book.start}`}
          book={book}
          patients={myPatients}
          onClose={() => setBook(null)}
          onSave={(vals) => {
            dispatch({ type: 'ADD_APPT', ...vals });
            const p = patientsById[vals.patientId];
            notify(`${fullName(p)} booked for ${fmtHour(vals.start)}`, 'blue');
            callForVisit(vals.patientId, vals.date, vals.start);
            setBook(null);
          }}
        />
      )}
    </article>
  );
}

function BookPopover({ book, patients, onClose, onSave }) {
  const [patientId, setPatientId] = useState(patients[0]?.id || '');
  const [start, setStart] = useState(book.start);
  const [apptType, setApptType] = useState('Follow-up');
  const dateLabel = parseISO(book.date).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });

  return (
    <>
      <div className="pop-backdrop pop-side-backdrop" onClick={onClose} />
      <div className="popover pop-side" role="dialog" aria-label="Book appointment">
        <header>
          <div>
            <b>Book appointment</b>
            <small className="muted block">{dateLabel}</small>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </header>
        {patients.length === 0 ? (
          <p className="muted small">This doctor has no patients yet. Register one from the care team view.</p>
        ) : (
          <>
            <label className="field">
              <span>Patient</span>
              <Select value={patientId} onChange={(e) => setPatientId(e.target.value)}>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {fullName(p)}
                  </option>
                ))}
              </Select>
            </label>
            <div className="field">
              <span>Time</span>
              <TimePicker value={hoursToHHMM(start)} onChange={(v) => setStart(hhmmToHours(v))} />
            </div>
            <label className="field">
              <span>Visit type</span>
              <input value={apptType} onChange={(e) => setApptType(e.target.value)} placeholder="Follow-up" />
            </label>
            <div className="pop-actions">
              <Btn variant="ghost" size="sm" onClick={onClose}>
                Cancel
              </Btn>
              <Btn variant="primary" size="sm" disabled={!patientId} onClick={() => onSave({ patientId, date: book.date, start, apptType: apptType.trim() || 'Follow-up' })}>
                Book
              </Btn>
            </div>
          </>
        )}
      </div>
    </>
  );
}

function EditPopover({ edit, patient, onClose, onSave }) {
  const { appt } = edit;
  const [date, setDate] = useState(appt.date);
  const [start, setStart] = useState(appt.start);
  const [status, setStatus] = useState(appt.status);

  return (
    <>
      <div className="pop-backdrop pop-side-backdrop" onClick={onClose} />
      <div className="popover pop-side" role="dialog" aria-label="Edit appointment">
        <header>
          <div>
            <b>{fullName(patient)}</b>
            <small className="muted block">
              {appt.type}, {patient.condition}
            </small>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </header>
        <label className="field">
          <span>Date</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <div className="field">
          <span>Time</span>
          <TimePicker value={hoursToHHMM(start)} onChange={(v) => setStart(hhmmToHours(v))} />
        </div>
        <label className="field">
          <span>Status</span>
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </label>
        <div className="pop-actions">
          <Btn variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Btn>
          <Btn variant="primary" size="sm" onClick={() => onSave({ date, start, status })}>
            Save changes
          </Btn>
        </div>
      </div>
    </>
  );
}

// Places overlapping appointments side by side
function layoutDay(list) {
  const sorted = [...list].sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
  const overlaps = (x, y) => x.start < y.start + y.duration && y.start < x.start + x.duration;
  return sorted.map((a) => {
    const group = sorted.filter((b) => overlaps(a, b));
    return { a, lane: group.indexOf(a), lanes: group.length };
  });
}

// The calendar shows the whole week, Monday to Sunday, so "this week" is the week containing today
function workWeekAnchor() {
  return todayISO();
}
