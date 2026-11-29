import './notifications.css';
import { useState } from 'react';
import { Bell, BellOff, Check, CheckCheck, CircleCheck, Hourglass, Inbox, ShieldCheck, Siren, Sparkles } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { useCare } from '../CareTeam';
import { PageHeader, SectionCard, StatCard, ToneBadge, EmptyState } from '../../components/kit';
import { Btn, Avatar } from '../../components/ui';
import { fullName } from '../../lib/utils';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const EMPTY = {
  unread: { icon: CircleCheck, title: 'You have read everything', description: 'New AI insights and red flags appear here as soon as they come in.' },
  redflags: { icon: ShieldCheck, title: 'No red flags', description: 'When a patient reports worrying symptoms on an AI call, the alert appears here.' },
  insights: { icon: Sparkles, title: 'No insights yet', description: 'The AI adds an insight after each call and when a patient asks for a call back.' },
  read: { icon: Inbox, title: 'Nothing read yet', description: 'Notifications move here once you mark them as read.' },
  all: { icon: BellOff, title: 'No notifications', description: 'AI insights and red-flag alerts will be listed here.' },
};

export default function Notifications() {
  const { state, dispatch, notify } = useApp();
  const care = useCare();
  const [tab, setTab] = useState('unread');

  const alerts = state.alerts; // stored newest first
  const byId = Object.fromEntries(state.patients.map((p) => [p.id, p]));
  const awaitingReview = (p) => Boolean(p && p.call?.redFlag && !p.reviewed);

  const unread = alerts.filter((a) => !a.ack);
  const read = alerts.filter((a) => a.ack);
  const flags = alerts.filter((a) => a.kind === 'redflag');
  const insights = alerts.filter((a) => a.kind !== 'redflag');
  const unreadFlags = unread.filter((a) => a.kind === 'redflag');
  const unreadInsights = unread.filter((a) => a.kind !== 'redflag');
  const waitingPatients = new Set(flags.filter((a) => awaitingReview(byId[a.patientId])).map((a) => a.patientId)).size;

  const lists = { unread, redflags: flags, insights, read, all: alerts };
  const tabs = [
    ['unread', 'Unread'],
    ['redflags', 'Red flags'],
    ['insights', 'Insights'],
    ['read', 'Read'],
    ['all', 'All'],
  ];
  const shown = lists[tab];
  const empty = EMPTY[tab];

  const markAll = () => {
    const n = unread.length;
    if (n === 0) return;
    dispatch({ type: 'ACK_ALL' });
    notify(`${plural(n, 'notification')} marked as read`);
  };

  return (
    <div className="page">
      <PageHeader
        title="Notifications"
        description="Every AI insight and red-flag alert for your clinic, newest first."
        badge={
          unread.length === 0 ? (
            <ToneBadge tone="success">All read</ToneBadge>
          ) : (
            <ToneBadge tone={unreadFlags.length > 0 ? 'error' : 'brand'}>{unread.length} unread</ToneBadge>
          )
        }
        actions={
          <Btn variant="primary" disabled={unread.length === 0} onClick={markAll}>
            <CheckCheck size={15} /> Mark all read
          </Btn>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Unread"
          value={unread.length}
          icon={Bell}
          tone={unreadFlags.length > 0 ? 'error' : 'neutral'}
          delta={alerts.length > 0 ? `${Math.round((unread.length / alerts.length) * 100)}%` : undefined}
          description={alerts.length > 0 ? 'of all notifications' : 'Nothing to read'}
          onClick={() => setTab('unread')}
        />
        <StatCard
          label="Red flags unread"
          value={unreadFlags.length}
          icon={Siren}
          tone={waitingPatients > 0 ? 'error' : 'neutral'}
          delta={waitingPatients}
          description="waiting for doctor review"
          onClick={() => setTab('redflags')}
        />
        <StatCard
          label="Insights unread"
          value={unreadInsights.length}
          icon={Sparkles}
          delta={insights.length}
          description="insights in total"
          onClick={() => setTab('insights')}
        />
        <StatCard label="Total" value={alerts.length} icon={Inbox} tone="success" delta={read.length} description="already read" onClick={() => setTab('all')} />
      </div>

      <SectionCard flush>
        <div className="tabs ntf-tabs" role="tablist" aria-label="Filter notifications">
          {tabs.map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>
              {label} <span>{lists[id].length}</span>
            </button>
          ))}
        </div>

        {shown.length === 0 ? (
          <EmptyState
            icon={empty.icon}
            title={empty.title}
            description={empty.description}
            action={
              tab !== 'all' && alerts.length > 0 ? (
                <Btn variant="ghost" size="sm" onClick={() => setTab('all')}>
                  View all notifications
                </Btn>
              ) : undefined
            }
          />
        ) : (
          <ul className="ntf-list">
            {shown.map((a) => {
              const flag = a.kind === 'redflag';
              const p = byId[a.patientId];
              return (
                <li key={a.id} className={`ntf-row ${flag ? 'ntf-flag' : 'ntf-insight'} ${a.ack ? 'ntf-read' : 'ntf-unread'}`}>
                  <span className="ntf-tile" aria-hidden="true">
                    {flag ? <Siren size={15} /> : <Sparkles size={15} />}
                  </span>

                  <div className="ntf-body">
                    <p className="ntf-text">
                      {!a.ack && <span className="ntf-dot" role="img" aria-label="Unread" />}
                      {a.text}
                    </p>
                    <div className="ntf-meta">
                      <ToneBadge tone={flag ? 'error' : 'brand'}>{flag ? 'Red flag' : 'Insight'}</ToneBadge>
                      <small className="ntf-time">{a.time}</small>
                      {p ? (
                        <button className="ntf-patient" onClick={() => care.openDetail(p.id)} title={`Open ${fullName(p)}`}>
                          <Avatar p={p} size={22} />
                          <span>{fullName(p)}</span>
                        </button>
                      ) : (
                        a.patientId && <small className="ntf-gone">Patient no longer on record</small>
                      )}
                      {flag && awaitingReview(p) && (
                        <span className="ntf-waiting">
                          <Hourglass size={12} aria-hidden="true" /> Waiting for doctor review
                        </span>
                      )}
                    </div>
                  </div>

                  {(p || !a.ack) && (
                    <div className="ntf-actions">
                      {p && (
                        <Btn variant={flag && !a.ack ? 'primary' : 'ghost'} size="sm" onClick={() => care.openDetail(p.id)}>
                          Open patient
                        </Btn>
                      )}
                      {!a.ack && (
                        <Btn variant="ghost" size="sm" onClick={() => dispatch({ type: 'ACK_ALERT', id: a.id })}>
                          <Check size={13} /> Mark read
                        </Btn>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
