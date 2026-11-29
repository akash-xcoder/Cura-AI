import './patient-progress.css';
import { useState } from 'react';
import { Users, MessageCircle, CalendarCheck, HeartPulse, PhoneCall, Search, Check, Minus, Route, ListChecks, CircleCheck, SearchX, UserPlus } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { useCare } from '../CareTeam';
import { allDoctors } from '../../lib/doctors';
import { PageHeader, SectionCard, SectionIcon, StatCard, EmptyState, Select } from '../../components/kit';
import { Btn, Avatar } from '../../components/ui';
import { fullName, daysOverdue, fmtDate, todayISO } from '../../lib/utils';

const STEPS = ['Care gap found', 'Reminder sent', 'Patient replied', 'Visit booked', 'Back in care'];
const REPLIED = ['Confirmed', 'Reschedule requested', 'Report received'];
const BOOKED = ['Confirmed', 'Rescheduled', 'Returned', 'Resolved'];
const BACK = ['Returned', 'Resolved'];
const OPEN_APPT = ['Scheduled', 'Confirmed', 'Rescheduled'];

// Where one patient stands on the five-step outreach journey.
function journey(p) {
  const repliedOnWhatsApp = REPLIED.includes(p.whatsapp.status);
  const byCall = !repliedOnWhatsApp && Boolean(p.call);
  const done = [true, p.whatsapp.status !== 'Not sent', repliedOnWhatsApp || byCall, BOOKED.includes(p.status), BACK.includes(p.status)];
  return {
    done,
    byCall,
    stage: done.lastIndexOf(true), // the current stage is the last completed step
    steps: done.filter(Boolean).length,
    stuck: p.status === 'Overdue',
    back: done[4],
    labels: STEPS.map((s, i) => (i === 2 && byCall ? 'Reached by AI call' : s)),
  };
}

// The next step in words, and which button can perform it.
function nextStep(p, j) {
  if (j.back) return { text: 'Done', action: 'open' };
  if (j.done[3]) return { text: 'Wait for the visit', action: 'open' };
  if (p.call?.redFlag && !p.reviewed) return { text: 'Ask the doctor to review the red flag', action: 'open' };
  if (!j.done[1] && !j.done[2]) return { text: 'Send a WhatsApp reminder', action: 'whatsapp' };
  if (j.stuck) return p.call ? { text: 'Follow up on the AI call', action: 'open' } : { text: 'Trigger an AI call', action: 'call' };
  if (!j.done[2]) return { text: 'Wait for the patient’s reply', action: 'open' };
  return { text: 'Book the visit', action: 'open' };
}

function hint(p, j, visit) {
  const d = daysOverdue(p);
  if (j.back) return p.status === 'Resolved' ? 'Care gap closed' : 'Returned to care';
  if (j.stuck) return d > 0 ? `${d} day${d === 1 ? '' : 's'} overdue` : 'Marked overdue';
  if (j.done[3]) return !visit ? 'Visit booked' : visit === todayISO() ? 'Visit today' : `Visit on ${fmtDate(visit)}`;
  if (d === 0) return 'Due today';
  return d < 0 ? `Due ${fmtDate(p.dueDate)}` : `Was due ${fmtDate(p.dueDate)}`;
}

const TABS = [
  { id: 'all', label: 'All', test: () => true },
  { id: 'stuck', label: 'Stuck', test: (r) => r.j.stuck },
  { id: 'progress', label: 'In progress', test: (r) => !r.j.stuck && !r.j.back },
  { id: 'back', label: 'Back in care', test: (r) => r.j.back },
];

const EMPTY = {
  all: { title: 'No patients to show', description: 'Patients appear here as soon as a care gap is tracked.' },
  stuck: { title: 'No one is stuck', description: 'Overdue patients appear here until a visit is booked.' },
  progress: { title: 'No one is in progress', description: 'Patients who are being reminded or have a visit booked appear here.' },
  back: { title: 'No one is back in care yet', description: 'Patients appear here once their visit is done or their report is received.' },
};

