import { useState } from 'react';
import { MessageCircle, PhoneCall, Siren, Send, Zap } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { useCare } from './CareTeam';
import { Avatar, RiskBadge, WhatsAppPill, CallPill, Empty, Btn, Modal } from '../components/ui';
import { buildCall, defaultScenario } from '../lib/callScript';
import { autoCallEligible } from '../lib/metrics';
import { fullName, daysOverdue, fmtDate } from '../lib/utils';

export default function Outreach() {
  const { state, dispatch, notify } = useApp();
  const care = useCare();
  const [batch, setBatch] = useState(null); // results of the last auto-call run

  const stage1 = state.patients.filter((p) => p.status === 'Due' || (p.status === 'Overdue' && ['Not sent', 'Sent'].includes(p.whatsapp.status) && !p.call));
  const stage2 = state.patients.filter((p) => p.status === 'Overdue' && !stage1.includes(p));
  const unsent = stage1.filter((p) => p.whatsapp.status === 'Not sent');
  const eligible = autoCallEligible(state);
  const after = state.settings.aiCallAfterDays;

  const sendAll = () => {
    unsent.forEach((p) => dispatch({ type: 'SEND_WHATSAPP', id: p.id }));
    notify(`${unsent.length} WhatsApp reminder${unsent.length === 1 ? '' : 's'} sent`);
  };

  // Runs the AI agent over everyone the escalation rule covers, without the live simulator
  const autoCall = () => {
    const results = eligible.map((p) => {
      const call = buildCall(p, defaultScenario(p));
      if (p.whatsapp.status === 'Sent') dispatch({ type: 'WA_REPLY', id: p.id, reply: 'noreply' });
      dispatch({ type: 'COMPLETE_CALL', id: p.id, transcript: call.transcript, extracted: call.extracted });
      return { p, ...call.extracted };
    });
    setBatch(results);
    const flags = results.filter((r) => r.redFlag).length;
    notify(`${results.length} AI call${results.length === 1 ? '' : 's'} completed${flags ? `, ${flags} red flag${flags === 1 ? '' : 's'}` : ''}`, flags ? 'red' : 'green');
  };

  const recent = state.patients.filter((p) => p.call).sort((a, b) => b.call.at.localeCompare(a.call.at)).slice(0, 6);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Outreach simulator</h1>
          <p className="muted">Run the two-stage escalation live. Every action updates the care team, doctor and patient views.</p>
        </div>
      </header>

      <ol className="flow">
        <li>
          <span className="flow-n">1</span>
          <div>
            <b>Due date: WhatsApp reminder</b>
            <small className="muted block">Patient can confirm, reschedule or upload a pending report.</small>
          </div>
        </li>
        <li>
          <span className="flow-n">2</span>
          <div>
            <b>Overdue: AI voice call</b>
            <small className="muted block">Agent collects the drop-off reason and screens for warning symptoms.</small>
          </div>
        </li>
        <li className="flow-red">
          <span className="flow-n">
            <Siren size={14} />
          </span>
          <div>
            <b>Worsening symptoms: red flag</b>
            <small className="muted block">Doctor is alerted and the patient becomes high risk.</small>
          </div>
        </li>
      </ol>

      <div className="grid-2">
        <article className="card">
          <header className="card-head">
            <h2>Stage 1: WhatsApp</h2>
            <span className="card-tools">
              <span className="muted small">{stage1.length} patients</span>
              <Btn variant="wa" size="sm" disabled={unsent.length === 0} onClick={sendAll}>
                <Send size={13} /> Send all unsent ({unsent.length})
              </Btn>
            </span>
          </header>
          {stage1.length === 0 && <Empty>No one is waiting for a WhatsApp reminder.</Empty>}
          <ul className="out-list">
            {stage1.map((p) => {
              const d = daysOverdue(p);
              return (
                <li key={p.id}>
                  <button className="queue-who" onClick={() => care.openDetail(p.id)}>
                    <Avatar p={p} size={34} />
                    <span>
                      <b>{fullName(p)}</b>
                      <small className="muted">{d > 0 ? `${d} days overdue` : d === 0 ? 'Due today' : `Due ${fmtDate(p.dueDate)}`}</small>
                    </span>
                  </button>
                  <WhatsAppPill status={p.whatsapp.status} />
                  <Btn variant="wa" size="sm" onClick={() => care.openWhatsApp(p.id)}>
                    <MessageCircle size={14} /> Send WhatsApp
                  </Btn>
                </li>
              );
            })}
          </ul>
        </article>

        <article className="card">
          <header className="card-head">
            <h2>Stage 2: AI voice call</h2>
            <span className="card-tools">
              <span className="muted small">{stage2.length} patients</span>
              <Btn variant="primary" size="sm" disabled={eligible.length === 0} onClick={autoCall}>
                <Zap size={13} /> Auto-call ({eligible.length})
              </Btn>
            </span>
          </header>
          <p className="rule-note">
            Rule: the AI agent calls overdue patients who did not reply, or whose reminder has gone unanswered for {after} day{after === 1 ? '' : 's'}. Change it in Settings.
          </p>
          {stage2.length === 0 && <Empty>No overdue patients left to call. Mark someone overdue from Stage 1 to try it.</Empty>}
          <ul className="out-list">
            {stage2.map((p) => (
              <li key={p.id}>
                <button className="queue-who" onClick={() => care.openDetail(p.id)}>
                  <Avatar p={p} size={34} />
                  <span>
                    <b>{fullName(p)}</b>
                    <small className="muted">{daysOverdue(p) > 0 ? `${daysOverdue(p)} days overdue` : 'Marked overdue'}</small>
                  </span>
                </button>
                <RiskBadge risk={p.risk} />
                <Btn variant="primary" size="sm" onClick={() => care.openCall(p.id)}>
                  <PhoneCall size={14} /> {p.call ? 'Call again' : 'Trigger AI call'}
                </Btn>
              </li>
            ))}
          </ul>
        </article>
      </div>

      <article className="card">
        <header className="card-head">
          <h2>Recent AI calls</h2>
        </header>
        <ul className="out-list">
          {recent.map((p) => (
            <li key={p.id}>
              <button className="queue-who" onClick={() => care.openDetail(p.id)}>
                <Avatar p={p} size={34} />
                <span>
                  <b>{fullName(p)}</b>
                  <small className="muted">{p.call.summary}</small>
                </span>
              </button>
              <CallPill call={p.call} />
              <small className="muted">{fmtDate(p.call.at)}</small>
            </li>
          ))}
        </ul>
      </article>

      <Modal open={!!batch} onClose={() => setBatch(null)} title="Auto-call results" width={520} footer={<Btn onClick={() => setBatch(null)}>Done</Btn>}>
        <p className="small muted">The AI agent called {batch?.length} patient{batch?.length === 1 ? '' : 's'}. Each call added a follow-up task for the care team.</p>
        <ul className="out-list batch-list">
          {batch?.map((r) => (
            <li key={r.p.id}>
              <span className="queue-who">
                <Avatar p={r.p} size={30} />
                <span>
                  <b>{fullName(r.p)}</b>
                  <small className="muted">{r.reason}</small>
                </span>
              </span>
              <CallPill call={r} />
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  );
}
