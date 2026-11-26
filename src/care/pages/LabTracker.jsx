import './lab-tracker.css';
import { useMemo, useState } from 'react';
import {
  Search,
  SearchX,
  Hourglass,
  AlarmClock,
  FileCheck2,
  CircleCheck,
  ArrowRight,
  MessageCircle,
  PhoneCall,
  Check,
  UserRound,
  UserPlus,
  FileText,
  Stethoscope,
  FlaskConical,
  Info,
} from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { useCare } from '../CareTeam';
import { PageHeader, Card, StatCard, ToneBadge, EmptyState, Select } from '../../components/kit';
import { Btn, Avatar, WhatsAppPill } from '../../components/ui';
import { DOCTORS } from '../../data/seed';
import { todayISO, addDays, daysBetween, fmtDate, fullName } from '../../lib/utils';

// Every investigation is in exactly one stage. "Past due" is an awaited report
// whose due date has gone by.
function stageOf(p, today) {
  if (!p.labUploaded) return p.dueDate < today ? 'pastdue' : 'awaiting';
  return p.reviewed ? 'reviewed' : 'received';
}

const STAGE = {
  awaiting: { label: 'Awaiting report', tone: 'warning' },
  pastdue: { label: 'Past due', tone: 'error' },
  received: { label: 'Report received', tone: 'information' },
  reviewed: { label: 'Reviewed', tone: 'success' },
};

const isAwaited = (s) => s === 'awaiting' || s === 'pastdue';

const TABS = [
  { id: 'awaiting', label: 'Awaiting report', test: isAwaited },
  { id: 'pastdue', label: 'Past due', test: (s) => s === 'pastdue' },
  { id: 'received', label: 'Report received', test: (s) => s === 'received' },
  { id: 'reviewed', label: 'Reviewed', test: (s) => s === 'reviewed' },
  { id: 'all', label: 'All', test: () => true },
];

const EMPTY = {
  awaiting: { icon: Hourglass, title: 'No reports awaited', description: 'Every test that was ordered has its report in.' },
  pastdue: { icon: CircleCheck, title: 'Nothing is past due', description: 'Every awaited report is still within its due date.' },
  received: { icon: FileCheck2, title: 'No reports waiting for review', description: 'When a patient sends a report, it shows up here for the doctor.' },
  reviewed: { icon: CircleCheck, title: 'No reviewed reports yet', description: 'Reports the doctor has reviewed are listed here.' },
  all: { icon: FlaskConical, title: 'No investigations to track', description: 'Patients registered with a pending lab test or scan appear here.' },
};

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const testName = (p) => p.pendingLab || 'Lab test';

// Past due first (longest overdue first), then by due date
const byUrgency = (a, b) =>
  Number(b.stage === 'pastdue') - Number(a.stage === 'pastdue') ||
  (a.p.dueDate || '').localeCompare(b.p.dueDate || '') ||
  fullName(a.p).localeCompare(fullName(b.p));

