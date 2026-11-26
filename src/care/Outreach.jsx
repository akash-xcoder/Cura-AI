import { MessageCircle, PhoneCall, Siren } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { useCare } from './CareTeam';
import { Avatar, RiskBadge, WhatsAppPill, CallPill, Empty, Btn } from '../components/ui';
import { fullName, daysOverdue, fmtDate } from '../lib/utils';

export default function Outreach() {
  const { state } = useApp();
  const care = useCare();

  const stage1 = state.patients.filter((p) => p.status === 'Due' || (p.status === 'Overdue' && ['Not sent', 'Sent'].includes(p.whatsapp.status) && !p.call));
  const stage2 = state.patients.filter((p) => p.status === 'Overdue' && !stage1.includes(p));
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
            <span className="muted small">{stage1.length} patients</span>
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
            <span className="muted small">{stage2.length} patients</span>
          </header>
          {stage2.length === 0 && <Empty>No overdue patients left to call. Mark someone overdue from Stage 1 to try it.</Empty>}
          <ul className="out-list">
            {stage2.map((p) => (
              <li key={p.id}>
                <button className="queue-who" onClick={() => care.openDetail(p.id)}>
                  <Avatar p={p} size={34} />
                  <span>
                    <b>{fullName(p)}</b>
                    <small className="muted">{daysOverdue(p)} days overdue</small>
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
    </div>
  );
}
