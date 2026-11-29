import './appointments.css';
import { useMemo, useState } from 'react';
import { Search, SearchX, CalendarPlus, CalendarDays, CalendarClock, CalendarCheck, CalendarX, CircleCheck, UserX, Ban } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { useVisitCalls } from '../../lib/visitCalls';
import { useCare } from '../CareTeam';
import { PageHeader, StatCard, EmptyState, Select } from '../../components/kit';
import { Btn, Avatar, StatusPill, Modal } from '../../components/ui';
import { allDoctors } from '../../lib/doctors';
import { todayISO, addDays, fmtDate, fmtHour, fullName, TIME_SLOTS } from '../../lib/utils';

const CLOSED = ['Completed', 'Missed', 'Cancelled'];
const isActive = (a) => !CLOSED.includes(a.status);

const soonest = (a, b) => a.date.localeCompare(b.date) || a.start - b.start;
const newest = (a, b) => soonest(b, a);

const TABS = {
  Upcoming: { test: (a, today) => a.date >= today && isActive(a), sort: soonest },
  Today: { test: (a, today) => a.date === today, sort: soonest },
  Past: { test: (a, today) => a.date < today || a.status === 'Completed' || a.status === 'Missed', sort: newest },
  All: { test: () => true, sort: newest },
};

const EMPTY = {
  Upcoming: { icon: CalendarClock, title: 'No upcoming appointments', description: 'Book an appointment and it will show up here.', book: true },
  Today: { icon: CalendarDays, title: 'No appointments today', description: 'Appointments booked for today show up here.', book: true },
  Past: { icon: CalendarCheck, title: 'No past appointments', description: 'Completed and missed visits show up here.', book: false },
  All: { icon: CalendarDays, title: 'No appointments yet', description: 'Book the first appointment to get started.', book: true },
};

const WHEN = { weekday: 'short', day: 'numeric', month: 'short' };
const blankForm = () => ({ patientId: '', date: todayISO(), start: String(TIME_SLOTS[0]), apptType: '' });

