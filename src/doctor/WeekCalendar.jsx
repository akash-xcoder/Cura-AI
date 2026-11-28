import { Btn, Select } from '../components/ui';
import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { addDays, todayISO, startOfWeek, parseISO, toISO, fmtHour, fullName, TIME_SLOTS } from '../lib/utils';

const HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17];
const HOUR_PX = 72;
const STATUSES = ['Scheduled', 'Confirmed', 'Rescheduled', 'Completed', 'Missed', 'Cancelled'];

export default function WeekCalendar({ doctor }) {
  const { state, dispatch, notify } = useApp();
  const [weekStart, setWeekStart] = useState(startOfWeek(workWeekAnchor()));
  const [month, setMonth] = useState(() => {
    const d = parseISO(todayISO());
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [edit, setEdit] = useState(null); // { appt, x, y }
  const [book, setBook] = useState(null); // { date, start, x, y }
  const today = todayISO();

  const days = Array.from({ length: 6 }, (_, i) => addDays(weekStart, i));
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
  const weekLabel = `${parseISO(days[0]).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – ${parseISO(days[5]).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;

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
    const start = Math.min(Math.max(9 + Math.floor(((e.clientY - col.top) / HOUR_PX) * 2) / 2, 9), 16.5);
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

          <div className="week-scroll">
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
                  <span key={h} style={{ top: (h - 9) * HOUR_PX }}>
                    {fmtHour(h).replace(':00', '')}
                  </span>
                ))}
              </div>
              {days.map((d) => (
                <div key={d} className={`wg-col ${d === today ? 'today' : ''}`} style={{ height: (HOURS.length - 1) * HOUR_PX }} onClick={(e) => openBook(e, d)} title="Click an empty slot to book a patient">
                  {HOURS.slice(0, -1).map((h) => (
                    <span key={h} className="wg-line" style={{ top: (h - 9) * HOUR_PX }} />
                  ))}
                  {layoutDay(appts.filter((a) => a.date === d && a.status !== 'Cancelled' && a.start >= 9 && a.start < 17)).map(({ a, lane, lanes }) => {
                      const p = patientsById[a.patientId];
                      return (
                        <button
                          key={a.id}
                          className={`appt st-${a.status}`}
                          style={{
                            top: (a.start - 9) * HOUR_PX + 2,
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
  const slots = TIME_SLOTS.includes(book.start) ? TIME_SLOTS : [...TIME_SLOTS, book.start].sort((a, b) => a - b);

  return (
    <>
      <div className="pop-backdrop" onClick={onClose} />
      <div className="popover" style={{ left: book.x, top: book.y }} role="dialog" aria-label="Book appointment">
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
            <label className="field">
              <span>Time</span>
              <Select value={start} onChange={(e) => setStart(Number(e.target.value))}>
                {slots.map((s) => (
                  <option key={s} value={s}>
                    {fmtHour(s)}
                  </option>
                ))}
              </Select>
            </label>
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
  const slots = TIME_SLOTS.includes(appt.start) ? TIME_SLOTS : [...TIME_SLOTS, appt.start].sort((a, b) => a - b);

  return (
    <>
      <div className="pop-backdrop" onClick={onClose} />
      <div className="popover" style={{ left: edit.x, top: edit.y }} role="dialog" aria-label="Edit appointment">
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
        <label className="field">
          <span>Time</span>
          <Select value={start} onChange={(e) => setStart(Number(e.target.value))}>
            {slots.map((s) => (
              <option key={s} value={s}>
                {fmtHour(s)}
              </option>
            ))}
          </Select>
        </label>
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

// The calendar shows Monday to Saturday; on a Sunday, "this week" means the coming week
function workWeekAnchor() {
  const t = todayISO();
  return new Date(`${t}T00:00`).getDay() === 0 ? addDays(t, 1) : t;
}
