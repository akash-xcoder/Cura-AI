import './reports.css';
import { useMemo } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts';
import { Download, TrendingUp, MessageCircle, PhoneCall, Clock3, ClipboardList, Stethoscope, MessageSquareText, ShieldAlert, Send, Lightbulb, UserPlus, Users } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { useCare } from '../CareTeam';
import { PageHeader, SectionCard, SectionIcon, StatCard, EmptyState } from '../../components/kit';
import { Btn, RiskBadge, GapTag } from '../../components/ui';
import { todayISO, DROP_OFF_REASONS, GAP_TYPES } from '../../lib/utils';
import { allDoctors } from '../../lib/doctors';

const BACK_IN_CARE = ['Returned', 'Confirmed', 'Resolved', 'Rescheduled'];
const RISK_LEVELS = ['High', 'Moderate', 'Low'];
// A group needs this many patients before the closing finding compares it
const MIN_GROUP = 3;

const isBack = (p) => BACK_IN_CARE.includes(p.status);
const isOpen = (p) => p.status === 'Due' || p.status === 'Overdue';
const pct = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function summarise(name, list, extra) {
  const back = list.filter(isBack).length;
  return {
    name,
    label: name,
    patients: list.length,
    overdue: list.filter((p) => p.status === 'Overdue').length,
    back,
    rate: pct(back, list.length),
    ...extra,
  };
}

// One row per known key. Patients that match none of the keys get an "Other"
// row so the column always adds up to the group total.
function groupRows(list, keys, keyOf, extraFor) {
  const rows = keys.map((k) => summarise(k, list.filter((p) => keyOf(p) === k), extraFor?.(k)));
  const rest = list.filter((p) => !keys.includes(keyOf(p)));
  if (rest.length > 0) rows.push(summarise('Other', rest));
  return rows;
}

function buildReport(patients, DOCTORS) {
  const back = patients.filter(isBack);
  const called = patients.filter((p) => p.call);
  const notCalled = patients.filter((p) => !p.call);
  const waOnly = notCalled.filter((p) => p.whatsapp?.status !== 'Not sent');
  const noReminder = notCalled.filter((p) => p.whatsapp?.status === 'Not sent');
  const open = patients.filter(isOpen);

  const gap = groupRows(patients, GAP_TYPES, (p) => p.gapType);
  const doctor = groupRows(
    patients,
    DOCTORS.map((d) => d.name),
    (p) => p.doctor,
    (name) => ({ specialty: DOCTORS.find((d) => d.name === name)?.specialty }),
  );
  const reason = groupRows(called, DROP_OFF_REASONS, (p) => p.call.reason);
  const risk = groupRows(patients, RISK_LEVELS, (p) => p.risk).map((r) => (r.name === 'Other' ? r : { ...r, label: `${r.name} risk` }));
  const channel = [summarise('No reminder yet', noReminder), summarise('WhatsApp only', waOnly), summarise('WhatsApp + AI call', called)];

  return {
    total: patients.length,
    back: back.length,
    rate: pct(back.length, patients.length),
    waOnly: summarise('WhatsApp only', waOnly),
    called: summarise('AI call', called),
    open: open.length,
    openOverdue: open.filter((p) => p.status === 'Overdue').length,
    gap,
    doctor,
    reason,
    risk,
    channel,
  };
}

// The widest gap between the best and worst group, across the four breakdowns
function clearestFinding(dimensions) {
  let best = null;
  dimensions.forEach((d) => {
    const usable = d.rows.filter((r) => r.patients >= MIN_GROUP);
    if (usable.length < 2) return;
    const low = usable.reduce((a, b) => (b.rate < a.rate ? b : a));
    const high = usable.reduce((a, b) => (b.rate > a.rate ? b : a));
    const spread = high.rate - low.rate;
    if (!best || spread > best.spread) best = { d, low, high, spread };
  });

  if (!best) {
    return `There is not enough data for a clear finding yet. Groups are compared once at least two of them have ${MIN_GROUP} or more patients.`;
  }
  if (best.spread === 0) {
    return `Conversion is level at ${best.low.rate}% across every group with ${MIN_GROUP} or more patients, so no single finding stands out yet.`;
  }
  const { d, low, high } = best;
  return `${low.label} has the lowest conversion of any ${d.noun} at ${low.rate}% (${low.back} of ${plural(low.patients, d.unit)} back in care), against ${high.rate}% for ${high.label}.`;
}

