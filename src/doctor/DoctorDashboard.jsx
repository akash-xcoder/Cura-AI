import { useEffect, useState } from 'react';
import { Siren, FlaskConical, Clock3, ChevronRight, CalendarDays, Check, UserX, Pill } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { useVisitCalls } from '../lib/visitCalls';
import { useCallResults } from '../lib/callResults';
import { allDoctors } from '../lib/doctors';
import { Avatar, Empty, Select, Btn, StatusPill } from '../components/ui';
import { PageHeader, SectionCard, SectionIcon, ToneBadge, EmptyState } from '../components/kit';
import { fullName, daysOverdue, todayISO, fmtLongDate, fmtHour } from '../lib/utils';
import WeekCalendar from './WeekCalendar';
import QuickBrief from './QuickBrief';
import MedicinesEditor from './MedicinesEditor';
import { patientMeds } from '../lib/medicines';
import { useAuth } from '../auth/AuthProvider';

const OPEN_APPT = ['Scheduled', 'Confirmed', 'Rescheduled'];

// "Dr. Priya Sharma", "priya sharma" and "Dr Priya  Sharma" all compare equal
const normName = (s) => (s || '').toLowerCase().replace(/^\s*dr\.?\s+/, '').replace(/\s+/g, ' ').trim();

// The doctor whose dashboard to open: the signed-in user if their name matches a doctor, else the first doctor
function doctorForUser(user, DOCTORS) {
  const n = normName(user?.user_metadata?.full_name);
  return (n && DOCTORS.find((d) => normName(d.name) === n)?.name) || DOCTORS[0].name;
}

