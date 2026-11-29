import './follow-up-calendar.css';
import { useMemo, useState } from 'react';
import { CalendarDays, CalendarClock, ChevronLeft, ChevronRight, Check, Clock3 } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { useCare } from '../CareTeam';
import { PageHeader, SectionCard, SectionIcon, EmptyState, Select } from '../../components/kit';
import { Btn, Avatar, GapTag, StatusPill } from '../../components/ui';
import { allDoctors } from '../../lib/doctors';
import { todayISO, toISO, addDays, parseISO, fmtDate, fmtLongDate, fmtHour, startOfWeek, fullName } from '../../lib/utils';

const BACK_IN_CARE = ['Returned', 'Confirmed', 'Resolved', 'Rescheduled'];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MAX_CHIPS = 3;

const LEGEND = [
  { tone: 'amber', label: 'Care gap due' },
  { tone: 'red', label: 'Overdue care gap or missed visit' },
  { tone: 'blue', label: 'Appointment booked' },
  { tone: 'green', label: 'Visit completed' },
];

const monthStart = (iso) => `${iso.slice(0, 7)}-01`;
const shiftMonth = (iso, n) => {
  const d = parseISO(iso);
  d.setMonth(d.getMonth() + n);
  return toISO(d);
};
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// "2 care gaps due, 1 appointment" for screen readers and the card header
function summarise(gaps, appts) {
  const parts = [];
  if (gaps > 0) parts.push(plural(gaps, 'care gap due', 'care gaps due'));
  if (appts > 0) parts.push(plural(appts, 'appointment', 'appointments'));
  return parts.join(', ');
}

function FilterChip({ pressed, onClick, children }) {
  return (
    <button type="button" className="fuc-chip" aria-pressed={pressed} onClick={onClick}>
      <span className="fuc-chip-box" aria-hidden="true">
        {pressed && <Check size={11} strokeWidth={3} />}
      </span>
      {children}
    </button>
  );
}