export default function Appointments() {
  const { state, dispatch, notify } = useApp();
  const { callForVisit, cancelCallFor } = useVisitCalls(); // AI call 1 hour before each visit
  const care = useCare();
  const [tab, setTab] = useState('Upcoming');
  const [q, setQ] = useState('');
  const [doctor, setDoctor] = useState('');
  const [booking, setBooking] = useState(false);
  const [form, setForm] = useState(blankForm);

  const today = todayISO();

  // Each appointment with its patient. The doctor comes from the patient record.
  const all = useMemo(() => {
    const byId = Object.fromEntries(state.patients.map((p) => [p.id, p]));
    return state.appts.map((a) => ({ ...a, patient: byId[a.patientId] })).filter((a) => a.patient);
  }, [state.appts, state.patients]);

  const doctors = useMemo(
    () => [...new Set([...allDoctors(state).map((d) => d.name), ...state.patients.map((p) => p.doctor)])].filter(Boolean),
    [state.patients, state.settings.doctors], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const specialty = Object.fromEntries(allDoctors(state).map((d) => [d.name, d.specialty]));

  const weekAhead = addDays(today, 7);
  const todayList = all.filter((a) => a.date === today);
  const later = all.filter((a) => a.date > today && isActive(a));
  const completed = all.filter((a) => a.status === 'Completed').length;
  const missed = all.filter((a) => a.status === 'Missed').length;

  const term = q.trim().toLowerCase();
  const filtered = Boolean(term || doctor);
  const rows = all
    .filter((a) => TABS[tab].test(a, today))
    .filter((a) => !doctor || a.patient.doctor === doctor)
    .filter((a) => !term || `${fullName(a.patient)} ${a.patient.doctor} ${a.type}`.toLowerCase().includes(term))
    .sort(TABS[tab].sort);

  const setStatus = (a, status, message, tone) => {
    dispatch({ type: 'UPDATE_APPT', apptId: a.id, date: a.date, start: a.start, status });
    notify(message, tone);
    callForVisit(a.patientId, a.date, a.start, status); // cancels the call for a cancelled / missed / completed visit
  };

  const openBooking = () => {
    setForm(blankForm());
    setBooking(true);
  };
  const closeBooking = () => setBooking(false);
  const patch = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const patients = useMemo(() => [...state.patients].sort((a, b) => fullName(a).localeCompare(fullName(b))), [state.patients]);
  const chosen = state.patients.find((p) => p.id === form.patientId);
  const start = Number(form.start);
  const nowH = new Date().getHours() + new Date().getMinutes() / 60;
  const pastTime = form.date === today && start <= nowH; // 9. can't book a time already gone today
  const dateOk = Boolean(form.date) && form.date >= today && !pastTime;
  const canBook = Boolean(chosen) && dateOk;
  // Another active appointment with the same doctor overlapping this 30 min visit
  const clash = chosen && dateOk && all.some((a) => isActive(a) && a.date === form.date && start < a.start + (a.duration || 0.5) && a.start < start + 0.5 && a.patient.doctor === chosen.doctor);

  const book = (e) => {
    e.preventDefault();
    if (!canBook) return;
    dispatch({ type: 'ADD_APPT', patientId: chosen.id, date: form.date, start, apptType: form.apptType.trim() });
    notify(`Appointment booked for ${fullName(chosen)} on ${fmtDate(form.date)}, ${fmtHour(start)}`);
    callForVisit(chosen.id, form.date, start);
    if (tab === 'Past') setTab('Upcoming');
    setBooking(false);
  };

  const bookButton = (
    <Btn variant="primary" onClick={openBooking}>
      <CalendarPlus size={15} /> Book appointment
    </Btn>
  );

  const empty = EMPTY[tab];

  return (
    <div className="page">
      <PageHeader title="Appointments" description="Every appointment across all doctors, with its current status." actions={bookButton} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Today"
          value={todayList.length}
          icon={CalendarDays}
          delta={todayList.filter((a) => a.status === 'Confirmed').length}
          description="confirmed"
          onClick={() => setTab('Today')}
        />
        <StatCard
          label="Upcoming"
          value={later.length}
          icon={CalendarClock}
          delta={later.filter((a) => a.date <= weekAhead).length}
          description="in the next 7 days"
          onClick={() => setTab('Upcoming')}
        />
        <StatCard label="Completed" value={completed} icon={CircleCheck} description="Visits marked as done" />
        <StatCard label="Missed" value={missed} icon={CalendarX} description="Patients who did not come" />
      </div>

      <div className="card table-card">
        <div className="tabs" role="tablist">
          {Object.keys(TABS).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
              {t} <span>{all.filter((a) => TABS[t].test(a, today)).length}</span>
            </button>
          ))}
        </div>

        <div className="toolbar toolbar-row">
          <label className="search">
            <Search size={16} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search patient, doctor or type" aria-label="Search appointments" />
          </label>
          <Select className="w-[190px]" value={doctor} onChange={(e) => setDoctor(e.target.value)} aria-label="Filter by doctor">
            <option value="">All doctors</option>
            {doctors.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>
        </div>

        {rows.length === 0 ? (
          <div className="apt-empty">
            {filtered ? (
              <EmptyState
                icon={SearchX}
                title="No appointments match"
                description="Try a different search or doctor."
                action={
                  <Btn
                    variant="ghost"
                    onClick={() => {
                      setQ('');
                      setDoctor('');
                    }}
                  >
                    Clear filters
                  </Btn>
                }
              />
            ) : (
              <EmptyState icon={empty.icon} title={empty.title} description={empty.description} action={empty.book ? bookButton : undefined} />
            )}
          </div>
        ) : (
          <div className="table-scroll">
            <table className="ptable apt-table">
              <thead>
                <tr>
                  <th>Date and time</th>
                  <th>Patient</th>
                  <th>Doctor</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th className="th-actions apt-th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => {
                  const p = a.patient;
                  const name = fullName(p);
                  const active = isActive(a);
                  const isPast = a.date < today;
                  const isFuture = a.date > today;
                  const canConfirm = !isPast && (a.status === 'Scheduled' || a.status === 'Rescheduled');
                  const canClose = !isFuture && active;
                  const canCancel = isFuture && active;
                  return (
                    <tr key={a.id}>
                      <td>
                        <b>{fmtDate(a.date, WHEN)}</b>
                        <small className="muted block">
                          {fmtHour(a.start)}
                          {a.date === today && ', today'}
                        </small>
                      </td>
                      <td>
                        <button className="who" onClick={() => care.openDetail(p.id)}>
                          <Avatar p={p} size={28} />
                          <span>
                            <b>{name}</b>
                            <small className="muted">{p.condition}</small>
                          </span>
                        </button>
                      </td>
                      <td>
                        {p.doctor}
                        {specialty[p.doctor] && <small className="muted block">{specialty[p.doctor]}</small>}
                      </td>
                      <td>{a.type}</td>
                      <td>
                        <StatusPill status={a.status} />
                        {isPast && active ? (
                          <small className="block apt-warn">Outcome not recorded</small>
                        ) : (
                          a.arrivedAt && <small className="muted block">Checked in {a.arrivedAt}</small>
                        )}
                      </td>
                      <td>
                        <div className="row-actions">
                          {canConfirm && (
                            <button
                              className="icon-btn apt-act apt-act-confirm"
                              title="Confirm"
                              aria-label={`Confirm appointment for ${name}`}
                              onClick={() => setStatus(a, 'Confirmed', `Appointment confirmed for ${name}`)}
                            >
                              <CalendarCheck size={16} />
                            </button>
                          )}
                          {canClose && (
                            <>
                              <button
                                className="icon-btn apt-act apt-act-done"
                                title="Mark completed"
                                aria-label={`Mark appointment for ${name} as completed`}
                                onClick={() => setStatus(a, 'Completed', `Visit completed for ${name}`)}
                              >
                                <CircleCheck size={16} />
                              </button>
                              <button
                                className="icon-btn apt-act apt-act-missed"
                                title="Mark missed"
                                aria-label={`Mark appointment for ${name} as missed`}
                                onClick={() => setStatus(a, 'Missed', `Appointment marked missed for ${name}`, 'red')}
                              >
                                <UserX size={16} />
                              </button>
                            </>
                          )}
                          {canCancel && (
                            <button
                              className="icon-btn apt-act"
                              title="Cancel"
                              aria-label={`Cancel appointment for ${name}`}
                              onClick={() => setStatus(a, 'Cancelled', `Appointment cancelled for ${name}`, 'blue')}
                            >
                              <Ban size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <footer className="table-foot">
          <span>
            Showing {rows.length} of {all.length} appointments
          </span>
        </footer>
      </div>

      <Modal
        open={booking}
        onClose={closeBooking}
        title="Book appointment"
        width={480}
        footer={
          <>
            <Btn variant="ghost" onClick={closeBooking}>
              Cancel
            </Btn>
            <Btn variant="primary" type="submit" form="apt-book-form" disabled={!canBook}>
              <CalendarPlus size={15} /> Book appointment
            </Btn>
          </>
        }
      >
        <form id="apt-book-form" className="apt-form" onSubmit={book}>
          <label className="field apt-wide">
            <span>Patient</span>
            <Select value={form.patientId} onChange={patch('patientId')} aria-label="Patient">
              <option value="">Choose a patient</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {fullName(p)}
                </option>
              ))}
            </Select>
            {chosen && (
              <small className="apt-hint">
                With {chosen.doctor}
                {specialty[chosen.doctor] ? `, ${specialty[chosen.doctor]}` : ''}
              </small>
            )}
          </label>
          <label className="field">
            <span>Date</span>
            <input type="date" min={today} value={form.date} onChange={patch('date')} required />
            {!dateOk && <small className="field-err">Choose today or a later date</small>}
          </label>
          <label className="field">
            <span>Time</span>
            <Select value={form.start} onChange={patch('start')} aria-label="Time">
              {TIME_SLOTS.map((s) => (
                <option key={s} value={String(s)}>
                  {fmtHour(s)}
                </option>
              ))}
            </Select>
          </label>
          <label className="field apt-wide">
            <span>Appointment type</span>
            <input type="text" value={form.apptType} onChange={patch('apptType')} placeholder="Follow-up, lab review, consultation" maxLength={60} />
          </label>
          {clash && (
            <p className="apt-clash apt-wide">
              {chosen.doctor} already has an appointment at {fmtHour(start)} on {fmtDate(form.date)}. You can still book this one.
            </p>
          )}
        </form>
      </Modal>
    </div>
  );
}
