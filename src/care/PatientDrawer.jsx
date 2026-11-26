import { useState } from 'react';
import { Phone, MapPin, Droplet, MessageCircle, PhoneCall, FlaskConical, Bot, User } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { useCare } from './CareTeam';
import { Drawer, Avatar, RiskBadge, GapTag, StatusPill, WhatsAppPill, CallPill, Btn } from '../components/ui';
import { fullName, fmtDate, fmtLongDate, daysOverdue } from '../lib/utils';

const TABS = ['Timeline', 'WhatsApp', 'AI call'];

export default function PatientDrawer({ id, onClose }) {
  const { state } = useApp();
  const care = useCare();
  const [tab, setTab] = useState('Timeline');
  const p = state.patients.find((x) => x.id === id);
  if (!p) return null;
  const d = daysOverdue(p);

  return (
    <Drawer open={!!p} onClose={onClose} title={fullName(p)}>
      <header className="drawer-head">
        <Avatar p={p} size={52} />
        <div>
          <h2>{fullName(p)}</h2>
          <p className="muted">
            {p.age} yrs, {p.gender}, {p.condition}
          </p>
          <div className="pill-row">
            <RiskBadge risk={p.risk} />
            <GapTag gap={p.gapType} />
            <StatusPill status={p.status} />
          </div>
        </div>
      </header>

      {p.call?.redFlag && !p.reviewed && (
        <div className="banner banner-red">
          <b>Red flag escalated.</b> {p.call.summary} Waiting for {p.doctor} to review.
        </div>
      )}

      <div className="drawer-actions">
        <Btn variant="wa" onClick={() => care.openWhatsApp(p.id)}>
          <MessageCircle size={16} /> Send WhatsApp
        </Btn>
        <Btn variant="primary" disabled={p.status !== 'Overdue'} onClick={() => care.openCall(p.id)} title={p.status === 'Overdue' ? '' : 'AI calls are for overdue patients'}>
          <PhoneCall size={16} /> Trigger AI call
        </Btn>
      </div>

      <dl className="facts">
        <div>
          <dt>Doctor</dt>
          <dd>{p.doctor}</dd>
        </div>
        <div>
          <dt>Due date</dt>
          <dd>
            {fmtLongDate(p.dueDate)}
            {d > 0 && p.status === 'Overdue' && <span className="text-red"> ({d}d overdue)</span>}
          </dd>
        </div>
        <div>
          <dt>
            <Phone size={13} /> WhatsApp
          </dt>
          <dd>{p.phone}</dd>
        </div>
        <div>
          <dt>Emergency</dt>
          <dd>{p.emergency}</dd>
        </div>
        <div>
          <dt>
            <Droplet size={13} /> Blood group
          </dt>
          <dd>{p.bloodGroup}</dd>
        </div>
        <div>
          <dt>
            <MapPin size={13} /> Address
          </dt>
          <dd>
            {p.area}, {p.city} {p.pin}
          </dd>
        </div>
        <div>
          <dt>Last visit</dt>
          <dd>{fmtLongDate(p.lastVisit)}</dd>
        </div>
        {p.remarks && (
          <div>
            <dt>Remarks</dt>
            <dd>{p.remarks}</dd>
          </div>
        )}
      </dl>

      {p.pendingLab && (
        <div className={`lab-box ${p.labUploaded ? 'lab-done' : ''}`}>
          <FlaskConical size={18} />
          <div>
            <b>{p.pendingLab}</b>
            <small className="muted block">{p.labUploaded ? `Report uploaded (${p.labFile}) ${p.reviewed ? 'and reviewed' : '— awaiting doctor review'}` : `Pending since ${fmtDate(p.dueDate)}`}</small>
          </div>
        </div>
      )}

      <div className="seg" role="tablist">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'Timeline' && (
        <ol className="timeline">
          {[...p.timeline].reverse().map((e, i) => (
            <li key={i} className={`tl-${e.kind}`}>
              <span className="tl-dot" />
              <div>
                <b>{e.text}</b>
                <small className="muted block">{fmtLongDate(e.date)}</small>
              </div>
            </li>
          ))}
        </ol>
      )}

      {tab === 'WhatsApp' && (
        <div>
          <p className="small">
            Status: <WhatsAppPill status={p.whatsapp.status} />
          </p>
          {p.whatsapp.log.length === 0 ? (
            <p className="muted">No messages yet. Send a WhatsApp reminder to start the conversation.</p>
          ) : (
            <div className="wa-thread compact">
              {p.whatsapp.log.map((m, i) => (
                <div key={i} className={`wa-bubble ${m.from === 'clinic' ? 'out' : 'in'}`}>
                  <p>{m.text}</p>
                  <small>{m.time}</small>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'AI call' && (
        <div>
          {!p.call ? (
            <p className="muted">No AI call yet. Calls are placed automatically once a patient becomes overdue without replying on WhatsApp.</p>
          ) : (
            <>
              <div className="extract">
                <div>
                  <span>Call outcome</span>
                  <CallPill call={p.call} />
                </div>
                <div>
                  <span>Drop-off reason</span>
                  <b>{p.call.reason}</b>
                </div>
                <div>
                  <span>Red flag detected</span>
                  <b className={p.call.redFlag ? 'text-red' : 'text-green'}>{p.call.redFlag ? 'Yes' : 'No'}</b>
                </div>
                <div>
                  <span>Preferred reschedule date</span>
                  <b>{p.call.preferredDate ? fmtLongDate(p.call.preferredDate) : 'Not given'}</b>
                </div>
              </div>
              <p className="small muted">
                Called {fmtLongDate(p.call.at)}. {p.call.summary}
              </p>
              <div className="transcript">
                {p.call.transcript.map((l, i) => (
                  <div key={i} className={`tx tx-${l.s}`}>
                    <span className="tx-who">{l.s === 'ai' ? <Bot size={14} /> : <User size={14} />}</span>
                    <p>
                      <b>{l.s === 'ai' ? 'Cura AI' : p.firstName}</b> {l.t}
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </Drawer>
  );
}
