import './reception.css';
import { useState } from 'react';
import { CalendarCheck, CalendarClock, CalendarDays, Clock3, CircleCheck, UserCheck, UserX, Stethoscope, Armchair, Check } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { useVisitCalls } from '../../lib/visitCalls';
import { useCare } from '../CareTeam';
import { PageHeader, SectionCard, SectionIcon, StatCard, EmptyState, Select } from '../../components/kit';
import { Btn, Avatar, StatusPill } from '../../components/ui';
import { allDoctors } from '../../lib/doctors';
import { todayISO, addDays, fmtDate, fmtLongDate, fmtHour, fullName } from '../../lib/utils';

const NOT_ARRIVED = ['Scheduled', 'Confirmed', 'Rescheduled'];
const CLOSED = ['Completed', 'Missed'];

// arrivedAt is stored as "26 Nov, 9:42 am"; the desk only needs the time part
function arrivalTime(stamp) {
  const parts = String(stamp).split(', ');
  return parts[parts.length - 1];
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export default function Reception() {
  const { state, dispatch, notify } = useApp();
  const { callForVisit, cancelCallFor } = useVisitCalls(); // AI call 1 hour before each visit
  const care = useCare();
  const [doctor, setDoctor] = useState('all');

  const today = todayISO();
  const tomorrow = addDays(today, 1);
  const byId = Object.fromEntries(state.patients.map((p) => [p.id, p]));

  // One day's appointments for the chosen doctor, earliest first
  const dayList = (date) =>
    state.appts
      .filter((a) => a.date === date && a.status !== 'Cancelled')
      .map((a) => ({ a, p: byId[a.patientId] }))
      .filter(({ p }) => p && (doctor === 'all' || p.doctor === doctor))
      .sort((x, y) => x.a.start - y.a.start || fullName(x.p).localeCompare(fullName(y.p)));

  const todays = dayList(today);
  const expected = todays.filter(({ a }) => !a.arrivedAt && NOT_ARRIVED.includes(a.status));
  const waiting = todays.filter(({ a }) => a.arrivedAt && !CLOSED.includes(a.status));
  const done = todays.filter(({ a }) => CLOSED.includes(a.status));
  const seen = done.filter(({ a }) => a.status === 'Completed').length;
  const noShows = done.length - seen;
  const tomorrows = dayList(tomorrow);

  const checkIn = ({ a, p }) => {
    dispatch({ type: 'CHECK_IN', apptId: a.id });
    notify(`${fullName(p)} checked in`);
    cancelCallFor(p.id, { quiet: true }); // they're here: no reminder call needed
  };
  const setStatus = ({ a }, status) => {
    dispatch({ type: 'UPDATE_APPT', apptId: a.id, date: a.date, start: a.start, status });
    callForVisit(a.patientId, a.date, a.start, status);
  };
  const noShow = (row) => {
    setStatus(row, 'Missed');
    notify(`${fullName(row.p)} marked as a no-show`, 'red');
  };
  const visitDone = (row) => {
    setStatus(row, 'Completed');
    notify(`Visit done for ${fullName(row.p)}`);
  };

  const columns = [
    {
      key: 'expected',
      title: 'Expected',
      icon: CalendarClock,
      rows: expected,
      count: `${expected.length} still to arrive`,
      empty:
        todays.length === 0
          ? { icon: CalendarDays, title: 'No appointments today', description: 'Bookings for today will show up here.' }
          : { icon: CircleCheck, title: 'Everyone is accounted for', description: 'No one else is expected today.' },
    },
    {
      key: 'waiting',
      title: 'Waiting',
      icon: Armchair,
      rows: waiting,
      count: `${waiting.length} in the waiting area`,
      empty: { icon: Armchair, title: 'No one is waiting', description: 'Patients move here once you check them in.' },
    },
    {
      key: 'done',
      title: 'Done',
      icon: CircleCheck,
      rows: done,
      count: `${seen} seen, ${plural(noShows, 'no-show')}`,
      empty: { icon: Clock3, title: 'Nothing closed yet', description: 'Finished visits and no-shows are listed here.' },
    },
  ];

  const who = doctor === 'all' ? '' : ` for ${doctor}`;

  return (
    <div className="page">
      <PageHeader
        title="Reception"
        description={`${fmtDate(today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}. Check patients in as they arrive and close each visit when it ends.`}
        actions={
          <Select value={doctor} onChange={(e) => setDoctor(e.target.value)} aria-label="Filter by doctor" className="w-[190px]">
            <option value="all">All doctors</option>
            {allDoctors(state).map((d) => (
              <option key={d.name} value={d.name}>
                {d.name}
              </option>
            ))}
          </Select>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Expected today" value={todays.length} icon={CalendarCheck} delta={expected.length} description="still to arrive" />
        <StatCard label="Waiting" value={waiting.length} icon={Armchair} tone={waiting.length > 0 ? 'warning' : 'neutral'} description="checked in, not yet seen" />
        <StatCard label="Seen" value={seen} icon={UserCheck} tone="success" delta={`${todays.length ? Math.round((seen / todays.length) * 100) : 0}%`} description="of today's list" />
        <StatCard label="No-shows" value={noShows} icon={UserX} tone={noShows > 0 ? 'error' : 'neutral'} description="did not come in" />
      </div>

      <div className="rcp-board-wrap">
        <div className="rcp-board">
          {columns.map((col) => (
            <SectionCard key={col.key} title={col.title} description={col.count} icon={<SectionIcon icon={col.icon} />} flush>
              {col.rows.length === 0 ? (
                <EmptyState icon={col.empty.icon} title={col.empty.title} description={col.empty.description} />
              ) : (
                <ul className="rcp-list">
                  {col.rows.map((row) => {
                    const { a, p } = row;
                    return (
                      <li key={a.id} className="rcp-row">
                        <div className="rcp-row-top">
                          <span className="rcp-time">{fmtHour(a.start)}</span>
                          <StatusPill status={a.status} />
                        </div>
                        <button className="queue-who rcp-who" onClick={() => care.openDetail(p.id)}>
                          <Avatar p={p} size={32} />
                          <span>
                            <b>{fullName(p)}</b>
                            <small className="muted">{a.type}</small>
                          </span>
                        </button>
                        <div className="rcp-meta">
                          <span>
                            <Stethoscope size={13} aria-hidden="true" /> {p.doctor}
                          </span>
                          {col.key === 'waiting' && (
                            <span className="rcp-arrived">
                              <Clock3 size={13} aria-hidden="true" /> Arrived {arrivalTime(a.arrivedAt)}
                            </span>
                          )}
                        </div>
                        {col.key === 'expected' && (
                          <div className="rcp-actions">
                            <Btn variant="primary" size="sm" onClick={() => checkIn(row)}>
                              <UserCheck size={13} /> Check in
                            </Btn>
                            <Btn variant="outline-red" size="sm" onClick={() => noShow(row)}>
                              <UserX size={13} /> No-show
                            </Btn>
                          </div>
                        )}
                        {col.key === 'waiting' && (
                          <div className="rcp-actions">
                            <Btn variant="primary" size="sm" onClick={() => visitDone(row)}>
                              <Check size={13} /> Visit done
                            </Btn>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </SectionCard>
          ))}
        </div>
      </div>

      <SectionCard
        title="Tomorrow"
        description={`${fmtLongDate(tomorrow)} · ${plural(tomorrows.length, 'appointment')}${who}`}
        icon={<SectionIcon icon={CalendarDays} />}
        flush
      >
        {tomorrows.length === 0 ? (
          <EmptyState icon={CalendarDays} title="Nothing booked for tomorrow" description={`New bookings${who} for tomorrow will appear here.`} />
        ) : (
          <ul className="queue queue-pad">
            {tomorrows.map(({ a, p }) => (
              <li key={a.id}>
                <span className="rcp-time rcp-tmr-time">{fmtHour(a.start)}</span>
                <button className="queue-who" onClick={() => care.openDetail(p.id)}>
                  <Avatar p={p} size={32} />
                  <span>
                    <b>{fullName(p)}</b>
                    <small className="muted">{a.type}</small>
                  </span>
                </button>
                <span className="rcp-tmr-doctor">
                  <Stethoscope size={13} aria-hidden="true" /> {p.doctor}
                </span>
                <span className="rcp-tmr-status">
                  <StatusPill status={a.status} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
