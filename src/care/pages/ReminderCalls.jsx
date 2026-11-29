import { useEffect, useState } from 'react';
import { PhoneCall, PhoneOutgoing, Radio, Settings as SettingsIcon, CalendarClock, Clock3, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { useCare } from '../CareTeam';
import { Avatar, Btn } from '../../components/ui';
import { PageHeader, SectionCard, SectionIcon, ToneBadge, EmptyState } from '../../components/kit';
import { fullName, fmtDate, fmtHour, todayISO } from '../../lib/utils';
import { startsAt, needsReminder, isLiveTarget, REMINDER_LABEL } from '../../lib/reminders';
import { runReminderCall, isRunning } from '../../lib/reminderCalls';
import './reminder-calls.css';

const TONE = { scheduled: 'neutral', due: 'warning', calling: 'brand', done: 'success', 'no-answer': 'warning', failed: 'error' };

export default function ReminderCalls() {
  const { state, dispatch } = useApp();
  const care = useCare();
  const [, setNow] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setNow((n) => n + 1), 30000); // keep "due" times fresh
    return () => clearInterval(t);
  }, []);

  const now = new Date();
  const today = todayISO();
  const byId = Object.fromEntries(state.patients.map((p) => [p.id, p]));
  const live = state.settings.liveCalls || {};
  const livePatient = byId[live.patientId];

  // Nothing calls on its own from this page any more: each staff-booked visit gets a real AI call
  // 2 minutes before it (patient.scheduledCall). A reminder call can still be placed by hand.
  const manual = (a) => (a.reminder?.status && a.reminder.status !== 'scheduled' ? a.reminder.status : 'upcoming');
  const rows = state.appts
    .filter((a) => byId[a.patientId] && (needsReminder(a, now) || (a.reminder?.status && a.date >= today)))
    .map((a) => ({ a, p: byId[a.patientId], status: manual(a), live: isLiveTarget(state.settings, a) }))
    .sort((x, y) => startsAt(x.a) - startsAt(y.a));
  // The real AI call queued for this visit, if any
  const queuedCall = (a, p) => {
    const sc = p.scheduledCall;
    if (!sc || ['stopped', 'canceled', 'completed', 'no-answer', 'busy', 'failed', 'error'].includes(sc.status)) return null;
    return Math.abs(new Date(sc.at).getTime() - startsAt(a).getTime()) < 60 * 1000 ? sc : null;
  };

  const groups = [
    { key: 'now', title: 'Calling now', rows: rows.filter((r) => r.status === 'calling') },
    { key: 'later', title: 'Upcoming visits', rows: rows.filter((r) => r.status === 'upcoming') },
    { key: 'done', title: 'Called', rows: rows.filter((r) => ['done', 'no-answer', 'failed'].includes(r.status)) },
  ];

  return (
    <div className="page">
      <PageHeader
        title="AI reminder calls"
        description="When the doctor or care team books a visit, a real AI call goes out 2 minutes before it. You can also place a reminder call by hand here."
      />

      <div className={`rc-live ${live.enabled ? 'on' : ''}`}>
        <span className="rc-live-ico">
          <Radio size={18} />
        </span>
        <div>
          <b>{live.enabled && live.phone ? 'Live demo calls are on' : 'Live demo calls are off'}</b>
          <p>
            {live.enabled && live.phone
              ? `Real AI calls ring ${live.phone}. A manual reminder call for ${livePatient ? fullName(livePatient) : 'the showcase patient'} is real; for anyone else it's a simulation that doesn't change their visit.`
              : 'No real calls are placed. Turn on live calls in Settings to ring a real phone.'}
          </p>
        </div>
        <Btn variant="ghost" size="sm" onClick={() => care.goTo('settings')}>
          <SettingsIcon size={14} /> Settings
        </Btn>
      </div>

      {rows.length === 0 && (
        <SectionCard flush>
          <EmptyState icon={CalendarClock} title="No upcoming appointments" description="Booked visits show up here with their AI call." />
        </SectionCard>
      )}

      {groups.map(
        (g) =>
          g.rows.length > 0 && (
            <SectionCard key={g.key} title={g.title} description={`${g.rows.length} appointment${g.rows.length === 1 ? '' : 's'}`} icon={<SectionIcon icon={g.key === 'done' ? CheckCircle2 : g.key === 'now' ? PhoneOutgoing : Clock3} />} flush>
              <ul className="rc-list">
                {g.rows.map(({ a, p, status, live: isLive }) => (
                  <li key={a.id}>
                    <div className="rc-when">
                      <b>{fmtHour(a.start)}</b>
                      <small>{a.date === today ? 'Today' : fmtDate(a.date, { weekday: 'short', day: 'numeric', month: 'short' })}</small>
                    </div>
                    <button className="queue-who" onClick={() => care.openDetail(p.id)}>
                      <Avatar p={p} size={32} />
                      <span>
                        <b>{fullName(p)}</b>
                        <small className="muted">
                          {a.type}, {p.doctor}
                        </small>
                      </span>
                    </button>
                    <div className="rc-meta">
                      {isLive && <ToneBadge tone="brand">Live call</ToneBadge>}
                      {status === 'upcoming' ? (
                        queuedCall(a, p) ? <ToneBadge tone="brand">AI call at {queuedCall(a, p).callTime}</ToneBadge> : <ToneBadge tone="neutral">No AI call queued</ToneBadge>
                      ) : (
                        <ToneBadge tone={TONE[status] || 'neutral'}>{a.reminder?.outcome && status !== 'calling' ? a.reminder.outcome : REMINDER_LABEL[status] || status}</ToneBadge>
                      )}
                      <small className="muted">
                        {status === 'calling' && (isLive ? 'Phone is ringing…' : 'Simulated call in progress')}
                        {['done', 'no-answer', 'failed'].includes(status) && (a.reminder?.error || a.reminder?.note || a.reminder?.at || '')}
                      </small>
                    </div>
                    <div className="row-actions">
                      <Btn variant="ghost" size="sm" disabled={status === 'calling' || isRunning(a.id)} onClick={() => runReminderCall(a, state, dispatch)}>
                        <PhoneCall size={13} /> {['done', 'no-answer', 'failed'].includes(status) ? 'Call again' : 'Call now'}
                      </Btn>
                    </div>
                  </li>
                ))}
              </ul>
            </SectionCard>
          ),
      )}
    </div>
  );
}
