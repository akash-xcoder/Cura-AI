import './doctor-kpis.css';
import { useMemo } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { Stethoscope, Users, HeartPulse, CalendarCheck, CalendarDays, BarChart3, Lightbulb, ShieldAlert, UserPlus } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { useCare } from '../CareTeam';
import { Card, PageHeader, SectionCard, SectionIcon, StatCard, ToneBadge, EmptyState } from '../../components/kit';
import { Btn } from '../../components/ui';
import { todayISO, addDays, startOfWeek, fmtDate } from '../../lib/utils';
import { riskScore } from '../../lib/risk';
import { allDoctors } from '../../lib/doctors';

const BACK_IN_CARE = ['Returned', 'Confirmed', 'Resolved', 'Rescheduled'];
const DASH = '—';

// null when the group is empty, so the page shows a dash instead of a made-up 0%
const pct = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : null);
const showPct = (v) => (v === null ? DASH : `${v}%`);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const shortName = (name) => name.replace(/^Dr\.?\s+/i, '');

function listNames(rows) {
  const names = rows.map((r) => r.name);
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

// A patient record that is missing a field must not take the whole page down
function safeRisk(p) {
  try {
    const { score } = riskScore(p);
    return Number.isFinite(score) ? score : null;
  } catch {
    return null;
  }
}

// Every figure for one group of patients and that group's appointments this week
function summarise(list, weekAppts) {
  const overdue = list.filter((p) => p.status === 'Overdue').length;
  const back = list.filter((p) => BACK_IN_CARE.includes(p.status)).length;
  const scores = list.map(safeRisk).filter((s) => s !== null);
  const completed = weekAppts.filter((a) => a.status === 'Completed').length;
  const missed = weekAppts.filter((a) => a.status === 'Missed').length;
  const closed = completed + missed;
  return {
    patients: list.length,
    overdue,
    overduePct: pct(overdue, list.length),
    back,
    backPct: pct(back, list.length),
    redFlags: list.filter((p) => p.call?.redFlag && !p.reviewed).length,
    labsWaiting: list.filter((p) => p.gapType === 'Pending Lab' && p.labUploaded && !p.reviewed).length,
    avgRisk: scores.length > 0 ? Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length) : null,
    calls: list.filter((p) => p.call).length,
    booked: weekAppts.length,
    completed,
    missed,
    closed,
    attendance: pct(completed, closed),
  };
}

function buildKpis(patients, appts, DOCTORS) {
  const weekStart = startOfWeek(todayISO());
  const weekEnd = addDays(weekStart, 6);
  // An appointment belongs to the doctor of its patient
  const doctorOf = new Map(patients.map((p) => [p.id, p.doctor]));
  const weekAppts = appts.filter((a) => a.status !== 'Cancelled' && a.date >= weekStart && a.date <= weekEnd);
  const names = DOCTORS.map((d) => d.name);

  const doctors = DOCTORS.map((d) => ({
    ...summarise(
      patients.filter((p) => p.doctor === d.name),
      weekAppts.filter((a) => doctorOf.get(a.patientId) === d.name),
    ),
    name: d.name,
    specialty: d.specialty,
    short: shortName(d.name),
  }));
  // Patients under a doctor who is not on the list still count in the clinic totals
  const other = summarise(
    patients.filter((p) => !names.includes(p.doctor)),
    weekAppts.filter((a) => !names.includes(doctorOf.get(a.patientId))),
  );

  return { weekStart, weekEnd, doctors, other, clinic: summarise(patients, weekAppts) };
}

// The closing sentence: who has the most overdue patients, who has the best
// back in care rate. Doctors with no patients are left out.
function closingSentence(doctors) {
  const usable = doctors.filter((d) => d.patients > 0);
  if (usable.length === 0) return 'No doctor has patients on the list yet, so there is nothing to compare.';
  if (usable.length === 1) {
    return `Only ${usable[0].name} has patients on the list, so there is too little data to compare doctors yet.`;
  }

  const maxOverdue = Math.max(...usable.map((d) => d.overdue));
  const mostOverdue = usable.filter((d) => d.overdue === maxOverdue);
  let overdueText;
  if (maxOverdue === 0) overdueText = 'No doctor has an overdue patient right now.';
  else if (mostOverdue.length > 1) overdueText = `${listNames(mostOverdue)} are tied for the most overdue patients, with ${maxOverdue} each.`;
  else overdueText = `${mostOverdue[0].name} has the most overdue patients, ${maxOverdue} of ${mostOverdue[0].patients}.`;

  // Compare exact shares (cross-multiplied), not the rounded percentages
  const ahead = (a, b) => a.back * b.patients - b.back * a.patients;
  const best = usable.reduce((a, b) => (ahead(b, a) > 0 ? b : a));
  const level = usable.filter((d) => ahead(d, best) === 0);
  let backText;
  if (best.back === 0) backText = 'No doctor has a patient back in care yet.';
  else if (level.length > 1) backText = `${listNames(level)} are tied for the best back in care rate at ${best.backPct}%.`;
  else backText = `${best.name} has the best back in care rate at ${best.backPct}%, ${best.back} of ${plural(best.patients, 'patient')}.`;

  return `${overdueText} ${backText}`;
}

