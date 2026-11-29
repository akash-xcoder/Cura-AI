import { ResponsiveContainer, AreaChart, Area, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar, Cell } from 'recharts';
import { useApp } from '../store/AppContext';
import { computeMetrics, pipeline, byDoctor } from '../lib/metrics';
import { HISTORY, MONTHS } from '../data/seed';
import { allDoctors } from '../lib/doctors';
import { OutcomePill } from '../components/ui';
import { DROP_OFF_REASONS } from '../lib/utils';
import { AverageSalesChart } from '@/components/average-sales-chart';

function series(hist, live) {
  return MONTHS.map((m, i) => ({ month: m, value: i < hist.length ? hist[i] : live }));
}

const REASON_COLORS = {
  'Forgot / Busy': 'var(--blue)',
  'Transport Issue': 'var(--amber)',
  'Financial Concern': '#8b5cf6',
  'Feeling Better': 'var(--green)',
  'Pending Labs': '#0ea5b7',
  'Symptoms Worsened': 'var(--red)',
};

export default function Analytics() {
  const { state } = useApp();
  const m = computeMetrics(state);

  const reasonData = DROP_OFF_REASONS.map((r) => ({ reason: r, count: m.reasons[r] || 0 }));
  const stages = pipeline(state);
  // Six months of the back-in-care rate for the 3D chart: five from history, the current month live
  const now = new Date();
  const returnTrend = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
    const live = i === 5;
    return {
      month,
      value: live ? m.returnedPct : HISTORY.returnedPct[i],
      note: live ? `${m.returned} of ${m.called} called patients are back in care` : 'Share of called patients who came back within 15 days',
    };
  });
  const doctors = byDoctor(state, allDoctors(state));

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Overdue & call continuity</h1>
          <p className="muted">How overdue patients are reached and brought back. The current month updates live as calls complete.</p>
        </div>
      </header>

      <AverageSalesChart
        title="Back in care after an AI call"
        valueLabel="Returned within 15 days"
        data={returnTrend}
        formatValue={(v) => `${Math.round(v)}%`}
        formatCompact={(v) => `${Math.round(v)}%`}
        showChange={false}
        plotHeight={200}
      />

      <div className="analytics-grid">
        <MetricCard
          title="Overdue patients"
          pct={m.overduePct}
          caption={`${m.overdue} of ${m.total} patients`}
          data={series(HISTORY.overduePct, m.overduePct)}
          color="var(--red)"
          kind="area"
          lowerIsBetter
        />
        <MetricCard
          title="Overdue patients called"
          pct={m.calledPct}
          caption={`${m.called} of ${m.pastDue} past-due patients`}
          data={series(HISTORY.calledPct, m.calledPct)}
          color="var(--brand)"
          kind="line"
        >
          <div className="pill-row">
            {['Agreed to visit', 'Remind to call', 'Drop-off reason logged', 'Red flag escalated'].map((o) => (
              <OutcomePill key={o} outcome={o} count={m.calledOutcomes[o] || 0} />
            ))}
          </div>
        </MetricCard>
        <MetricCard
          title="Returned to care within 15 days"
          pct={m.returnedPct}
          caption={`${m.returned} of ${m.called} called patients`}
          data={series(HISTORY.returnedPct, m.returnedPct)}
          color="var(--green)"
          kind="area"
        >
          <div className="pill-row">
            {Object.keys(m.returnedOutcomes).length === 0 && <span className="muted small">No returns yet</span>}
            {Object.entries(m.returnedOutcomes).map(([o, c]) => (
              <OutcomePill key={o} outcome={o} count={c} />
            ))}
          </div>
        </MetricCard>
        <MetricCard
          title="Missed visits"
          pct={m.missedPct}
          caption={`${m.missed} patients with no visit in 3 months`}
          data={series(HISTORY.missedPct, m.missedPct)}
          color="var(--amber)"
          kind="line"
          lowerIsBetter
        />
      </div>

      <div className="grid-2">
        <article className="card">
          <header className="card-head">
            <h2>Outreach pipeline</h2>
            <span className="muted small">Share of all {m.total} patients</span>
          </header>
          <ul className="pipeline">
            {stages.map((st) => (
              <li key={st.label}>
                <span className="pipe-label">{st.label}</span>
                <span className="pipe-bar">
                  <i style={{ width: `${Math.max(st.pct, 2)}%` }} />
                </span>
                <b>{st.count}</b>
                <small className="muted">{st.pct}%</small>
              </li>
            ))}
          </ul>
        </article>

        <article className="card table-card">
          <header className="card-head card-head-pad">
            <h2>By doctor</h2>
            <span className="muted small">Live from the patient list</span>
          </header>
          <div className="table-scroll">
            <table className="ptable ptable-compact">
              <thead>
                <tr>
                  <th>Doctor</th>
                  <th className="num">Patients</th>
                  <th className="num">Overdue</th>
                  <th className="num">Red flags</th>
                  <th className="num">AI calls</th>
                  <th className="num">Back in care</th>
                </tr>
              </thead>
              <tbody>
                {doctors.map((d) => (
                  <tr key={d.name}>
                    <td>
                      <b>{d.name}</b>
                      <small className="muted block">{d.specialty}</small>
                    </td>
                    <td className="num">{d.patients}</td>
                    <td className={`num ${d.overdue ? 'text-red' : ''}`}>{d.overdue}</td>
                    <td className={`num ${d.redFlags ? 'text-red' : ''}`}>{d.redFlags}</td>
                    <td className="num">{d.called}</td>
                    <td className="num">{d.backPct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      </div>

      <article className="card">
        <header className="card-head">
          <h2>Drop-off reasons from AI calls</h2>
          <span className="muted small">{m.called} calls with a logged reason</span>
        </header>
        <div style={{ height: 240 }}>
          <ResponsiveContainer>
            <BarChart data={reasonData} layout="vertical" margin={{ left: 24, right: 24 }}>
              <CartesianGrid horizontal={false} stroke="var(--line)" />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: 'var(--ink-3)' }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="reason" width={130} tick={{ fontSize: 12, fill: 'var(--ink-2)' }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: 'var(--canvas)' }} formatter={(v) => [`${v} patients`, 'Count']} />
              <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={18} isAnimationActive={false}>
                {reasonData.map((d) => (
                  <Cell key={d.reason} fill={REASON_COLORS[d.reason]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </article>
    </div>
  );
}

function MetricCard({ title, pct, caption, data, color, kind, lowerIsBetter, children }) {
  const prev = data[data.length - 2].value;
  const diff = pct - prev;
  const good = lowerIsBetter ? diff <= 0 : diff >= 0;
  const Chart = kind === 'area' ? AreaChart : LineChart;
  const gid = `g-${title.replace(/\W/g, '')}`;
  return (
    <article className="card metric">
      <h2>{title}</h2>
      <div className="metric-num">
        <strong>{pct}%</strong>
        <span className={`trend ${good ? 'trend-good' : 'trend-bad'}`}>
          {diff >= 0 ? '+' : ''}
          {diff} pts vs last month
        </span>
      </div>
      <p className="muted small">{caption}</p>
      <div className="metric-chart">
        <ResponsiveContainer width="100%" height={130}>
          <Chart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
            <defs>
              <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.25} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--ink-3)' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: 'var(--ink-3)' }} axisLine={false} tickLine={false} domain={[0, 100]} />
            <Tooltip formatter={(v) => [`${v}%`, title]} />
            {kind === 'area' ? (
              <Area isAnimationActive={false} type="monotone" dataKey="value" stroke={color} strokeWidth={2.2} fill={`url(#${gid})`} dot={{ r: 3, fill: color }} />
            ) : (
              <Line isAnimationActive={false} type="monotone" dataKey="value" stroke={color} strokeWidth={2.2} dot={{ r: 3, fill: color }} />
            )}
          </Chart>
        </ResponsiveContainer>
      </div>
      {children}
    </article>
  );
}
