import './intake-analysis.css';
import { useMemo, useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';
import { Users, UserPlus, UserCheck, ShieldAlert, ClipboardList, CalendarRange, CircleUser, MapPin, HeartPulse, BarChart3, Lightbulb, ChevronRight, Hourglass } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { useCare } from '../CareTeam';
import { PageHeader, SectionCard, SectionIcon, StatCard, EmptyState, Select } from '../../components/kit';
import { Btn } from '../../components/ui';
import { GAP_TYPES } from '../../lib/utils';
import { DOCTORS } from '../../data/seed';

const RISK_LEVELS = ['High', 'Moderate', 'Low'];
const RISK_COLORS = { High: 'var(--red)', Moderate: 'var(--amber)', Low: 'var(--green)' };
const GENDERS = ['Female', 'Male', 'Other'];
const NOT_RECORDED = 'Not recorded';
const TOP_CITIES = 8;
// Below this many patients the closing sentence does not call a pattern
const MIN_PATIENTS = 5;
const SENIOR_AGE = 60;

// The patient list's own filter names for each care gap type
const DIRECTORY_FILTER = {
  'Missed Appointment': 'Missed Appointments',
  'Pending Lab': 'Pending Labs',
  'Overdue Follow-up': 'Overdue Follow-ups',
};

const AGE_BANDS = [
  { label: 'Under 30', below: 30 },
  { label: '30 to 44', below: 45 },
  { label: '45 to 59', below: 60 },
  { label: '60 to 74', below: 75 },
  { label: '75 and above', below: Infinity },
];

// Checked in this order: a condition that fits several families goes to the first.
// "bp" is matched as a whole word so that conditions such as BPH are not counted as hypertension.
const FAMILIES = [
  { label: 'Diabetes', match: /diabetes/ },
  { label: 'Hypertension', match: /hypertension|\bbp\b/ },
  { label: 'Heart', match: /heart|angioplasty|fibrillation|cardiac/ },
  { label: 'Thyroid', match: /thyroid/ },
  { label: "Women's health", match: /prenatal|pregnan|pcos/ },
  { label: 'Lung', match: /copd|asthma/ },
];
const OTHER_FAMILY = 'Other';

const pct = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const capFirst = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function ageOf(p) {
  if (p.age === '' || p.age === null || p.age === undefined) return null;
  const n = Number(p.age);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function ageBandOf(p) {
  const age = ageOf(p);
  return age === null ? null : AGE_BANDS.find((b) => age < b.below).label;
}

function familyOf(p) {
  const text = String(p.condition ?? '').toLowerCase();
  return FAMILIES.find((f) => f.match.test(text))?.label ?? OTHER_FAMILY;
}

const registeredOnCura = (p) => (p.timeline || []).some((t) => typeof t.text === 'string' && t.text.startsWith('Registered on Cura AI'));

// One row per known key. Anything that matches none of the keys is counted in
// a final "Not recorded" row so the counts always add up to the patients in view.
function rowsFor(list, keys, keyOf, { keepZero = false, ranked = true, decorate } = {}) {
  let rows = keys.map((key) => ({ key, label: key, count: list.filter((p) => keyOf(p) === key).length, ...decorate?.(key) }));
  if (!keepZero) rows = rows.filter((r) => r.count > 0);
  if (ranked) rows.sort((a, b) => b.count - a.count);
  const rest = list.filter((p) => !keys.includes(keyOf(p))).length;
  if (rest > 0) rows.push({ key: '__missing', label: NOT_RECORDED, count: rest, catchAll: true });
  return rows;
}

function cityRows(list) {
  const groups = new Map();
  let missing = 0;
  list.forEach((p) => {
    const name = String(p.city ?? '').trim();
    if (!name || name === '—' || name === '-') {
      missing += 1;
      return;
    }
    const key = name.toLowerCase();
    const g = groups.get(key) || { key, label: name, count: 0 };
    g.count += 1;
    groups.set(key, g);
  });
  const ranked = [...groups.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  const rows = ranked.slice(0, TOP_CITIES);
  const rest = ranked.slice(TOP_CITIES);
  if (rest.length > 0) {
    rows.push({
      key: '__other',
      label: 'Other cities',
      note: rest.length === 1 ? '1 city' : `${rest.length} cities`,
      count: rest.reduce((sum, c) => sum + c.count, 0),
      catchAll: true,
    });
  }
  if (missing > 0) rows.push({ key: '__missing', label: NOT_RECORDED, count: missing, catchAll: true });
  return { rows, cityCount: ranked.length };
}

function buildView(patients) {
  const total = patients.length;
  const ages = patients.map(ageOf).filter((a) => a !== null);
  const high = patients.filter((p) => p.risk === 'High').length;
  const seniors = patients.filter((p) => ageOf(p) !== null && ageOf(p) >= SENIOR_AGE);
  const younger = patients.filter((p) => ageOf(p) !== null && ageOf(p) < SENIOR_AGE);
  const city = cityRows(patients);

  return {
    total,
    high,
    highPct: pct(high, total),
    averageAge: ages.length > 0 ? Math.round(ages.reduce((sum, a) => sum + a, 0) / ages.length) : null,
    youngest: ages.length > 0 ? Math.min(...ages) : null,
    oldest: ages.length > 0 ? Math.max(...ages) : null,
    registered: patients.filter(registeredOnCura).length,
    seniors: { count: seniors.length, high: seniors.filter((p) => p.risk === 'High').length },
    younger: { count: younger.length, high: younger.filter((p) => p.risk === 'High').length },
    gap: rowsFor(patients, GAP_TYPES, (p) => p.gapType, { keepZero: true, decorate: (key) => ({ filter: DIRECTORY_FILTER[key] }) }),
    risk: rowsFor(patients, RISK_LEVELS, (p) => p.risk, { decorate: (key) => ({ label: `${key} risk`, color: RISK_COLORS[key] }) }),
    age: rowsFor(patients, AGE_BANDS.map((b) => b.label), ageBandOf, { keepZero: true, ranked: false }),
    gender: rowsFor(patients, GENDERS, (p) => p.gender),
    city: city.rows,
    cityCount: city.cityCount,
    family: rowsFor(patients, [...FAMILIES.map((f) => f.label), OTHER_FAMILY], familyOf, { decorate: (key) => ({ catchAll: key === OTHER_FAMILY }) }),
    riskByGap: GAP_TYPES.map((gap) => {
      const inGap = patients.filter((p) => p.gapType === gap);
      const row = { name: gap };
      RISK_LEVELS.forEach((level) => {
        row[level] = inGap.filter((p) => p.risk === level).length;
      });
      return row;
    }),
  };
}

// The closing sentence: the single largest named group across the breakdowns,
// then how risk differs for patients aged 60 and above.
function describePattern(v) {
  if (v.total < MIN_PATIENTS) {
    return {
      lead: 'Too little data.',
      text: `Only ${plural(v.total, 'patient')} in view. A pattern is described once there are at least ${MIN_PATIENTS}.`,
    };
  }

  const dimensions = [
    { noun: 'care gap type', rows: v.gap, subject: (r) => r.label },
    { noun: 'age band', rows: v.age, subject: (r) => `the ${r.label.toLowerCase()} age band` },
    { noun: 'city', rows: v.city, subject: (r) => r.label },
    { noun: 'condition family', rows: v.family, subject: (r) => r.label },
  ];

  let best = null;
  dimensions.forEach((d) => {
    const named = d.rows.filter((r) => !r.catchAll && r.count > 0);
    if (named.length === 0) return;
    const top = Math.max(...named.map((r) => r.count));
    const leaders = named.filter((r) => r.count === top);
    // Three or more level groups is a spread, not a pattern
    if (leaders.length > 2) return;
    if (!best || top > best.top) best = { d, top, leaders };
  });

  const sentences = [];
  if (!best) {
    sentences.push('Patients are spread evenly across care gaps, age bands, cities and conditions, so no single group stands out.');
  } else {
    const { d, top, leaders } = best;
    const share = pct(top, v.total);
    if (leaders.length === 1) {
      sentences.push(`${capFirst(d.subject(leaders[0]))} accounts for ${top} of ${v.total} patients (${share}%), the largest share of any ${d.noun}.`);
    } else {
      sentences.push(
        `${capFirst(d.subject(leaders[0]))} and ${d.subject(leaders[1])} are level with ${top} of ${v.total} patients each (${share}%), the largest share of any ${d.noun}.`,
      );
    }
  }

  const { seniors, younger } = v;
  if (seniors.count === 0 && younger.count > 0) {
    sentences.push(`No patient in view is aged ${SENIOR_AGE} or above.`);
  } else if (seniors.count === 1) {
    sentences.push(`The one patient aged ${SENIOR_AGE} and above ${seniors.high === 1 ? 'is' : 'is not'} at high clinical risk.`);
  } else if (seniors.count > 1) {
    const found = seniors.high === 0 ? 'none are' : `${seniors.high} (${pct(seniors.high, seniors.count)}%) ${seniors.high === 1 ? 'is' : 'are'}`;
    const against = younger.count > 0 ? `, against ${pct(younger.high, younger.count)}% of those under ${SENIOR_AGE}` : '';
    sentences.push(`Of the ${seniors.count} patients aged ${SENIOR_AGE} and above, ${found} at high clinical risk${against}.`);
  }

  return { lead: 'Clearest pattern.', text: sentences.join(' ') };
}

const AXIS_TICK = { fontSize: 12, fill: 'var(--ink-3)' };

// Care gap names are long, so each one is set on two lines under its bar
function GapTick({ x, y, payload }) {
  const [first, ...rest] = String(payload.value).split(' ');
  return (
    <text x={x} y={y} textAnchor="middle" fontSize={12} fill="var(--ink-3)">
      <tspan x={x} dy="1em">
        {first}
      </tspan>
      {rest.length > 0 && (
        <tspan x={x} dy="1.25em">
          {rest.join(' ')}
        </tspan>
      )}
    </text>
  );
}

export default function IntakeAnalysis() {
  const { state } = useApp();
  const care = useCare();
  const [doctor, setDoctor] = useState('');

  const v = useMemo(() => buildView(state.patients.filter((p) => !doctor || p.doctor === doctor)), [state.patients, doctor]);
  const pattern = describePattern(v);

  const header = (
    <PageHeader
      title="Intake analysis"
      description="Who the clinic's care-gap patients are, by care gap, risk, age, city and condition, so the team can see where gaps come from."
      actions={
        <>
          <Select value={doctor} onChange={(e) => setDoctor(e.target.value)} aria-label="Filter by doctor" className="w-[190px]">
            <option value="">All doctors</option>
            {DOCTORS.map((d) => (
              <option key={d.name} value={d.name}>
                {d.name}
              </option>
            ))}
          </Select>
          <Btn variant="primary" onClick={() => care.goTo('register')}>
            <UserPlus size={15} /> Register patient
          </Btn>
        </>
      }
    />
  );

  const stats = (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <StatCard label="Patients tracked" value={v.total} icon={Users} description={doctor || 'All doctors'} />
      <StatCard
        label="Average age"
        value={v.averageAge === null ? '—' : v.averageAge}
        icon={Hourglass}
        description={v.averageAge === null ? 'No ages on record' : `Youngest ${v.youngest}, oldest ${v.oldest}`}
      />
      <StatCard label="High clinical risk" value={v.high} icon={ShieldAlert} tone={v.high > 0 ? 'error' : 'neutral'} delta={`${v.highPct}%`} description="of patients" />
      <StatCard label="Registered through Cura AI" value={v.registered} icon={UserCheck} description="Added with the Register patient form" />
    </div>
  );

  if (v.total === 0) {
    return (
      <div className="page">
        {header}
        {stats}
        <SectionCard>
          {doctor ? (
            <EmptyState
              icon={Users}
              title={`No patients under ${doctor}`}
              description="Choose another doctor, or show all doctors to see the full breakdown."
              action={
                <Btn variant="ghost" onClick={() => setDoctor('')}>
                  Show all doctors
                </Btn>
              }
            />
          ) : (
            <EmptyState
              icon={Users}
              title="No patients to analyse"
              description="The breakdown fills in as soon as patients with a care gap are on the list."
              action={
                <Btn variant="primary" onClick={() => care.goTo('register')}>
                  <UserPlus size={15} /> Register patient
                </Btn>
              }
            />
          )}
        </SectionCard>
      </div>
    );
  }

  const openGap = (filter) => care.goTo('directory', filter);

  const cards = [
    {
      id: 'gap',
      title: 'By care gap type',
      description: doctor ? 'Select a row to open the patient list. The list covers all doctors.' : 'Select a row to open those patients in the patient list',
      icon: ClipboardList,
      first: 'Care gap',
      rows: v.gap,
      onPick: openGap,
    },
    {
      id: 'risk',
      title: 'By clinical risk',
      description: 'The risk level on each patient record',
      icon: ShieldAlert,
      first: 'Risk level',
      rows: v.risk,
    },
    {
      id: 'age',
      title: 'By age band',
      description: 'Youngest to oldest',
      icon: CalendarRange,
      first: 'Age',
      rows: v.age,
    },
    {
      id: 'gender',
      title: 'By gender',
      description: 'As recorded at registration',
      icon: CircleUser,
      first: 'Gender',
      rows: v.gender,
    },
    {
      id: 'city',
      title: 'By city',
      description: v.cityCount > TOP_CITIES ? `The top ${TOP_CITIES} of ${v.cityCount} cities patients come from` : 'Where patients come from',
      icon: MapPin,
      first: 'City',
      rows: v.city,
    },
    {
      id: 'family',
      title: 'By condition family',
      description: 'Conditions grouped by keywords in the diagnosis',
      icon: HeartPulse,
      first: 'Condition',
      rows: v.family,
    },
  ];

  const chartSummary = v.riskByGap
    .map((g) => `${g.name}: ${RISK_LEVELS.map((level) => `${g[level]} ${level.toLowerCase()} risk`).join(', ')}`)
    .join('. ');

  return (
    <div className="page">
      {header}
      {stats}

      <div className="grid gap-4 lg:grid-cols-2">
        {cards.map((c) => (
          <SectionCard key={c.id} title={c.title} description={c.description} icon={<SectionIcon icon={c.icon} />} className="ink-card" flush>
            <Breakdown first={c.first} rows={c.rows} total={v.total} onPick={c.onPick} />
          </SectionCard>
        ))}
      </div>

      <SectionCard
        title="Risk by care gap type"
        description="How clinical risk is spread within each kind of care gap"
        icon={<SectionIcon icon={BarChart3} />}
        className="ink-card"
      >
        <div className="ink-chart" role="img" aria-label={chartSummary}>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={v.riskByGap} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap="30%">
              <CartesianGrid vertical={false} stroke="var(--hair)" />
              <XAxis dataKey="name" tick={<GapTick />} interval={0} height={44} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} width={28} tick={AXIS_TICK} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: 'var(--surface-2)' }} formatter={(value, name) => [plural(value, 'patient'), name]} />
              <Legend iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12, paddingTop: 8 }} formatter={(value) => <span className="ink-legend-text">{value}</span>} />
              <Bar dataKey="High" name="High risk" stackId="risk" fill="var(--red)" maxBarSize={64} isAnimationActive={false} />
              <Bar dataKey="Moderate" name="Moderate risk" stackId="risk" fill="var(--amber)" maxBarSize={64} isAnimationActive={false} />
              <Bar dataKey="Low" name="Low risk" stackId="risk" fill="var(--green)" maxBarSize={64} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </SectionCard>

      <p className="ink-finding">
        <Lightbulb size={16} aria-hidden="true" />
        <span>
          <b>{pattern.lead}</b> {pattern.text}
        </span>
      </p>
    </div>
  );
}