const AXIS_TICK = { fontSize: 12, fill: 'var(--ink-3)' };
const BAR_LABEL = { position: 'top', fontSize: 12, fill: 'var(--ink-2)', formatter: (v) => `${v}%` };
const TOOLTIP_STYLE = {
  border: '1px solid var(--hair)',
  borderRadius: 8,
  boxShadow: 'var(--shadow)',
  fontSize: 12,
  padding: '8px 10px',
};

// One word per line, so three doctors still fit side by side on a phone
function DoctorTick({ x, y, payload }) {
  const words = String(payload?.value ?? '').split(/\s+/).filter(Boolean);
  return (
    <text x={x} y={y} textAnchor="middle" fontSize={12} fill="var(--ink-3)">
      {words.map((w, i) => (
        <tspan key={`${w}-${i}`} x={x} dy={i === 0 ? 12 : 14}>
          {w}
        </tspan>
      ))}
    </text>
  );
}

export default function DoctorKpis() {
  const { state } = useApp();
  const care = useCare();
  const k = useMemo(() => buildKpis(state.patients, state.appts, allDoctors(state)), [state.patients, state.appts, state.settings.doctors]);
  const { clinic, doctors, other } = k;

  const header = (
    <PageHeader
      title="Doctor KPIs"
      description="How each doctor's patients are doing on care continuity. The figures are live from the patient list and this week's calendar."
    />
  );

  if (doctors.length === 0) {
    return (
      <div className="page">
        {header}
        <SectionCard>
          <EmptyState icon={Stethoscope} title="No doctors to show" description="Doctor figures appear here once the clinic has doctors on its list." />
        </SectionCard>
      </div>
    );
  }

  if (clinic.patients === 0) {
    return (
      <div className="page">
        {header}
        <SectionCard>
          <EmptyState
            icon={Users}
            title="No patients under care yet"
            description="Each doctor's figures fill in as soon as patients are on the list."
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

  const withPatients = doctors.filter((d) => d.patients > 0).length;
  const chartData = doctors.map((d) => ({ name: d.name, short: d.short, overduePct: d.overduePct ?? 0, backPct: d.backPct ?? 0 }));
  const chartSummary = doctors
    .map((d) => (d.patients > 0 ? `${d.name}: ${d.overduePct}% overdue, ${d.backPct}% back in care` : `${d.name}: no patients`))
    .join('. ');
  const weekRange = `${fmtDate(k.weekStart)} to ${fmtDate(k.weekEnd)}`;

  return (
    <div className="page">
      {header}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Doctors" value={doctors.length} icon={Stethoscope} delta={withPatients} description="with patients on the list" />
        <StatCard
          label="Patients under care"
          value={clinic.patients}
          icon={Users}
          tone={clinic.overdue > 0 ? 'error' : 'neutral'}
          delta={clinic.overdue}
          description="overdue"
        />
        <StatCard
          label="Back in care"
          value={showPct(clinic.backPct)}
          icon={HeartPulse}
          tone="success"
          delta={clinic.back}
          description={`of ${plural(clinic.patients, 'patient')}`}
        />
        <StatCard
          label="This week's attendance"
          value={showPct(clinic.attendance)}
          icon={CalendarCheck}
          tone={clinic.closed > 0 ? 'success' : 'neutral'}
          delta={clinic.closed > 0 ? `${clinic.completed} of ${clinic.closed}` : DASH}
          description={clinic.closed > 0 ? 'visits attended' : 'no visits completed or missed yet'}
        />
      </div>

      <div className="kpi2-grid">
        {doctors.map((d) => (
          <DoctorCard key={d.name} d={d} care={care} />
        ))}
      </div>

      {other.patients > 0 && (
        <p className="kpi2-note">
          {other.patients === 1 ? '1 patient is' : `${other.patients} patients are`} under a doctor who is not on this list. They are counted in the clinic totals only.
        </p>
      )}

      <div className="kpi2-pair">
        <SectionCard
          title="Doctor comparison"
          description="Share of each doctor's patients who are overdue or back in care"
          icon={<SectionIcon icon={BarChart3} />}
          className="kpi2-section"
        >
          <ul className="kpi2-legend">
            <li>
              <i className="kpi2-swatch kpi2-swatch-red" /> Overdue
            </li>
            <li>
              <i className="kpi2-swatch kpi2-swatch-green" /> Back in care
            </li>
          </ul>
          <div className="kpi2-chart" role="img" aria-label={chartSummary}>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={chartData} margin={{ top: 18, right: 4, bottom: 0, left: 0 }} barGap={4} barCategoryGap="24%">
                <CartesianGrid vertical={false} stroke="var(--hair)" />
                <XAxis dataKey="short" interval={0} height={48} tick={<DoctorTick />} axisLine={false} tickLine={false} />
                <YAxis
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 75, 100]}
                  tickFormatter={(v) => `${v}%`}
                  width={40}
                  tick={AXIS_TICK}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'var(--surface-2)' }}
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(v, name) => [`${v}%`, name]}
                  labelFormatter={(label, payload) => payload?.[0]?.payload?.name ?? label}
                />
                <Bar dataKey="overduePct" name="Overdue" fill="var(--red)" radius={[4, 4, 0, 0]} maxBarSize={28} label={BAR_LABEL} isAnimationActive={false} />
                <Bar dataKey="backPct" name="Back in care" fill="var(--green)" radius={[4, 4, 0, 0]} maxBarSize={28} label={BAR_LABEL} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard
          title="This week by doctor"
          description={`Appointments from ${weekRange}, cancelled ones left out`}
          icon={<SectionIcon icon={CalendarDays} />}
          className="kpi2-section"
          flush
        >
          <div className="table-scroll">
            <table className="ptable ptable-compact kpi2-table">
              <thead>
                <tr>
                  <th>Doctor</th>
                  <th className="num">Booked</th>
                  <th className="num">Completed</th>
                  <th className="num">Missed</th>
                  <th className="num">Attendance</th>
                </tr>
              </thead>
              <tbody>
                {doctors.map((d) => (
                  <WeekRow key={d.name} name={d.name} sub={d.specialty} row={d} />
                ))}
                {other.booked > 0 && <WeekRow name="Other doctors" sub="Not on this list" row={other} />}
              </tbody>
              <tfoot>
                <WeekRow name="Whole clinic" row={clinic} />
              </tfoot>
            </table>
          </div>
        </SectionCard>
      </div>

      <p className="kpi2-closing">
        <Lightbulb size={16} aria-hidden="true" />
        <span>
          <b>In short.</b> {closingSentence(doctors)}
        </span>
      </p>
    </div>
  );
}