// Spreadsheet-safe CSV: every cell quoted, quotes doubled, and cells that
// would run as a formula are neutralised with a leading single quote
function csvCell(v) {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // Excel would treat these as formulas
  return `"${s.replace(/"/g, '""')}"`;
}

function downloadCsv(tables) {
  const lines = [];
  tables.forEach((t, i) => {
    if (i > 0) lines.push('');
    const head = [t.first, t.countLabel, ...(t.showOverdue ? ['Overdue'] : []), 'Back in care', 'Conversion'];
    lines.push(csvCell(t.title));
    lines.push(head.map(csvCell).join(','));
    t.rows.forEach((r) => {
      lines.push([r.name, r.patients, ...(t.showOverdue ? [r.overdue] : []), r.back, `${r.rate}%`].map(csvCell).join(','));
    });
  });
  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `cura-report-${todayISO()}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const AXIS_TICK = { fontSize: 12, fill: 'var(--ink-3)' };
const BAR_LABEL = { position: 'right', fontSize: 12, fill: 'var(--ink-2)' };

export default function Reports() {
  const { state, notify } = useApp();
  const care = useCare();
  const r = useMemo(() => buildReport(state.patients, allDoctors(state)), [state.patients, state.settings.doctors]) // eslint-disable-line react-hooks/exhaustive-deps;

  const tables = [
    {
      id: 'gap',
      title: 'By care gap type',
      description: 'Which kind of care gap is closed most often',
      icon: ClipboardList,
      first: 'Care gap',
      countLabel: 'Patients',
      noun: 'care gap type',
      unit: 'patient',
      rows: r.gap,
    },
    {
      id: 'doctor',
      title: 'By doctor',
      description: 'Patients under each doctor and how many came back',
      icon: Stethoscope,
      first: 'Doctor',
      countLabel: 'Patients',
      showOverdue: true,
      noun: 'doctor',
      unit: 'patient',
      rows: r.doctor,
    },
    {
      id: 'reason',
      title: 'By drop-off reason',
      description: 'The reason each patient gave on the AI call',
      icon: MessageSquareText,
      first: 'Reason',
      countLabel: 'Calls',
      noun: 'drop-off reason',
      unit: 'called patient',
      rows: r.reason,
      empty: r.called.patients === 0,
    },
    {
      id: 'risk',
      title: 'By risk level',
      description: 'Whether higher risk patients come back as often',
      icon: ShieldAlert,
      first: 'Risk level',
      countLabel: 'Patients',
      showOverdue: true,
      noun: 'risk level',
      unit: 'patient',
      rows: r.risk,
    },
  ];
  const channelTable = { id: 'channel', title: 'Outreach channel', first: 'Outreach', countLabel: 'Patients', rows: r.channel };
  const finding = clearestFinding(tables);

  const exportCsv = () => {
    downloadCsv([...tables, channelTable]);
    notify(`Report downloaded as cura-report-${todayISO()}.csv`);
  };

  const header = (
    <PageHeader
      title="Reports"
      description="Of the patients with a care gap, how many came back into care and what worked. The numbers are live from the current patient list."
      actions={
        <Btn variant="ghost" onClick={exportCsv} disabled={r.total === 0}>
          <Download size={15} /> Export CSV
        </Btn>
      }
    />
  );

  if (r.total === 0) {
    return (
      <div className="page">
        {header}
        <SectionCard>
          <EmptyState
            icon={Users}
            title="No patients to report on"
            description="The report fills in as soon as patients with a care gap are on the list."
            action={
              <Btn variant="primary" onClick={() => care.goTo('register')}>
                <UserPlus size={15} /> Register patient
              </Btn>
            }
          />
        </SectionCard>
      </div>
    );
  }

  return (
    <div className="page">
      {header}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Overall conversion" value={`${r.rate}%`} icon={TrendingUp} description={`${r.back} of ${plural(r.total, 'patient')}`} />
        <StatCard
          label="Converted after WhatsApp only"
          value={r.waOnly.back}
          icon={MessageCircle}
          tone="success"
          delta={`${r.waOnly.rate}%`}
          description={`of ${r.waOnly.patients} reminded, not called`}
        />
        <StatCard
          label="Converted after an AI call"
          value={r.called.back}
          icon={PhoneCall}
          tone="success"
          delta={`${r.called.rate}%`}
          description={`of ${plural(r.called.patients, 'patient')} called`}
        />
        <StatCard label="Still open" value={r.open} icon={Clock3} tone={r.openOverdue > 0 ? 'error' : 'neutral'} delta={r.openOverdue} description="overdue" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {tables.map((t) => (
          <SectionCard key={t.id} title={t.title} description={t.description} icon={<SectionIcon icon={t.icon} />} className="rpt-card" flush>
            {t.empty ? (
              <EmptyState icon={PhoneCall} title="No AI calls yet" description="Drop-off reasons appear here once the AI agent has called a patient." />
            ) : (
              <ReportTable table={t} />
            )}
          </SectionCard>
        ))}
      </div>

      <SectionCard
        title="Outreach channel"
        description="Patients grouped by the furthest outreach step they have reached"
        icon={<SectionIcon icon={Send} />}
        className="rpt-card"
        flush
      >
        <div className="rpt-channel">
          <div className="rpt-chart">
            <ul className="rpt-legend">
              <li>
                <i className="rpt-swatch rpt-swatch-all" /> Patients
              </li>
              <li>
                <i className="rpt-swatch rpt-swatch-back" /> Back in care
              </li>
            </ul>
            <div role="img" aria-label={r.channel.map((c) => `${c.name}: ${c.back} of ${plural(c.patients, 'patient')} back in care`).join('. ')}>
              <ResponsiveContainer width="100%" height={230}>
                <BarChart data={r.channel} layout="vertical" margin={{ top: 4, right: 32, bottom: 0, left: 0 }} barGap={2} barCategoryGap="26%">
                  <CartesianGrid horizontal={false} stroke="var(--hair)" />
                  <XAxis type="number" allowDecimals={false} tick={AXIS_TICK} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={128} tick={AXIS_TICK} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: 'var(--surface-2)' }} formatter={(v, name) => [plural(v, 'patient'), name]} />
                  <Bar dataKey="patients" name="Patients" fill="var(--brand)" radius={[0, 4, 4, 0]} barSize={14} label={BAR_LABEL} isAnimationActive={false}>
                    {r.channel.map((c) => (
                      <Cell key={c.name} fill="var(--brand)" />
                    ))}
                  </Bar>
                  <Bar dataKey="back" name="Back in care" fill="var(--green)" radius={[0, 4, 4, 0]} barSize={14} label={BAR_LABEL} isAnimationActive={false}>
                    {r.channel.map((c) => (
                      <Cell key={c.name} fill="var(--green)" />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="rpt-channel-table">
            <ReportTable table={channelTable} />
          </div>
        </div>
      </SectionCard>

      <p className="rpt-finding">
        <Lightbulb size={16} aria-hidden="true" />
        <span>
          <b>Clearest finding.</b> {finding}
        </span>
      </p>
    </div>
  );
}

function ReportTable({ table }) {
  return (
    <div className="table-scroll">
      <table className="ptable ptable-compact rpt-table">
        <thead>
          <tr>
            <th>{table.first}</th>
            <th className="num">{table.countLabel}</th>
            {table.showOverdue && <th className="num">Overdue</th>}
            <th className="num">Back in care</th>
            <th className="num">Conversion</th>
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row) => (
            <tr key={row.name}>
              <td>
                <RowName table={table} row={row} />
              </td>
              <td className="num">{row.patients}</td>
              {table.showOverdue && <td className={`num ${row.overdue ? 'text-red' : ''}`}>{row.overdue}</td>}
              <td className="num">{row.back}</td>
              <td className="num">
                <span className="rpt-conv">
                  <b className={row.patients === 0 ? 'rpt-none' : ''}>{row.rate}%</b>
                  <span className="rpt-bar" aria-hidden="true">
                    <i style={{ width: `${row.rate}%` }} />
                  </span>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RowName({ table, row }) {
  if (row.name === 'Other') return <b>Other</b>;
  if (table.id === 'gap') return <GapTag gap={row.name} />;
  if (table.id === 'risk') return <RiskBadge risk={row.name} />;
  if (table.id === 'doctor') {
    return (
      <>
        <b>{row.name}</b>
        {row.specialty && <small className="muted block">{row.specialty}</small>}
      </>
    );
  }
  return <b>{row.name}</b>;
}
