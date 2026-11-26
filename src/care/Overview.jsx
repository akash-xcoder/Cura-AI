import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { CalendarCheck, Clock3, FlaskConical, PhoneCall, TrendingUp, TrendingDown, Siren, Sparkles, Check } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { computeMetrics } from '../lib/metrics';
import { HISTORY } from '../data/seed';
import { useCare } from './CareTeam';
import { Avatar, RiskBadge, GapTag, Empty, Btn } from '../components/ui';
import { fullName, daysOverdue, todayISO } from '../lib/utils';

const RISK_COLORS = { High: 'var(--red)', Moderate: 'var(--amber)', Low: 'var(--green)' };

export default function Overview() {
  const { state, dispatch } = useApp();
  const care = useCare();
  const m = computeMetrics(state);
  const riskData = ['High', 'Moderate', 'Low'].map((k) => ({ name: k, value: m.risk[k] || 0 }));

  const queue = state.patients
    .filter((p) => p.status === 'Overdue')
    .sort((a, b) => (a.risk === 'High' ? -1 : 0) - (b.risk === 'High' ? -1 : 0) || daysOverdue(b) - daysOverdue(a))
    .slice(0, 5);

  const alerts = state.alerts.filter((a) => !a.ack);

  const today = todayISO();
  const confirmedToday = state.appts.filter((a) => a.date === today && a.status === 'Confirmed').length;
  const labsPastDue = state.patients.filter((p) => p.gapType === 'Pending Lab' && !p.labUploaded && p.dueDate < today).length;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = state.settings.coordinator.split(' ')[0];

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>
            {greeting}, {firstName}
          </h1>
          <p className="muted">{m.overdue} patients need outreach today. {m.redFlags > 0 ? `${m.redFlags} red-flag escalation${m.redFlags > 1 ? 's' : ''} waiting for a doctor.` : 'No open red flags.'}</p>
        </div>
      </header>

      <div className="kpi-strip">
        <Kpi icon={CalendarCheck} tone="blue" label="Appointments today" value={m.appointmentsToday} chip={confirmedToday} foot="confirmed" />
        <Kpi icon={Clock3} tone="red" label="Total overdue patients" value={m.overdue} chip={`${m.overduePct}%`} chipTone={m.overduePct >= 30 ? 'bad' : ''} foot="of all patients" onClick={() => care.goTo('directory', 'Overdue')} />
        <Kpi icon={FlaskConical} tone="amber" label="Pending investigations" value={m.pendingLabs} chip={labsPastDue} chipTone={labsPastDue > 0 ? 'bad' : ''} foot="past the due date" onClick={() => care.goTo('directory', 'Pending Labs')} />
        <Kpi icon={PhoneCall} tone="brand" label="AI voice calls triggered" value={m.callsTriggered} chip={m.called} chipTone="good" foot="patients reached this month" />
      </div>

      <div className="grid-2">
        <article className="card">
          <header className="card-head">
            <h2>Patient risk</h2>
            <span className="muted small">{m.total} patients tracked</span>
          </header>
          <div className="risk-wrap">
            <div className="donut">
              <ResponsiveContainer width="100%" height={190}>
                <PieChart>
                  <Pie data={riskData} dataKey="value" innerRadius={58} outerRadius={84} paddingAngle={3} stroke="none" isAnimationActive={false}>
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
            <ul className="risk-legend">
              {riskData.map((d) => {
                const delta = HISTORY.riskWeekly[d.name];
                const up = delta > 0;
                const good = d.name === 'Low' ? up : !up;
                return (
                  <li key={d.name}>
                    <span className="swatch" style={{ background: RISK_COLORS[d.name] }} />
                    <span className="risk-name">{d.name}</span>
                    <b>{d.value}</b>
                    <span className="muted small">{Math.round((d.value / Math.max(m.total, 1)) * 100)}%</span>
                    <span className={`trend ${good ? 'trend-good' : 'trend-bad'}`}>
                      {up ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                      {up ? '+' : ''}
                      {delta} wk
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </article>

        <article className="card card-alerts">
          <header className="card-head">
            <h2>AI insights & red flags</h2>
            <span className="muted small">{alerts.length} open</span>
          </header>
          {alerts.length === 0 && <Empty>All alerts handled. New escalations from AI calls appear here.</Empty>}
          <ul className="alert-list">
            {alerts.slice(0, 6).map((a) => (
              <li key={a.id} className={`alert alert-${a.kind}`}>
                <span className="alert-icon">{a.kind === 'redflag' ? <Siren size={16} /> : <Sparkles size={16} />}</span>
                <div className="alert-body">
                  <p>
                    {a.kind === 'redflag' && <b>Red flag: </b>}
                    {a.text}
                  </p>
                  <small className="muted">{a.time}</small>
                  <div className="alert-actions">
                    <button className="link-btn" onClick={() => care.openDetail(a.patientId)}>
                      Open patient
                    </button>
                    <button className="link-btn" onClick={() => dispatch({ type: 'ACK_ALERT', id: a.id })}>
                      <Check size={13} /> Dismiss
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </article>
      </div>

      <article className="card">
        <header className="card-head">
          <h2>Priority outreach queue</h2>
          <button className="link-btn" onClick={() => care.goTo('directory', 'All')}>
            View all patients
          </button>
        </header>
        {queue.length === 0 && <Empty>No overdue patients. Nice work.</Empty>}
        <ul className="queue">
          {queue.map((p) => (
            <li key={p.id}>
              <button className="queue-who" onClick={() => care.openDetail(p.id)}>
                <Avatar p={p} />
                <span>
                  <b>{fullName(p)}</b>
                  <small className="muted">{p.condition}</small>
                </span>
              </button>
              <GapTag gap={p.gapType} />
              <RiskBadge risk={p.risk} />
              <span className="overdue-days">{daysOverdue(p)} days overdue</span>
              <div className="row-actions">
                <Btn variant="wa" size="sm" onClick={() => care.openWhatsApp(p.id)}>
                  WhatsApp
                </Btn>
                <Btn variant="primary" size="sm" onClick={() => care.openCall(p.id)}>
                  AI call
                </Btn>
              </div>
            </li>
          ))}
        </ul>
      </article>
    </div>
  );
}

function Kpi({ icon: Icon, label, value, tone, chip, chipTone = '', foot, onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className={`kpi kpi-${tone}`} onClick={onClick}>
      <span className="kpi-label">{label}</span>
      <span className="kpi-icon">
        <Icon size={17} />
      </span>
      <span className="kpi-value">{value}</span>
      <span className="kpi-foot">
        <b className={`kpi-delta ${chipTone}`}>{chip}</b> {foot}
      </span>
    </Tag>
  );
}