function Stepper({ j, name }) {
  return (
    <ol className={`prg-steps${j.stuck ? ' prg-stuck' : ''}`} aria-label={`${name}: step ${j.stage + 1} of 5, ${j.labels[j.stage]}${j.stuck ? ', stuck' : ''}`}>
      {j.labels.map((label, i) => {
        const kind = i === j.stage ? 'current' : i > j.stage ? 'todo' : j.done[i] ? 'done' : 'skipped';
        const note = kind === 'current' ? (j.stuck ? 'stuck here' : 'current step') : kind === 'done' ? 'done' : kind === 'skipped' ? 'skipped' : 'not yet';
        return (
          <li key={label} className={`prg-step prg-${kind}`} title={`${label}: ${note}`} aria-current={kind === 'current' ? 'step' : undefined}>
            <span className="prg-dot" aria-hidden="true">
              {kind === 'current' && j.stuck ? <b>!</b> : kind === 'skipped' ? <Minus size={11} strokeWidth={3} /> : kind !== 'todo' ? <Check size={11} strokeWidth={3} /> : null}
            </span>
            <span className="prg-step-label">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

export default function PatientProgress() {
  const { state } = useApp();
  const care = useCare();
  const [tab, setTab] = useState('all');
  const [query, setQuery] = useState('');
  const [doctor, setDoctor] = useState('');

  const rows = state.patients.map((p) => ({ p, j: journey(p) }));
  const total = rows.length;
  const count = (test) => rows.filter(test).length;
  const share = (n) => `${Math.round((n / Math.max(total, 1)) * 100)}%`;

  const reminded = count((r) => r.j.done[1]);
  const replied = count((r) => r.j.done[2]);
  const byCall = count((r) => r.j.byCall);
  const booked = count((r) => r.j.done[3]);
  const back = count((r) => r.j.back);
  const stuck = count((r) => r.j.stuck);

  const funnel = [
    { label: STEPS[0], n: total, note: 'Every tracked care gap' },
    { label: STEPS[1], n: reminded, note: `${total - reminded} still to remind` },
    { label: STEPS[2], n: replied, note: `${byCall} reached by AI call` },
    { label: STEPS[3], n: booked, note: `${booked - back} waiting for the visit` },
    { label: STEPS[4], n: back, note: 'Visit done or report received' },
  ];

  // Each patient's next open appointment, for the "Visit on" line
  const today = todayISO();
  const visits = {};
  state.appts.forEach((a) => {
    if (OPEN_APPT.includes(a.status) && a.date >= today && (!visits[a.patientId] || a.date < visits[a.patientId])) visits[a.patientId] = a.date;
  });

  const q = query.trim().toLowerCase();
  const filtered = q !== '' || doctor !== '';
  const pool = rows.filter((r) => (!doctor || r.p.doctor === doctor) && (!q || `${fullName(r.p)} ${r.p.condition}`.toLowerCase().includes(q)));
  const active = TABS.find((t) => t.id === tab) || TABS[0];
  // Stuck patients first, then whoever has completed the fewest steps
  const shown = pool
    .filter(active.test)
    .sort((a, b) => Number(b.j.stuck) - Number(a.j.stuck) || a.j.steps - b.j.steps || daysOverdue(b.p) - daysOverdue(a.p) || fullName(a.p).localeCompare(fullName(b.p)));

  const clearFilters = () => {
    setQuery('');
    setDoctor('');
  };

  return (
    <div className="page">
      <PageHeader
        title="Patient progress"
        description="How far each patient has moved through the outreach journey, from care gap found to back in care."
        actions={
          <Btn variant="ghost" onClick={() => care.goTo('directory')}>
            <MessageCircle size={15} /> Contact patients
          </Btn>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Patients tracked" value={total} icon={Users} tone={stuck > 0 ? 'error' : 'neutral'} delta={stuck} description="stuck and overdue" />
        <StatCard label="Reminded" value={reminded} icon={MessageCircle} delta={share(reminded)} description="of all patients" />
        <StatCard label="Visit booked" value={booked} icon={CalendarCheck} delta={share(booked)} description="of all patients" />
        <StatCard label="Back in care" value={back} icon={HeartPulse} tone="success" delta={share(back)} description="of all patients" />
      </div>

      <SectionCard title="Outreach journey" description="How many patients have completed each step" icon={<SectionIcon icon={Route} />} flush>
        <div className="prg-funnel-wrap">
          <ol className="prg-funnel">
            {funnel.map((f, i) => (
              <li key={f.label}>
                <div className="prg-funnel-top">
                  <span className="prg-funnel-n" aria-hidden="true">
                    {i + 1}
                  </span>
                  <span className="prg-funnel-label">{f.label}</span>
                </div>
                <div className="prg-funnel-num">
                  <b>{f.n}</b>
                  <small>{share(f.n)} of patients</small>
                </div>
                <div className="prg-funnel-bar" aria-hidden="true">
                  <i style={{ width: `${(f.n / Math.max(total, 1)) * 100}%` }} />
                </div>
                <small className="prg-funnel-note">{f.note}</small>
              </li>
            ))}
          </ol>
        </div>
      </SectionCard>

      <SectionCard
        className="prg-card"
        title="Where each patient is"
        description="Stuck patients first, then those with the fewest steps done"
        icon={<SectionIcon icon={ListChecks} />}
        flush
      >
        <div className="tabs" role="tablist" aria-label="Filter patients by progress">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
              {t.label} <span>{pool.filter(t.test).length}</span>
            </button>
          ))}
        </div>

        <div className="prg-toolbar">
          <label className="search prg-search">
            <Search size={16} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name or condition" aria-label="Search patients by name or condition" />
          </label>
          <Select className="w-[190px]" value={doctor} onChange={(e) => setDoctor(e.target.value)} aria-label="Filter by doctor">
            <option value="">All doctors</option>
            {allDoctors(state).map((d) => (
              <option key={d.name} value={d.name}>
                {d.name}
              </option>
            ))}
          </Select>
          <span className="prg-count">
            {shown.length} of {total} patient{total === 1 ? '' : 's'}
          </span>
        </div>

        {shown.length === 0 ? (
          total === 0 ? (
            <EmptyState
              icon={Users}
              title="No patients yet"
              description="Register a patient to start tracking their journey."
              action={
                <Btn variant="primary" onClick={() => care.goTo('register')}>
                  <UserPlus size={15} /> Register patient
                </Btn>
              }
            />
          ) : filtered ? (
            <EmptyState
              icon={SearchX}
              title="No patients match"
              description="Try a different name, condition or doctor."
              action={
                <Btn variant="ghost" onClick={clearFilters}>
                  Clear search and doctor
                </Btn>
              }
            />
          ) : (
            <EmptyState icon={CircleCheck} title={EMPTY[active.id].title} description={EMPTY[active.id].description} />
          )
        ) : (
          <div className="prg-list-wrap">
            <div className="prg-head" aria-hidden="true">
              <span>Patient</span>
              <span>Journey</span>
              <span>Next step</span>
              <span />
            </div>
            <ul className="prg-list">
              {shown.map(({ p, j }) => {
                const next = nextStep(p, j);
                return (
                  <li key={p.id} className="prg-row">
                    <button className="queue-who prg-who" onClick={() => care.openDetail(p.id)}>
                      <Avatar p={p} size={32} />
                      <span>
                        <b>{fullName(p)}</b>
                        <small className="muted">{p.condition}</small>
                      </span>
                    </button>

                    <Stepper j={j} name={fullName(p)} />

                    <div className="prg-next">
                      <span className="prg-next-cap">Next step</span>
                      <b>{next.text}</b>
                      <small className={j.stuck ? 'text-red' : 'muted'}>{hint(p, j, visits[p.id])}</small>
                    </div>

                    <div className="prg-act">
                      {next.action === 'whatsapp' ? (
                        <Btn variant="wa" size="sm" className="prg-btn" onClick={() => care.openWhatsApp(p.id)}>
                          <MessageCircle size={13} /> Send WhatsApp
                        </Btn>
                      ) : next.action === 'call' ? (
                        <Btn variant="primary" size="sm" className="prg-btn" onClick={() => care.openCall(p.id)}>
                          <PhoneCall size={13} /> AI call
                        </Btn>
                      ) : (
                        <Btn variant="ghost" size="sm" className="prg-btn" onClick={() => care.openDetail(p.id)}>
                          Open patient
                        </Btn>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