export default function LabTracker() {
  const { state, dispatch, notify } = useApp();
  const care = useCare();
  const [tab, setTab] = useState('awaiting');
  const [q, setQ] = useState('');
  const [doctor, setDoctor] = useState('');
  const today = todayISO();

  // Clinic doctors first, then anyone else a patient has been assigned to
  const doctorNames = useMemo(
    () => [...new Set([...DOCTORS.map((d) => d.name), ...state.patients.map((p) => p.doctor).filter(Boolean)])],
    [state.patients],
  );

  const everyLab = useMemo(
    () =>
      state.patients
        .filter((p) => p.gapType === 'Pending Lab')
        .map((p) => {
          const stage = stageOf(p, today);
          return { p, stage, late: stage === 'pastdue' ? daysBetween(p.dueDate, today) : 0 };
        }),
    [state.patients, today],
  );
  const labs = doctor ? everyLab.filter(({ p }) => p.doctor === doctor) : everyLab;

  const count = (list, tabId) => {
    const { test } = TABS.find((t) => t.id === tabId);
    return list.filter((x) => test(x.stage)).length;
  };
  const awaited = count(labs, 'awaiting');
  const pastDue = labs.filter((x) => x.stage === 'pastdue');
  const received = count(labs, 'received');
  const reviewed = count(labs, 'reviewed');
  const longestLate = pastDue.reduce((max, x) => Math.max(max, x.late), 0);
  const weekAhead = addDays(today, 7);
  const dueSoon = labs.filter((x) => x.stage === 'awaiting' && x.p.dueDate <= weekAhead).length;
  const reviewedPct = labs.length ? Math.round((reviewed / labs.length) * 100) : 0;

  const term = q.trim().toLowerCase();
  const inTab = labs.filter((x) => TABS.find((t) => t.id === tab).test(x.stage));
  const rows = inTab.filter(({ p }) => !term || `${fullName(p)} ${testName(p)}`.toLowerCase().includes(term)).sort(byUrgency);
  const withOtherDoctors = doctor ? count(everyLab, tab) - inTab.length : 0;

  const markReviewed = (p) => {
    dispatch({ type: 'MARK_REVIEWED', id: p.id });
    notify(`${testName(p)} report for ${fullName(p)} marked as reviewed`);
  };

  const steps = [
    {
      id: 'awaiting',
      label: 'Awaiting report',
      count: awaited,
      hint: pastDue.length > 0 ? `${pastDue.length} past due` : 'Test ordered, report not in yet',
      alert: pastDue.length > 0,
      on: tab === 'awaiting' || tab === 'pastdue',
    },
    { id: 'received', label: 'Report received', count: received, hint: 'Waiting for the doctor to review', on: tab === 'received' },
    { id: 'reviewed', label: 'Reviewed', count: reviewed, hint: 'The doctor has seen the report', on: tab === 'reviewed' },
  ];

  const empty = EMPTY[tab];

  return (
    <div className="page">
      <PageHeader
        title="Lab tracker"
        description="Every lab test and scan, from the day it is ordered until the doctor has reviewed the report."
        actions={
          <Select value={doctor} onChange={(e) => setDoctor(e.target.value)} aria-label="Filter by doctor" className="w-[190px]">
            <option value="">All doctors</option>
            {doctorNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </Select>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Awaiting report"
          value={awaited}
          icon={Hourglass}
          delta={awaited > 0 ? dueSoon : undefined}
          description={awaited > 0 ? 'due in the next 7 days' : 'No reports awaited'}
          onClick={() => setTab('awaiting')}
        />
        <StatCard
          label="Past due"
          value={pastDue.length}
          icon={AlarmClock}
          tone={pastDue.length > 0 ? 'error' : 'neutral'}
          delta={pastDue.length > 0 ? plural(longestLate, 'day') : undefined}
          description={pastDue.length > 0 ? 'longest wait' : 'Nothing is past due'}
          onClick={() => setTab('pastdue')}
        />
        <StatCard
          label="Report received"
          value={received}
          icon={FileCheck2}
          description={received > 0 ? 'Waiting for doctor review' : 'Nothing waiting for review'}
          onClick={() => setTab('received')}
        />
        <StatCard
          label="Reviewed"
          value={reviewed}
          icon={CircleCheck}
          tone="success"
          delta={labs.length > 0 ? `${reviewedPct}%` : undefined}
          description={labs.length > 0 ? (doctor ? "of this doctor's investigations" : 'of all investigations') : 'No investigations yet'}
          onClick={() => setTab('reviewed')}
        />
      </div>

      <Card className="lab-flow-card">
        <ol className="lab-flow" aria-label="Stages of an investigation">
          {steps.map((s, i) => (
            <li key={s.id} className="lab-flow-item">
              {i > 0 && (
                <span className="lab-flow-arrow" aria-hidden="true">
                  <ArrowRight size={16} />
                </span>
              )}
              <button
                type="button"
                className={`lab-step ${s.on ? 'lab-step-on' : ''}`}
                aria-pressed={s.on}
                aria-label={`Step ${i + 1}, ${s.label}: ${s.count}. ${s.hint}. Show these in the list.`}
                onClick={() => setTab(s.id)}
              >
                <span className="lab-step-num">{i + 1}</span>
                <span className="lab-step-text">
                  <span className="lab-step-label">{s.label}</span>
                  <span className={`lab-step-hint ${s.alert ? 'lab-step-alert' : ''}`}>{s.hint}</span>
                </span>
                <b className="lab-step-count">{s.count}</b>
              </button>
            </li>
          ))}
        </ol>
      </Card>

      <div className="card table-card">
        <div className="tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
              {t.label} <span>{count(labs, t.id)}</span>
            </button>
          ))}
        </div>

        <div className="toolbar toolbar-row">
          <label className="search">
            <Search size={16} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search patient or test" aria-label="Search by patient name or test name" />
          </label>
          <span className="lab-shown">
            Showing {rows.length} of {plural(labs.length, 'investigation')}
          </span>
        </div>

        <div className="lab-list-wrap">
          {rows.length === 0 ? (
            term ? (
              <EmptyState
                icon={SearchX}
                title="No investigations match"
                description="Try a different patient name or test name."
                action={
                  <Btn variant="ghost" size="sm" onClick={() => setQ('')}>
                    Clear search
                  </Btn>
                }
              />
            ) : withOtherDoctors > 0 ? (
              <EmptyState
                icon={empty.icon}
                title={`${empty.title} for ${doctor}`}
                description={`${plural(withOtherDoctors, 'investigation')} in this list ${withOtherDoctors === 1 ? 'is' : 'are'} with other doctors.`}
                action={
                  <Btn variant="ghost" size="sm" onClick={() => setDoctor('')}>
                    Show all doctors
                  </Btn>
                }
              />
            ) : (
              <EmptyState
                icon={empty.icon}
                title={empty.title}
                description={empty.description}
                action={
                  tab === 'all' ? (
                    <Btn variant="ghost" size="sm" onClick={() => care.goTo('register')}>
                      <UserPlus size={13} /> Register a patient
                    </Btn>
                  ) : undefined
                }
              />
            )
          ) : (
            <ul className="lab-list">
              {rows.map(({ p, stage, late }) => {
                const name = fullName(p);
                const meta = STAGE[stage];
                return (
                  <li key={p.id} className="lab-row">
                    <div className="lab-main">
                      <b className="lab-test">{testName(p)}</b>
                      <div className="lab-sub">
                        <button type="button" className="lab-who" onClick={() => care.openDetail(p.id)} aria-label={`Open ${name}`}>
                          <Avatar p={p} size={24} />
                          <span>{name}</span>
                        </button>
                        {p.doctor && (
                          <span className="lab-doc">
                            <Stethoscope size={12} aria-hidden="true" /> {p.doctor}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="lab-meta">
                      <div className="lab-stage">
                        <ToneBadge tone={meta.tone}>{meta.label}</ToneBadge>
                      </div>
                      <div className="lab-due">
                        <span>{stage === 'awaiting' && p.dueDate === today ? 'Due today' : `Due ${fmtDate(p.dueDate)}`}</span>
                        {stage === 'pastdue' && <span className="lab-late">{plural(late, 'day')} past due</span>}
                      </div>
                      <div className="lab-info">
                        {p.labUploaded && p.labFile && (
                          <span className="lab-file" title="Uploaded report">
                            <FileText size={13} aria-hidden="true" /> {p.labFile}
                          </span>
                        )}
                        <span className="lab-wa">
                          <span className="lab-wa-label">WhatsApp</span>
                          <WhatsAppPill status={p.whatsapp?.status || 'Not sent'} plain />
                        </span>
                      </div>
                    </div>

                    <div className="lab-actions">
                      {isAwaited(stage) && (
                        <>
                          <Btn variant="wa" size="sm" onClick={() => care.openWhatsApp(p.id)}>
                            <MessageCircle size={13} /> Remind on WhatsApp
                          </Btn>
                          {p.status === 'Overdue' && (
                            <Btn variant="primary" size="sm" onClick={() => care.openCall(p.id)}>
                              <PhoneCall size={13} /> AI call
                            </Btn>
                          )}
                        </>
                      )}
                      {stage === 'received' && (
                        <Btn variant="primary" size="sm" onClick={() => markReviewed(p)}>
                          <Check size={13} /> Mark reviewed
                        </Btn>
                      )}
                      {!isAwaited(stage) && (
                        <Btn variant="ghost" size="sm" onClick={() => care.openDetail(p.id)}>
                          <UserRound size={13} /> Open patient
                        </Btn>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <p className="lab-note">
          <Info size={14} aria-hidden="true" />
          <span>Patients can upload a report from the patient view or send it on WhatsApp, and it then appears here for the doctor to review.</span>
        </p>
      </div>
    </div>
  );
}