export default function FollowUpCalendar() {
  const { state } = useApp();
  const care = useCare();
  const today = todayISO();

  const [month, setMonth] = useState(() => monthStart(todayISO()));
  const [selected, setSelected] = useState(() => todayISO());
  const [doctor, setDoctor] = useState('');
  const [showGaps, setShowGaps] = useState(true);
  const [showAppts, setShowAppts] = useState(true);
  const [overdueOnly, setOverdueOnly] = useState(false);

  // Every care-gap due date and every booked visit, before filters
  const allEvents = useMemo(() => {
    const byId = Object.fromEntries(state.patients.map((p) => [p.id, p]));
    const gaps = state.patients
      .filter((p) => p.dueDate && !BACK_IN_CARE.includes(p.status))
      .map((p) => ({ kind: 'gap', key: `g-${p.id}`, date: p.dueDate, p, tone: p.status === 'Overdue' ? 'red' : 'amber', label: 'due' }));
    const appts = state.appts
      .filter((a) => a.status !== 'Cancelled' && a.date && byId[a.patientId])
      .map((a) => ({
        kind: 'appt',
        key: `a-${a.id}`,
        date: a.date,
        p: byId[a.patientId],
        a,
        tone: a.status === 'Completed' ? 'green' : a.status === 'Missed' ? 'red' : 'blue',
        label: fmtHour(a.start),
      }));
    // Within a day: care gaps first (overdue on top), then visits by time
    gaps.sort((x, y) => Number(y.p.status === 'Overdue') - Number(x.p.status === 'Overdue') || fullName(x.p).localeCompare(fullName(y.p)));
    appts.sort((x, y) => x.a.start - y.a.start);
    return [...gaps, ...appts];
  }, [state.patients, state.appts]);

  const byDay = useMemo(() => {
    const map = new Map();
    for (const e of allEvents) {
      if (e.kind === 'gap' && !showGaps) continue;
      if (e.kind === 'appt' && !showAppts) continue;
      if (doctor && e.p.doctor !== doctor) continue;
      if (overdueOnly && e.p.status !== 'Overdue') continue;
      if (!map.has(e.date)) map.set(e.date, []);
      map.get(e.date).push(e);
    }
    return map;
  }, [allEvents, doctor, showGaps, showAppts, overdueOnly]);

  // Six full weeks starting on the Monday on or before the 1st
  const gridStart = startOfWeek(month);
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const monthKey = month.slice(0, 7);
  const monthLabel = fmtDate(month, { month: 'long', year: 'numeric' });

  let monthGaps = 0;
  let monthAppts = 0;
  byDay.forEach((list, date) => {
    if (date.slice(0, 7) !== monthKey) return;
    for (const e of list) {
      if (e.kind === 'gap') monthGaps += 1;
      else monthAppts += 1;
    }
  });
  const monthSummary = summarise(monthGaps, monthAppts);

  const dayEvents = byDay.get(selected) || [];
  const dayGaps = dayEvents.filter((e) => e.kind === 'gap');
  const dayAppts = dayEvents.filter((e) => e.kind === 'appt');
  const hiddenOnDay = allEvents.filter((e) => e.date === selected).length - dayEvents.length;

  const pick = (d) => {
    setSelected(d);
    if (d.slice(0, 7) !== monthKey) setMonth(monthStart(d));
  };
  const goToday = () => {
    setMonth(monthStart(today));
    setSelected(today);
  };
  const clearFilters = () => {
    setDoctor('');
    setShowGaps(true);
    setShowAppts(true);
    setOverdueOnly(false);
  };

  const renderRow = (e) => {
    const { p } = e;
    return (
      <li key={e.key}>
        <button className="queue-who" onClick={() => care.openDetail(p.id)}>
          <Avatar p={p} size={32} />
          <span>
            <b>{fullName(p)}</b>
            <small className="muted">{p.doctor}</small>
          </span>
        </button>
        <div className="fuc-row-meta">
          {e.kind === 'gap' ? (
            <GapTag gap={p.gapType} />
          ) : (
            <span className="fuc-appt">
              <Clock3 size={13} aria-hidden="true" />
              {e.a.type}, {fmtHour(e.a.start)}
            </span>
          )}
          <StatusPill status={e.kind === 'gap' ? p.status : e.a.status} />
        </div>
        {(e.kind === 'gap' || p.status === 'Overdue') && (
          <div className="row-actions">
            {e.kind === 'gap' && (
              <Btn variant="wa" size="sm" onClick={() => care.openWhatsApp(p.id)}>
                WhatsApp
              </Btn>
            )}
            {p.status === 'Overdue' && (
              <Btn variant="primary" size="sm" onClick={() => care.openCall(p.id)}>
                AI call
              </Btn>
            )}
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="page">
      <PageHeader
        title="Follow-up calendar"
        description="When care gaps fall due and when visits are booked, across all doctors."
        actions={
          <>
            <span className="fuc-month" aria-live="polite">
              {monthLabel}
            </span>
            <Btn variant="ghost" aria-label="Previous month" title="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}>
              <ChevronLeft size={15} />
            </Btn>
            <Btn variant="ghost" onClick={goToday}>
              Today
            </Btn>
            <Btn variant="ghost" aria-label="Next month" title="Next month" onClick={() => setMonth(shiftMonth(month, 1))}>
              <ChevronRight size={15} />
            </Btn>
          </>
        }
      />

      <div className="fuc-filters">
        <Select value={doctor} onChange={(e) => setDoctor(e.target.value)} aria-label="Doctor" className="fuc-doctor">
          <option value="">All doctors</option>
          {allDoctors(state).map((d) => (
            <option key={d.name} value={d.name}>
              {d.name}
            </option>
          ))}
        </Select>
        <div className="fuc-chips" role="group" aria-label="What to show">
          <FilterChip pressed={showGaps} onClick={() => setShowGaps((v) => !v)}>
            Care gaps due
          </FilterChip>
          <FilterChip pressed={showAppts} onClick={() => setShowAppts((v) => !v)}>
            Appointments
          </FilterChip>
          <FilterChip pressed={overdueOnly} onClick={() => setOverdueOnly((v) => !v)}>
            Overdue only
          </FilterChip>
        </div>
      </div>

      <div className="fuc-layout">
        <SectionCard
          title="Month view"
          description={monthSummary ? `${monthSummary} in ${monthLabel}` : `Nothing to show in ${monthLabel}`}
          icon={<SectionIcon icon={CalendarDays} />}
          flush
        >
          <div className="fuc-gridwrap">
            <div className="fuc-weekdays" aria-hidden="true">
              {WEEKDAYS.map((w) => (
                <span key={w}>{w}</span>
              ))}
            </div>
            <div className="fuc-grid">
              {days.map((d) => {
                const events = byDay.get(d) || [];
                const gaps = events.filter((e) => e.kind === 'gap').length;
                const extra = events.length - MAX_CHIPS;
                const isToday = d === today;
                const cls = ['fuc-day', d.slice(0, 7) !== monthKey && 'fuc-out', isToday && 'fuc-today', d === selected && 'fuc-selected'].filter(Boolean).join(' ');
                return (
                  <button
                    key={d}
                    type="button"
                    className={cls}
                    aria-pressed={d === selected}
                    aria-current={isToday ? 'date' : undefined}
                    aria-label={`${fmtLongDate(d)}${isToday ? ', today' : ''}: ${summarise(gaps, events.length - gaps) || 'nothing to show'}`}
                    onClick={() => pick(d)}
                  >
                    <span className="fuc-daynum">{Number(d.slice(8))}</span>
                    {events.length > 0 && (
                      <span className="fuc-events">
                        {events.slice(0, MAX_CHIPS).map((e) => (
                          <span key={e.key} className={`fuc-ev fuc-${e.tone}`} title={`${fullName(e.p)}, ${e.kind === 'gap' ? `${e.p.gapType} due` : `${e.a.type} at ${e.label}`}`}>
                            <span className="fuc-ev-name">{e.p.firstName}</span>
                            <span className="fuc-ev-meta">{e.label}</span>
                          </span>
                        ))}
                        {extra > 0 && (
                          <span className="fuc-more">
                            +{extra}
                            <span className="fuc-more-word"> more</span>
                          </span>
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          <ul className="fuc-legend" aria-label="What the colours mean">
            {LEGEND.map((l) => (
              <li key={l.tone}>
                <i className={`fuc-dot fuc-${l.tone}`} aria-hidden="true" />
                {l.label}
              </li>
            ))}
          </ul>
        </SectionCard>

        <SectionCard
          title="Day details"
          description={`${fmtDate(selected, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}${selected === today ? ' (today)' : ''}`}
          icon={<SectionIcon icon={CalendarClock} />}
          flush
        >
          {dayEvents.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="Nothing on this day"
              description={
                hiddenOnDay > 0
                  ? `${plural(hiddenOnDay, 'item is', 'items are')} hidden by the filters above.`
                  : 'No care gaps fall due and no visits are booked.'
              }
              action={
                hiddenOnDay > 0 ? (
                  <Btn variant="ghost" size="sm" onClick={clearFilters}>
                    Clear filters
                  </Btn>
                ) : undefined
              }
            />
          ) : (
            <>
              {dayGaps.length > 0 && (
                <>
                  <h3 className="fuc-group">
                    Care gaps due <span>{dayGaps.length}</span>
                  </h3>
                  <ul className="queue queue-pad fuc-list">{dayGaps.map(renderRow)}</ul>
                </>
              )}
              {dayAppts.length > 0 && (
                <>
                  <h3 className="fuc-group">
                    Appointments <span>{dayAppts.length}</span>
                  </h3>
                  <ul className="queue queue-pad fuc-list">{dayAppts.map(renderRow)}</ul>
                </>
              )}
            </>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