export default function DoctorDashboard({ openPatient, onPatientOpened }) {
  const { state, dispatch, notify } = useApp();
  const { callForVisit } = useVisitCalls(); // AI call 1 hour before each visit
  useCallResults(); // save finished real AI calls (summary, transcript, recording) onto the patient
  const { user } = useAuth();
  const DOCTORS = allDoctors(state);
  // Defaults to the signed-in doctor; the picker still lets anyone switch to another doctor's view
  const [doctor, setDoctor] = useState(() => doctorForUser(user, DOCTORS));
  // re-pick when the user changes or a just-added doctor's list arrives from the database
  useEffect(() => setDoctor(doctorForUser(user, DOCTORS)), [user?.id, DOCTORS.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const [brief, setBrief] = useState(null);
  const [medsFor, setMedsFor] = useState(null); // patient whose medicines are being edited
  // A patient picked in the search box opens in the quick brief
  useEffect(() => {
    if (!openPatient) return;
    if (state.patients.some((p) => p.id === openPatient)) setBrief(openPatient);
    onPatientOpened?.();
  }, [openPatient]); // eslint-disable-line react-hooks/exhaustive-deps
  const doc = DOCTORS.find((d) => d.name === doctor) || DOCTORS[0];
  const mine = state.patients.filter((p) => p.doctor === doctor);
  const byId = Object.fromEntries(mine.map((p) => [p.id, p]));

  const redFlags = mine.filter((p) => p.call?.redFlag && !p.reviewed);
  const labs = mine.filter((p) => p.gapType === 'Pending Lab' && !p.reviewed);
  const highRisk = mine.filter((p) => p.risk === 'High' && p.status === 'Overdue' && !p.reviewed && !p.call?.redFlag);
  const agenda = state.appts.filter((a) => a.date === todayISO() && byId[a.patientId] && a.status !== 'Cancelled').sort((a, b) => a.start - b.start);
  const todays = agenda.length;
  const left = agenda.filter((a) => OPEN_APPT.includes(a.status)).length;

  const setStatus = (a, status) => {
    dispatch({ type: 'UPDATE_APPT', apptId: a.id, date: a.date, start: a.start, status });
    callForVisit(a.patientId, a.date, a.start, status); // visit done / no-show: cancel its AI call
    const name = fullName(byId[a.patientId]);
    if (status === 'Completed') notify(`Visit with ${name} completed`);
    else notify(`${name} marked as a no-show`, 'red');
  };

  return (
    <div className="page doctor-page">
      <PageHeader
        title={doctor}
        badge={
          redFlags.length > 0 ? (
            <ToneBadge tone="error">
              {redFlags.length} red flag{redFlags.length === 1 ? '' : 's'} to review
            </ToneBadge>
          ) : (
            <ToneBadge tone="success">No red flags</ToneBadge>
          )
        }
        description={`${doc.specialty}, ${fmtLongDate(todayISO())}. ${todays} appointment${todays === 1 ? '' : 's'} today.`}
        actions={
          <Select value={doctor} onChange={(e) => setDoctor(e.target.value)} aria-label="Signed in as" className="w-[200px]">
            {DOCTORS.map((d) => (
              <option key={d.name}>{d.name}</option>
            ))}
          </Select>
        }
      />

      <div className="remind-grid">
        <ReminderCol
          tone="red"
          icon={Siren}
          title="Urgent AI call red flags"
          items={redFlags}
          empty="No urgent escalations."
          line={(p) => p.call.summary}
          onOpen={setBrief}
        />
        <ReminderCol
          tone="amber"
          icon={FlaskConical}
          title="Pending lab reports to review"
          items={labs}
          empty="No lab reports waiting."
          line={(p) => (p.labUploaded ? `${p.pendingLab}: report uploaded, ready to review` : `${p.pendingLab}: awaiting report, ${Math.max(daysOverdue(p), 0)} days`)}
          onOpen={setBrief}
        />
        <ReminderCol
          tone="slate"
          icon={Clock3}
          title="High-risk overdue follow-ups"
          items={highRisk}
          empty="No high-risk patients are overdue."
          line={(p) => `${daysOverdue(p)} days overdue${p.call ? `, ${p.call.reason.toLowerCase()}` : ', not yet called'}`}
          onOpen={setBrief}
        />
      </div>

      <SectionCard
        title="Today's schedule"
        description={todays === 0 ? 'No appointments today' : `${left} of ${todays} still to see`}
        icon={<SectionIcon icon={CalendarDays} />}
        flush
      >
        {agenda.length === 0 ? (
          <EmptyState icon={CalendarDays} title="Nothing booked for today" description="Click an empty slot in the calendar below to book a patient." />
        ) : (
          <ul className="agenda">
            {agenda.map((a) => {
              const p = byId[a.patientId];
              return (
                <li key={a.id}>
                  <span className="agenda-time">{fmtHour(a.start)}</span>
                  <button className="queue-who" onClick={() => setBrief(p.id)}>
                    <Avatar p={p} size={32} />
                    <span>
                      <b>{fullName(p)}</b>
                      <small className="muted">
                        {a.type}, {p.condition}
                      </small>
                    </span>
                  </button>
                  {a.arrivedAt && OPEN_APPT.includes(a.status) && <ToneBadge tone="brand">Waiting at reception</ToneBadge>}
                  <StatusPill status={a.status} />
                  {OPEN_APPT.includes(a.status) && (
                    <div className="row-actions">
                      <Btn variant="primary" size="sm" onClick={() => setStatus(a, 'Completed')}>
                        <Check size={13} /> Visit done
                      </Btn>
                      <Btn variant="ghost" size="sm" onClick={() => setStatus(a, 'Missed')}>
                        <UserX size={13} /> No-show
                      </Btn>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>

      <SectionCard
        title="Prescriptions"
        description="Assign medicines to your patients. They appear in each patient's app."
        icon={<SectionIcon icon={Pill} />}
        flush
      >
        {mine.length === 0 ? (
          <EmptyState icon={Pill} title="No patients yet" description="Patients assigned to you will show here." />
        ) : (
          <ul className="agenda rx-list">
            {mine.map((p) => {
              const prescribed = Array.isArray(p.medicines);
              const meds = patientMeds(p);
              return (
                <li key={p.id}>
                  <button className="queue-who" onClick={() => setMedsFor(p.id)}>
                    <Avatar p={p} size={32} />
                    <span>
                      <b>{fullName(p)}</b>
                      <small className="muted">{p.condition}</small>
                    </span>
                  </button>
                  <span className="rx-meds muted small">
                    {prescribed
                      ? meds.length
                        ? meds.map((m) => m.name).join(', ')
                        : 'No medicines assigned'
                      : `Not prescribed yet${meds.length ? ` (typical: ${meds.map((m) => m.name).join(', ')})` : ''}`}
                  </span>
                  <ToneBadge tone={prescribed ? 'brand' : 'neutral'}>
                    {prescribed ? `${meds.length} medicine${meds.length === 1 ? '' : 's'}` : 'Not set'}
                  </ToneBadge>
                  <div className="row-actions">
                    <Btn variant="ghost" size="sm" onClick={() => setMedsFor(p.id)}>
                      <Pill size={13} /> Manage
                    </Btn>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>

      <WeekCalendar doctor={doctor} />
      {brief && (
        <QuickBrief
          id={brief}
          onClose={() => setBrief(null)}
          onMedicines={(id) => {
            setBrief(null);
            setMedsFor(id);
          }}
        />
      )}
      {medsFor && <MedicinesEditor id={medsFor} onClose={() => setMedsFor(null)} />}
    </div>
  );
}

function ReminderCol({ tone, icon: Icon, title, items, empty, line, onOpen }) {
  return (
    <article className={`card remind remind-${tone}`}>
      <header className="card-head">
        <h2>
          <Icon size={16} /> {title}
        </h2>
        <b className="count-badge">{items.length}</b>
      </header>
      {items.length === 0 && <Empty>{empty}</Empty>}
      <ul>
        {items.map((p) => (
          <li key={p.id}>
            <button onClick={() => onOpen(p.id)}>
              <Avatar p={p} size={32} />
              <span>
                <b>{fullName(p)}</b>
                <small>{line(p)}</small>
              </span>
              <ChevronRight size={16} className="muted" />
            </button>
          </li>
        ))}
      </ul>
    </article>
  );
}
