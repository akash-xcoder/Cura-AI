import './no-show-followups.css';
import { useMemo, useState } from 'react';
import { Search, SearchX, UserX, MessageCircleOff, UserCheck, CalendarX, CalendarPlus, MessageCircle, PhoneCall, UserRound, CircleCheck } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { useVisitCalls } from '../../lib/visitCalls';
import { useCare } from '../CareTeam';
import { PageHeader, StatCard, EmptyState, Select } from '../../components/kit';
import { Btn, Avatar, RiskBadge, StatusPill, WhatsAppPill, CallPill, Modal } from '../../components/ui';
import { DOCTORS } from '../../data/seed';
import { todayISO, addDays, daysBetween, fmtDate, fmtHour, fullName, TIME_SLOTS } from '../../lib/utils';

const WON_BACK = ['Returned', 'Confirmed', 'Resolved', 'Rescheduled'];
const BOOKED = ['Scheduled', 'Confirmed', 'Rescheduled'];
const CLOSED = ['Completed', 'Missed', 'Cancelled'];
const isActive = (a) => !CLOSED.includes(a.status);

const soonest = (a, b) => a.date.localeCompare(b.date) || a.start - b.start;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function agoText(n) {
  if (n <= 0) return 'Today';
  if (n === 1) return 'Yesterday';
  return `${n} days ago`;
}

// Date of the last missed visit. Missed appointments come first, then the due
// date. A new booking moves the due date forward, so when it is in the future
// the original due date is read from the patient's history instead.
function lastMissedDate(p, missed, today) {
  if (missed.length > 0) return missed.reduce((latest, a) => (a.date > latest ? a.date : latest), missed[0].date);
  if (p.dueDate && p.dueDate <= today) return p.dueDate;
  const past = (p.timeline || []).filter((t) => (t.kind === 'due' || t.kind === 'overdue') && t.date && t.date <= today).map((t) => t.date);
  return past.length > 0 ? past.reduce((latest, d) => (d > latest ? d : latest), past[0]) : null;
}

// Open rows first, longest wait at the top. Won-back rows follow, most recent miss first.
function byWait(a, b) {
  if (a.wonBack !== b.wonBack) return a.wonBack ? 1 : -1;
  if ((a.days === null) !== (b.days === null)) return a.days === null ? 1 : -1;
  if (a.days !== b.days) return a.wonBack ? a.days - b.days : b.days - a.days;
  return a.name.localeCompare(b.name);
}

const TABS = {
  Open: (r) => !r.wonBack,
  'Not contacted': (r) => r.notContacted,
  'Won back': (r) => r.wonBack,
  All: () => true,
};

const EMPTY = {
  Open: { icon: CircleCheck, title: 'No open no-shows', description: 'Everyone who missed a visit has come back or has a new visit booked.' },
  'Not contacted': { icon: CircleCheck, title: 'Everyone has been contacted', description: 'Each open no-show has had a WhatsApp reminder or an AI call.' },
  'Won back': { icon: UserCheck, title: 'No one won back yet', description: 'Patients move here once they confirm, rebook or return for a visit.' },
  All: { icon: CalendarX, title: 'No missed visits', description: 'Patients who miss a booked visit show up here.' },
};

