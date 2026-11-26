import { useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { CalendarCheck, Clock3, FlaskConical, PhoneCall, Siren, Sparkles, Check, ShieldAlert, CalendarClock, UserPlus, MessageCircle, CircleCheck } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { computeMetrics } from '../lib/metrics';
import { HISTORY } from '../data/seed';
import { useCare } from './CareTeam';
import { Avatar, RiskBadge, GapTag, Btn } from '../components/ui';
import { PageHeader, StatCard, SectionCard, SectionIcon, ToneBadge, EmptyState, Select } from '../components/kit';
import { fullName, daysOverdue, todayISO } from '../lib/utils';

const RISK_COLORS = { High: 'var(--red)', Moderate: 'var(--amber)', Low: 'var(--green)' };

export default function Overview() {
  const { state, dispatch } = useApp();
  const care = useCare();
  const [group, setGroup] = useState('Overdue');
  const m = computeMetrics(state);
  const riskData = ['High', 'Moderate', 'Low'].map((k) => ({ name: k, value: m.risk[k] || 0 }));

  // Red flags first, then the newest insights
  const alerts = state.alerts.filter((a) => !a.ack).sort((a, b) => Number(b.kind === 'redflag') - Number(a.kind === 'redflag'));

  const today = todayISO();
  const open = state.patients.filter((p) => p.status !== 'Returned' && p.status !== 'Resolved');
  const groups = {
    Overdue: state.patients
      .filter((p) => p.status === 'Overdue')
      .sort((a, b) => Number(b.risk === 'High') - Number(a.risk === 'High') || daysOverdue(b) - daysOverdue(a)),
    'Due today': open.filter((p) => p.status !== 'Overdue' && p.dueDate === today),
    Upcoming: open.filter((p) => p.dueDate > today).sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
  };

  const confirmedToday = state.appts.filter((a) => a.date === today && a.status === 'Confirmed').length;
  const labsPastDue = state.patients.filter((p) => p.gapType === 'Pending Lab' && !p.labUploaded && p.dueDate < today).length;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = state.settings.coordinator.split(' ')[0];

  return (
    <div className="page">
      <PageHeader
        title={`${greeting}, ${firstName}`}
        badge={
          m.redFlags > 0 ? (
            <ToneBadge tone="error">
              {m.redFlags} red flag{m.redFlags === 1 ? '' : 's'} waiting for a doctor
            </ToneBadge>
          ) : (
            <ToneBadge tone="success">No open red flags</ToneBadge>
          )
        }
        description={`${m.overdue} patient${m.overdue === 1 ? '' : 's'} need outreach today across ${m.total} tracked care gaps.`}
        actions={
          <>
            <Btn variant="ghost" onClick={() => care.goTo('outreach')}>
              <MessageCircle size={15} /> Run outreach
            </Btn>
            <Btn variant="primary" onClick={() => care.goTo('register')}>
              <UserPlus size={15} /> Register patient
            </Btn>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Appointments today" value={m.appointmentsToday} icon={CalendarCheck} delta={confirmedToday} description="confirmed" />
        <StatCard
          label="Total overdue patients"
          value={m.overdue}
          icon={Clock3}
          tone={m.overduePct >= 30 ? 'error' : 'neutral'}
          delta={`${m.overduePct}%`}
          description="of all patients"
          onClick={() => care.goTo('directory', 'Overdue')}
        />
        <StatCard
          label="Pending investigations"
          value={m.pendingLabs}
          icon={FlaskConical}
          tone={labsPastDue > 0 ? 'warning' : 'neutral'}
          delta={labsPastDue}
          description="past the due date"
          onClick={() => care.goTo('directory', 'Pending Labs')}
        />
        <StatCard label="AI voice calls triggered" value={m.callsTriggered} icon={PhoneCall} tone="success" delta={m.called} description="patients reached this month" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard
          title="Patient risk"
          description={`${m.total} patients tracked`}
          icon={<SectionIcon icon={ShieldAlert} />}
          actions={
            <Btn variant="ghost" size="sm" onClick={() => care.goTo('directory', 'High Risk')}>
              View high risk
            </Btn>
          }
        >
          <div className="risk-wrap">
            <div className="donut">
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={riskData} dataKey="value" innerRadius={58} outerRadius={80} paddingAngle={3} stroke="none" isAnimationActive={false}>
                    {riskData.map((d) => (
                      <Cell key={d.name} fill={RISK_COLORS[d.name]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v, n) => [`${v} patients`, `${n} risk`]} />
                </PieChart>
              </ResponsiveContainer>
              <div className="donut-center">
                <strong>{m.risk.High}</strong>
                <span>high risk</span>
              </div>
            </div>
            <ul className="risk-rows">
              {riskData.map((d) => {
                const delta = HISTORY.riskWeekly[d.name];
                const good = d.name === 'Low' ? delta > 0 : delta < 0;
                const pct = Math.round((d.value / Math.max(m.total, 1)) * 100);
                return (
                  <li key={d.name}>
                    <div className="risk-row-top">
                      <span className="risk-row-name">
                        <i style={{ background: RISK_COLORS[d.name] }} />
                        {d.name}
                      </span>
                      <span className="risk-row-num">
                        <b>{d.value}</b> <small>{pct}%</small>
                      </span>
                      <ToneBadge tone={good ? 'success' : 'error'} dot={false}>
                        {delta > 0 ? '+' : ''}
                        {delta} this week
                      </ToneBadge>
                    </div>
                    <div className="risk-row-bar">
                      <i style={{ width: `${pct}%`, background: RISK_COLORS[d.name] }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </SectionCard>

        <SectionCard
          title="AI insights & red flags"
          description={alerts.length === 0 ? 'Nothing open' : `${alerts.length} open, red flags first`}
          icon={<SectionIcon icon={Sparkles} />}
          actions={
            alerts.length > 0 && (
              <Btn variant="ghost" size="sm" onClick={() => dispatch({ type: 'ACK_ALL' })}>
                <Check size={13} /> Dismiss all
              </Btn>
            )
          }
          flush
        >
          {alerts.length === 0 ? (
            <EmptyState icon={CircleCheck} title="All caught up" description="New escalations from AI calls appear here." />
          ) : (
            <ul className="insights">
              {alerts.slice(0, 8).map((a) => {
                const flag = a.kind === 'redflag';
                return (
                  <li key={a.id} className={flag ? 'flag' : ''}>
                    <span className="insight-tile">{flag ? <Siren size={15} /> : <Sparkles size={15} />}</span>
                    <div className="insight-body">
                      <p>{a.text}</p>
                      <div className="insight-meta">
                        <ToneBadge tone={flag ? 'error' : 'brand'}>{flag ? 'Red flag' : 'Insight'}</ToneBadge>
                        <small>{a.time}</small>
                      </div>
                    </div>
                    <div className="insight-actions">
                      <Btn variant={flag ? 'primary' : 'ghost'} size="sm" onClick={() => care.openDetail(a.patientId)}>
                        Open
                      </Btn>
                      <button className="icon-btn quiet" title="Dismiss" aria-label={`Dismiss: ${a.text}`} onClick={() => dispatch({ type: 'ACK_ALERT', id: a.id })}>
                        <Check size={15} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>
      </div>

      <SectionCard
        title="Follow-ups"
        description="Who needs outreach, grouped by when their care gap is due"
        icon={<SectionIcon icon={CalendarClock} />}
        actions={
          <>
            <Select value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Show follow-ups" className="w-[170px]">
              {Object.entries(groups).map(([g, list]) => (
                <option key={g} value={g}>
                  {g} ({list.length})
                </option>
              ))}
            </Select>
            <Btn variant="ghost" onClick={() => care.goTo('directory', 'All')}>
              View all
            </Btn>
          </>
        }
        flush
      >
        {groups[group].length === 0 ? (
          <EmptyState icon={CircleCheck} title={group === 'Overdue' ? 'No overdue patients' : `Nothing ${group.toLowerCase()}`} description="Patients appear here as their care gaps come due." />
        ) : (
          <ul className="queue queue-pad">
            {groups[group].slice(0, 6).map((p) => {
              const d = daysOverdue(p);
              return (
                <li key={p.id}>
                  <button className="queue-who" onClick={() => care.openDetail(p.id)}>
                    <Avatar p={p} size={32} />
                    <span>
                      <b>{fullName(p)}</b>
                      <small className="muted">{p.condition}</small>
                    </span>
                  </button>
                  <GapTag gap={p.gapType} />
                  <RiskBadge risk={p.risk} />
                  <span className={`overdue-days ${d > 0 ? '' : 'calm'}`}>{d > 0 ? `${d} days overdue` : d === 0 ? 'Due today' : `In ${-d} day${d === -1 ? '' : 's'}`}</span>
                  <div className="row-actions">
                    <Btn variant="wa" size="sm" onClick={() => care.openWhatsApp(p.id)}>
                      WhatsApp
                    </Btn>
                    {p.status === 'Overdue' && (
                      <Btn variant="primary" size="sm" onClick={() => care.openCall(p.id)}>
                        AI call
                      </Btn>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