function DoctorCard({ d, care }) {
  const none = d.patients === 0;
  return (
    <Card className="kpi2-card">
      <div className="kpi2-card-head">
        <div className="kpi2-who">
          <h2>{d.name}</h2>
          <small>{d.specialty}</small>
        </div>
        {d.redFlags > 0 && <ToneBadge tone="error">{plural(d.redFlags, 'open red flag')}</ToneBadge>}
      </div>

      <div className="kpi2-meters">
        <Meter label="Overdue" tone="red" value={d.overduePct} caption={none ? 'No patients yet' : `${d.overdue} of ${plural(d.patients, 'patient')}`} />
        <Meter label="Back in care" tone="green" value={d.backPct} caption={none ? 'No patients yet' : `${d.back} of ${plural(d.patients, 'patient')}`} />
        <Meter
          label="Attendance this week"
          tone="brand"
          value={d.attendance}
          caption={d.closed > 0 ? `${d.completed} completed, ${d.missed} missed` : 'No visits completed or missed yet'}
        />
      </div>

      <dl className="kpi2-figs">
        <Figure label="Patients" value={d.patients} />
        <Figure label="Average risk score" value={d.avgRisk === null ? DASH : d.avgRisk} suffix={d.avgRisk === null ? '' : 'of 100'} />
        <Figure label="Open red flags" value={d.redFlags} tone={d.redFlags > 0 ? 'red' : ''} />
        <Figure label="Lab reports to review" value={d.labsWaiting} tone={d.labsWaiting > 0 ? 'amber' : ''} />
        <Figure label="AI calls made" value={d.calls} />
        <Figure label="Booked this week" value={d.booked} />
      </dl>

      <div className="kpi2-card-actions">
        <Btn variant="ghost" size="sm" onClick={() => care.goTo('directory', 'All')}>
          <Users size={14} /> View patients
        </Btn>
        {d.redFlags > 0 && (
          <Btn variant="outline-red" size="sm" onClick={() => care.goTo('severe')}>
            <ShieldAlert size={14} /> Review red flags
          </Btn>
        )}
      </div>
    </Card>
  );
}

function Meter({ label, tone, value, caption }) {
  return (
    <div className="kpi2-meter">
      <div className="kpi2-meter-top">
        <span>{label}</span>
        <b className={value === null ? 'kpi2-none' : ''}>{showPct(value)}</b>
      </div>
      <span className={`kpi2-bar kpi2-bar-${tone}`} aria-hidden="true">
        <i style={{ width: `${value ?? 0}%` }} />
      </span>
      <small>{caption}</small>
    </div>
  );
}

function Figure({ label, value, suffix, tone }) {
  return (
    <div className="kpi2-fig">
      <dt>{label}</dt>
      <dd className={tone ? `kpi2-fig-${tone}` : ''}>
        {value}
        {suffix && <small> {suffix}</small>}
      </dd>
    </div>
  );
}

function WeekRow({ name, sub, row }) {
  return (
    <tr>
      <td>
        <b>{name}</b>
        {sub && <small className="muted kpi2-sub">{sub}</small>}
      </td>
      <td className="num">{row.booked}</td>
      <td className="num">{row.completed}</td>
      <td className={`num ${row.missed > 0 ? 'text-red' : ''}`}>{row.missed}</td>
      <td className="num">
        <b className={row.attendance === null ? 'kpi2-none' : ''}>{showPct(row.attendance)}</b>
      </td>
    </tr>
  );
}