export default function NoShowFollowups() {
  const { state, dispatch, notify } = useApp();
  const { callForVisit } = useVisitCalls(); // AI call 2 min before each visit
  const care = useCare();
  const [tab, setTab] = useState('Open');
  const [q, setQ] = useState('');
  const [doctor, setDoctor] = useState('');
  const [rebooking, setRebooking] = useState(false);
  const [form, setForm] = useState({ id: '', date: '', start: String(TIME_SLOTS[0]) });

  const today = todayISO();
  const weekAgo = addDays(today, -7);

  // Clinic doctors first, then anyone else a patient has been assigned to
  const doctors = useMemo(
    () => [...new Set([...DOCTORS.map((d) => d.name), ...state.patients.map((p) => p.doctor)])].filter(Boolean),
    [state.patients],
  );

  // One entry per patient who has missed a booked visit
  const all = useMemo(() => {
    const apptsFor = {};
    state.appts.forEach((a) => {
      if (!apptsFor[a.patientId]) apptsFor[a.patientId] = [];
      apptsFor[a.patientId].push(a);
    });
    return state.patients
      .map((p) => {
        const appts = apptsFor[p.id] || [];
        const missed = appts.filter((a) => a.status === 'Missed');
        if (missed.length === 0 && p.gapType !== 'Missed Appointment') return null;
        const missedOn = lastMissedDate(p, missed, today);
        const wonBack = WON_BACK.includes(p.status);
        const waStatus = p.whatsapp?.status || 'Not sent';
        return {
          p,
          name: fullName(p),
          missedOn,
          // The gap type alone means at least one visit was missed
          missedCount: Math.max(missed.length, 1),
          days: missedOn ? Math.max(daysBetween(missedOn, today), 0) : null,
          wonBack,
          waStatus,
          notContacted: !wonBack && waStatus === 'Not sent' && !p.call,
          reason: p.call?.reason || '',
          next: appts.filter((a) => a.date >= today && BOOKED.includes(a.status)).sort(soonest)[0] || null,
        };
      })
      .filter(Boolean);
  }, [state.patients, state.appts, today]);

  const scoped = all.filter((r) => !doctor || r.p.doctor === doctor);
  const open = scoped.filter((r) => !r.wonBack);
  const notContacted = open.filter((r) => r.notContacted);
  const wonBack = scoped.filter((r) => r.wonBack);
  const wonPct = Math.round((wonBack.length / Math.max(scoped.length, 1)) * 100);
  const longestWait = open.reduce((max, r) => Math.max(max, r.days ?? 0), 0);

  const doctorOf = Object.fromEntries(state.patients.map((p) => [p.id, p.doctor]));
  const recentMissed = state.appts.filter(
    (a) => a.status === 'Missed' && a.date >= weekAgo && a.date <= today && a.patientId in doctorOf && (!doctor || doctorOf[a.patientId] === doctor),
  ).length;

  const term = q.trim().toLowerCase();
  const filtered = Boolean(term || doctor);
  const rows = scoped
    .filter(TABS[tab])
    .filter((r) => !term || `${r.name} ${r.p.condition || ''}`.toLowerCase().includes(term))
    .sort(byWait);

  // ---- Rebook ----
  const target = all.find((r) => r.p.id === form.id) || null;
  const start = Number(form.start);
  const dateOk = Boolean(form.date) && form.date >= today;
  // The store moves the patient's existing upcoming booking instead of adding a second one
  const existing = target ? state.appts.find((a) => a.patientId === target.p.id && isActive(a) && a.date >= today) : null;
  const moves = existing && !(existing.date === form.date && existing.start === start) ? existing : null;
  // Another active appointment with the same doctor in the same slot
  const clash =
    target &&
    dateOk &&
    state.appts.some(
      (a) => a.id !== existing?.id && isActive(a) && a.date === form.date && start < a.start + (a.duration || 0.5) && a.start < start + 0.5 && doctorOf[a.patientId] === target.p.doctor,
    );

  const openRebook = (r) => {
    const asked = r.p.call?.preferredDate;
    setForm({ id: r.p.id, date: asked && asked >= today ? asked : addDays(today, 1), start: String(TIME_SLOTS[0]) });
    setRebooking(true);
  };
  const closeRebook = () => setRebooking(false);
  const patch = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const rebook = (e) => {
    e.preventDefault();
    if (!target || !dateOk) return;
    dispatch({ type: 'RESCHEDULE', id: target.p.id, date: form.date, start, source: 'care team' });
    notify(`${target.name} rebooked for ${fmtDate(form.date)}, ${fmtHour(start)}`);
    callForVisit(target.p.id, form.date, start);
    setRebooking(false);
  };

  const clearFilters = () => {
    setQ('');
    setDoctor('');
  };

  const empty = EMPTY[tab];
  const asked = target?.p.call?.preferredDate;

  return (
    <div className="page">
      <PageHeader
        title="No-show follow-ups"
        description="Patients who missed a booked visit and have not come back yet, so the desk can win them back."
        actions={
          <Select value={doctor} onChange={(e) => setDoctor(e.target.value)} aria-label="Filter by doctor" className="w-[190px]">
            <option value="">All doctors</option>
            {doctors.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Open no-shows"
          value={open.length}
          icon={UserX}
          tone={open.length > 0 ? 'error' : 'neutral'}
          delta={longestWait > 0 ? plural(longestWait, 'day') : undefined}
          description={longestWait > 0 ? 'longest wait' : open.length > 0 ? 'Missed a visit, not back yet' : 'No one is waiting'}
          onClick={() => setTab('Open')}
        />
        <StatCard
          label="Not contacted yet"
          value={notContacted.length}
          icon={MessageCircleOff}
          tone={notContacted.length > 0 ? 'warning' : 'neutral'}
          description="No WhatsApp reminder or AI call"
          onClick={() => setTab('Not contacted')}
        />
        <StatCard
          label="Won back"
          value={wonBack.length}
          icon={UserCheck}
          tone="success"
          delta={`${wonPct}%`}
          description="of all no-shows"
          onClick={() => setTab('Won back')}
        />
        <StatCard label="Missed in the last 7 days" value={recentMissed} icon={CalendarX} description={`Missed visits since ${fmtDate(weekAgo)}`} />
      </div>

      <div className="card table-card">
        <div className="tabs" role="tablist">
          {Object.keys(TABS).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
              {t} <span>{scoped.filter(TABS[t]).length}</span>
            </button>
          ))}
        </div>

        <div className="toolbar toolbar-row">
          <label className="search">
            <Search size={16} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or condition" aria-label="Search no-shows" />
          </label>
        </div>

        {rows.length === 0 ? (
          <div className="nsf-empty">
            {filtered ? (
              <EmptyState
                icon={SearchX}
                title="No patients match"
                description={doctor && !term ? `Nothing in this list for ${doctor}.` : 'Try a different search or doctor.'}
                action={
                  <Btn variant="ghost" onClick={clearFilters}>
                    Clear filters
                  </Btn>
                }
              />
            ) : (
              <EmptyState icon={empty.icon} title={empty.title} description={empty.description} />
            )}
          </div>
        ) : (
          <div className="nsf-wrap">
            <div className="nsf-cols" aria-hidden="true">
              <span>Patient</span>
              <span>Last missed</span>
              <span>Contact</span>
              <span>Next visit</span>
              <span>Risk</span>
              <span />
            </div>
            <ul className="nsf-list">
              {rows.map((r) => {
                const { p, name, next } = r;
                return (
                  <li key={p.id} className="nsf-row">
                    <div className="nsf-head">
                      <button type="button" className="nsf-who" onClick={() => care.openDetail(p.id)}>
                        <Avatar p={p} size={36} />
                        <span>
                          <b>{name}</b>
                          <small>{p.condition}</small>
                          <small>{p.doctor}</small>
                        </span>
                      </button>
                      <div className="nsf-risk">{p.risk && <RiskBadge risk={p.risk} />}</div>
                    </div>

                    <div className="nsf-facts">
                      <div className="nsf-missed">
                        <b>{r.missedOn ? `Missed on ${fmtDate(r.missedOn)}` : 'Missed a visit'}</b>
                        <small>{r.missedOn ? agoText(r.days) : 'Date not recorded'}</small>
                        {r.missedCount > 1 && <small className="nsf-repeat">Missed {r.missedCount} visits</small>}
                      </div>

                      <div className="nsf-contact">
                        <span className="nsf-line">
                          <span className="nsf-key">WhatsApp</span>
                          <WhatsAppPill status={r.waStatus} plain />
                        </span>
                        <span className="nsf-line">
                          <span className="nsf-key">AI call</span>
                          <CallPill call={p.call} plain />
                        </span>
                        {r.reason && <span className="nsf-reason">Reason: {r.reason}</span>}
                      </div>

                      <div className="nsf-next">
                        {next ? (
                          <>
                            <b>Visit on {fmtDate(next.date)}</b>
                            <small>
                              {fmtHour(next.start)}
                              {next.date === today && ', today'}
                            </small>
                          </>
                        ) : (
                          <span className="nsf-none">No visit booked</span>
                        )}
                      </div>
                    </div>

                    <div className="nsf-actions">
                      {r.wonBack ? (
                        <>
                          <StatusPill status={p.status} />
                          <Btn variant="ghost" size="sm" onClick={() => care.openDetail(p.id)}>
                            <UserRound size={13} /> Open patient
                          </Btn>
                        </>
                      ) : (
                        <>
                          <Btn variant="wa" size="sm" onClick={() => care.openWhatsApp(p.id)}>
                            <MessageCircle size={13} /> WhatsApp
                          </Btn>
                          {p.status === 'Overdue' && (
                            <Btn variant="primary" size="sm" onClick={() => care.openCall(p.id)}>
                              <PhoneCall size={13} /> AI call
                            </Btn>
                          )}
                          <Btn variant="ghost" size="sm" onClick={() => openRebook(r)}>
                            <CalendarPlus size={13} /> Rebook
                          </Btn>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <footer className="table-foot">
          <span>
            Showing {rows.length} of {plural(scoped.length, 'patient')} with a missed visit
          </span>
        </footer>
      </div>

      <Modal
        open={rebooking}
        onClose={closeRebook}
        title="Rebook visit"
        width={440}
        footer={
          <>
            <Btn variant="ghost" onClick={closeRebook}>
              Cancel
            </Btn>
            <Btn variant="primary" type="submit" form="nsf-rebook-form" disabled={!target || !dateOk}>
              <CalendarPlus size={15} /> Rebook visit
            </Btn>
          </>
        }
      >
        {target && (
          <form id="nsf-rebook-form" className="nsf-form" onSubmit={rebook}>
            <div className="nsf-form-who nsf-wide">
              <Avatar p={target.p} size={36} />
              <span>
                <b>{target.name}</b>
                <small>
                  {target.missedOn ? `Missed on ${fmtDate(target.missedOn)}` : 'Missed a visit'}, with {target.p.doctor}
                </small>
              </span>
            </div>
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
            {asked && asked >= today && <p className="nsf-hint nsf-wide">On the AI call the patient asked for {fmtDate(asked)}.</p>}
            {moves && (
              <p className="nsf-hint nsf-wide">
                The visit already booked for {fmtDate(moves.date)}, {fmtHour(moves.start)} will move to this slot.
              </p>
            )}
            {clash && (
              <p className="nsf-clash nsf-wide">
                {target.p.doctor} already has an appointment at {fmtHour(start)} on {fmtDate(form.date)}. You can still book this one.
              </p>
            )}
          </form>
        )}
      </Modal>
    </div>
  );
}
