import './severe-patients.css';
import { useState } from 'react';
import { Siren, ShieldAlert, Clock3, PhoneOff, MessageCircle, PhoneCall, UserRound, Check, ListPlus, ListChecks, CircleCheck, Info, Stethoscope, Gauge } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { useCare } from '../CareTeam';
import { PageHeader, SectionCard, SectionIcon, StatCard, ToneBadge, EmptyState, Select } from '../../components/kit';
import { Btn, Avatar, RiskBadge, StatusPill } from '../../components/ui';
import { DOCTORS } from '../../data/seed';
import { riskScore } from '../../lib/risk';
import { fullName, daysOverdue, daysBetween, fmtLongDate, todayISO } from '../../lib/utils';

const SEVERE_AT = 60; // same cut-off as the red band in riskScore
const BAND_COLOR = { red: 'var(--red)', amber: 'var(--amber)', green: 'var(--green)' };

const isOpenFlag = (p) => Boolean(p.call?.redFlag && !p.reviewed);
const followUpText = (p) => `Call back ${fullName(p)} about worsening symptoms`;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function calledAgo(iso, today) {
  const n = daysBetween(iso, today);
  if (n <= 0) return 'today';
  if (n === 1) return 'yesterday';
  return `${n} days ago`;
}

export default function SeverePatients() {
  const { state, dispatch, notify } = useApp();
  const care = useCare();
  const [doctor, setDoctor] = useState('');
  const [addedTasks, setAddedTasks] = useState(() => new Set());
  const today = todayISO();

  // Clinic doctors first, then anyone else a patient has been assigned to
  const doctorNames = [...new Set([...DOCTORS.map((d) => d.name), ...state.patients.map((p) => p.doctor).filter(Boolean)])];

  const allOpenFlags = state.patients.filter(isOpenFlag).length;
  const scored = state.patients.filter((p) => !doctor || p.doctor === doctor).map((p) => ({ p, risk: riskScore(p) }));

  // Section 1: longest wait first
  const flags = scored.filter(({ p }) => isOpenFlag(p)).sort((a, b) => a.p.call.at.localeCompare(b.p.call.at));
  const flagsElsewhere = allOpenFlags - flags.length;
  const longestWait = flags.length ? daysBetween(flags[0].p.call.at, today) : 0;

  // Section 2: everyone at 60 or above who is not already shown as a red flag
  const severe = scored.filter(({ risk }) => risk.score >= SEVERE_AT);
  const ranked = severe
    .filter(({ p }) => !isOpenFlag(p))
    .sort((a, b) => b.risk.score - a.risk.score || daysOverdue(b.p) - daysOverdue(a.p) || fullName(a.p).localeCompare(fullName(b.p)));
  const severeFlagged = severe.length - ranked.length;

  const highOverdue = scored.filter(({ p }) => p.risk === 'High' && p.status === 'Overdue');
  const highOverdueNoReply = highOverdue.filter(({ p }) => p.whatsapp?.status === 'No reply').length;
  const notCalled = severe.filter(({ p }) => !p.call);
  const notCalledOverdue = notCalled.filter(({ p }) => p.status === 'Overdue').length;
  const severePct = Math.round((severe.length / Math.max(scored.length, 1)) * 100);

  const hasOpenTask = (p) => addedTasks.has(p.id) || state.tasks.some((t) => t.patientId === p.id && !t.done && t.text === followUpText(p));

  const markReviewed = (p) => {
    dispatch({ type: 'MARK_REVIEWED', id: p.id });
    notify(`${fullName(p)} marked as reviewed`);
  };

  const addFollowUp = (p) => {
    dispatch({ type: 'ADD_TASK', task: { text: followUpText(p), due: todayISO(), patientId: p.id, source: 'Manual' } });
    setAddedTasks((prev) => new Set(prev).add(p.id));
    notify(`Follow-up task added for ${fullName(p)}, due today`);
  };

  return (
    <div className="page">
      <PageHeader
        title="Red flags & severe patients"
        badge={
          allOpenFlags > 0 ? (
            <ToneBadge tone="error">
              {plural(allOpenFlags, 'red flag')} waiting for a doctor
            </ToneBadge>
          ) : (
            <ToneBadge tone="success">No open red flags</ToneBadge>
          )
        }
        description="The patients who most need a person to act now: open red flags first, then the highest risk scores."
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
          label="Open red flags"
          value={flags.length}
          icon={Siren}
          tone="error"
          delta={flags.length ? (longestWait > 0 ? plural(longestWait, 'day') : 'Today') : undefined}
          description={flags.length ? (longestWait > 0 ? 'longest wait' : 'oldest call') : 'Nothing waiting for a doctor'}
        />
        <StatCard
          label="Severe patients"
          value={severe.length}
          icon={ShieldAlert}
          tone={severe.length > 0 ? 'warning' : 'neutral'}
          delta={`${severePct}%`}
          description={doctor ? "of this doctor's patients" : 'of all patients'}
        />
        <StatCard
          label="High risk and overdue"
          value={highOverdue.length}
          icon={Clock3}
          tone={highOverdueNoReply > 0 ? 'error' : 'neutral'}
          delta={highOverdueNoReply}
          description="no reply on WhatsApp"
        />
        <StatCard
          label="Not yet called"
          value={notCalled.length}
          icon={PhoneOff}
          tone={notCalledOverdue > 0 ? 'warning' : 'neutral'}
          delta={notCalledOverdue}
          description="overdue, can get an AI call"
        />
      </div>

      <SectionCard
        title="Red flags waiting for a doctor"
        description={
          flags.length === 0
            ? 'Nothing open'
            : `${plural(flags.length, 'patient')} reported worsening symptoms on an AI call, longest wait first`
        }
        icon={<SectionIcon icon={Siren} />}
        actions={
          <Btn variant="ghost" size="sm" onClick={() => care.goTo('tasks')}>
            <ListChecks size={13} /> View tasks
          </Btn>
        }
        flush={flags.length === 0}
      >
        {flags.length === 0 ? (
          doctor && flagsElsewhere > 0 ? (
            <EmptyState
              icon={CircleCheck}
              title={`No red flags for ${doctor}`}
              description={`${plural(flagsElsewhere, 'red flag')} ${flagsElsewhere === 1 ? 'is' : 'are'} waiting for other doctors.`}
              action={
                <Btn variant="ghost" size="sm" onClick={() => setDoctor('')}>
                  Show all doctors
                </Btn>
              }
            />
          ) : (
            <EmptyState
              icon={CircleCheck}
              title="No red flags waiting"
              description="When a patient reports worsening symptoms on an AI call, they appear here for a doctor to review."
            />
          )
        ) : (
          <ul className="sev-flags">
            {flags.map(({ p }) => {
              const name = fullName(p);
              const taskAdded = hasOpenTask(p);
              return (
                <li key={p.id} className="sev-flag">
                  <div className="sev-flag-head">
                    <Avatar p={p} size={40} />
                    <div className="sev-flag-who">
                      <b>{name}</b>
                      <small>{[p.age ? `${p.age} years` : null, p.condition].filter(Boolean).join(', ')}</small>
                      <small className="sev-flag-doc">
                        <Stethoscope size={12} aria-hidden="true" /> {p.doctor}
                      </small>
                    </div>
                    <ToneBadge tone="error">Red flag</ToneBadge>
                  </div>

                  <div className="sev-flag-summary">
                    <span className="sev-flag-label">AI call summary</span>
                    <p>{p.call.summary || 'No summary was recorded for this call.'}</p>
                  </div>

                  <div className="sev-flag-when">
                    <Clock3 size={13} aria-hidden="true" />
                    <span>
                      Called {fmtLongDate(p.call.at)} ({calledAgo(p.call.at, today)})
                    </span>
                  </div>

                  <div className="sev-flag-actions">
                    <Btn variant="primary" size="sm" onClick={() => care.openDetail(p.id)}>
                      <UserRound size={13} /> Open patient
                    </Btn>
                    <Btn variant="wa" size="sm" onClick={() => care.openWhatsApp(p.id)}>
                      <MessageCircle size={13} /> Send WhatsApp
                    </Btn>
                    <Btn variant="ghost" size="sm" onClick={() => markReviewed(p)}>
                      <Check size={13} /> Mark reviewed
                    </Btn>
                    <Btn variant="ghost" size="sm" disabled={taskAdded} onClick={() => addFollowUp(p)}>
                      {taskAdded ? <Check size={13} /> : <ListPlus size={13} />}
                      {taskAdded ? 'Follow-up task added' : 'Add follow-up task'}
                    </Btn>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>

      <SectionCard
        title="Severe patients by risk score"
        description={
          ranked.length === 0
            ? `No one else is at ${SEVERE_AT} or above`
            : `${plural(ranked.length, 'patient')} scoring ${SEVERE_AT} or above, highest first${severeFlagged > 0 ? `. ${severeFlagged} more listed under red flags` : ''}`
        }
        icon={<SectionIcon icon={Gauge} />}
        actions={
          <Btn variant="ghost" size="sm" onClick={() => care.goTo('directory', 'High Risk')}>
            View high risk
          </Btn>
        }
        flush
      >
        {ranked.length === 0 ? (
          <EmptyState
            icon={CircleCheck}
            title={doctor ? `No severe patients for ${doctor}` : 'No severe patients'}
            description={
              severeFlagged > 0
                ? `The ${plural(severeFlagged, 'patient')} at ${SEVERE_AT} or above ${severeFlagged === 1 ? 'is' : 'are'} already listed under red flags.`
                : `Patients appear here when their risk score reaches ${SEVERE_AT}.`
            }
          />
        ) : (
          <div className="sev-rank-wrap">
            <ol className="sev-rank-list">
              {ranked.map(({ p, risk }, i) => {
                const name = fullName(p);
                const d = daysOverdue(p);
                const overdue = p.status === 'Overdue' && d > 0;
                const top = risk.factors
                  .filter((f) => f.points > 0)
                  .sort((a, b) => b.points - a.points)
                  .slice(0, 3);
                return (
                  <li key={p.id} className="sev-row">
                    <span className="sev-rank" aria-label={`Rank ${i + 1}`}>
                      {i + 1}
                    </span>
                    <button type="button" className="sev-who" onClick={() => care.openDetail(p.id)}>
                      <Avatar p={p} size={32} />
                      <span>
                        <b>{name}</b>
                        <small>{p.condition}</small>
                      </span>
                    </button>
                    <div className="sev-meta">
                      <RiskBadge risk={p.risk} />
                      {overdue ? <span className="sev-due">{plural(d, 'day')} overdue</span> : <StatusPill status={p.status} />}
                    </div>
                    <div className="sev-score" role="img" aria-label={`Risk score ${risk.score} out of 100`}>
                      <span className="sev-score-bar">
                        <i style={{ width: `${risk.score}%`, background: BAND_COLOR[risk.band] || BAND_COLOR.red }} />
                      </span>
                      <span className="sev-score-num">
                        <b>{risk.score}</b>/100
                      </span>
                    </div>
                    <div className="sev-actions">
                      <Btn variant="wa" size="sm" onClick={() => care.openWhatsApp(p.id)}>
                        <MessageCircle size={13} /> WhatsApp
                      </Btn>
                      {p.status === 'Overdue' && (
                        <Btn variant="primary" size="sm" onClick={() => care.openCall(p.id)}>
                          <PhoneCall size={13} /> AI call
                        </Btn>
                      )}
                    </div>
                    <ul className="sev-factors" aria-label={`Top factors for ${name}`}>
                      {top.map((f) => (
                        <li key={f.label}>
                          {f.label} <b>+{f.points}</b>
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
        <p className="sev-note">
          <Info size={14} aria-hidden="true" />
          <span>Each score out of 100 adds up named factors, such as clinical risk, days overdue and no reply on WhatsApp, and opening a patient shows all of them.</span>
        </p>
      </SectionCard>
    </div>
  );
}