// Ranked list: label, count, share of the patients in view, and a thin bar.
// The bar is drawn against the largest row so small groups stay readable.
function Breakdown({ first, rows, total, onPick }) {
  const max = Math.max(...rows.map((r) => r.count), 1);
  return (
    <div className={`ink-breakdown ${onPick ? 'ink-linked' : ''}`}>
      <div className="ink-head" aria-hidden="true">
        <span>{first}</span>
        <span>Patients</span>
        <span>Share</span>
        {onPick && <span />}
      </div>
      <ul className="ink-list">
        {rows.map((r) => {
          const share = pct(r.count, total);
          const linked = Boolean(onPick && r.filter);
          const body = (
            <>
              <span className="ink-row-top">
                <span className="ink-row-label">
                  {r.label}
                  {r.note && <small>{r.note}</small>}
                </span>
                <b className="ink-row-count">
                  {r.count}
                  <span className="sr-only"> {r.count === 1 ? 'patient' : 'patients'},</span>
                </b>
                <small className="ink-row-share">{share}%</small>
                {onPick && <span className="ink-row-go">{linked && <ChevronRight size={14} aria-hidden="true" />}</span>}
              </span>
              <span className="ink-bar" aria-hidden="true">
                <i style={{ width: `${(r.count / max) * 100}%`, background: r.color || 'var(--brand)' }} />
              </span>
            </>
          );
          return (
            <li key={r.key} className={r.count === 0 ? 'ink-zero' : ''}>
              {linked ? (
                <button
                  type="button"
                  className="ink-row ink-row-link"
                  onClick={() => onPick(r.filter)}
                  aria-label={`${r.label}: ${plural(r.count, 'patient')}, ${share}%. Open in the patient list.`}
                >
                  {body}
                </button>
              ) : (
                <div className="ink-row">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
