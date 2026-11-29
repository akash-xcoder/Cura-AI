import { useState } from 'react';
import { Phone, MapPin, Droplet, MessageCircle, PhoneCall, FlaskConical, Bot, User, Gauge } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { useCare } from './CareTeam';
import { Drawer, Avatar, RiskBadge, GapTag, StatusPill, WhatsAppPill, CallPill, Btn, Select } from '../components/ui';
import { DOCTORS } from '../data/seed';
import { riskScore } from '../lib/risk';
import { fullName, fmtDate, fmtLongDate, daysOverdue } from '../lib/utils';

const TABS = ['Timeline', 'WhatsApp', 'AI call', 'Notes'];

export default function PatientDrawer({ id, onClose }) {
  const { state, dispatch, notify } = useApp();
  const care = useCare();
  const [tab, setTab] = useState('Timeline');
  const [note, setNote] = useState('');
  const p = state.patients.find((x) => x.id === id);
  if (!p) return null;
  const d = daysOverdue(p);
  const risk = riskScore(p);
  const notes = p.notes || [];

  const addNote = (e) => {
    e.preventDefault();
    if (!note.trim()) return;
    dispatch({ type: 'ADD_NOTE', id: p.id, text: note.trim(), author: state.settings.coordinator });
    notify('Note saved');
    setNote('');
  };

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

      <section className="risk-panel" aria-label="AI risk score">
        <div className="risk-top">
          <span className="risk-title">
            <Gauge size={15} /> AI risk score
          </span>
          <b className={`risk-num risk-${risk.band}`}>
            {risk.score}
            <small>/100</small>
          </b>
        </div>
        <div className="risk-bar">
          <i className={`risk-${risk.band}`} style={{ width: `${risk.score}%` }} />
        </div>
        <ul className="risk-factors">
          {risk.factors.map((f) => (
            <li key={f.label}>
              {f.label}
              <b className={f.points < 0 ? 'text-green' : ''}>
                {f.points > 0 ? '+' : ''}
                {f.points}
              </b>
            </li>
          ))}
        </ul>
      </section>

      <div className="edit-row">
        <label className="field">
          <span>Clinical risk level</span>
          <Select
            value={p.risk}
            onChange={(e) => {
              dispatch({ type: 'UPDATE_PATIENT', id: p.id, patch: { risk: e.target.value } });
              notify(`Risk level set to ${e.target.value}`, 'blue');
            }}
          >
            {['High', 'Moderate', 'Low'].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </Select>
        </label>
        <label className="field">
          <span>Assigned doctor</span>
          <Select
            value={p.doctor}
            onChange={(e) => {
              dispatch({ type: 'UPDATE_PATIENT', id: p.id, patch: { doctor: e.target.value } });
              notify(`Reassigned to ${e.target.value}`, 'blue');
            }}
          >
            {DOCTORS.map((doc) => (
              <option key={doc.name}>{doc.name}</option>
            ))}
          </Select>
        </label>
      </div>

      <dl className="facts">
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
            {t === 'Notes' && notes.length > 0 && ` (${notes.length})`}
          </button>
        ))}
      </div>

      {tab === 'Notes' && (
        <div>
          <form className="note-form" onSubmit={addNote}>
            <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note for the care team, e.g. prefers calls after 6 pm" aria-label="New note" />
            <Btn type="submit" variant="primary" disabled={!note.trim()}>
              Save note
            </Btn>
          </form>
          {notes.length === 0 ? (
            <p className="muted small">No notes yet.</p>
          ) : (
            <ul className="notes">
              {notes.map((n) => (
                <li key={n.id}>
                  <p>{n.text}</p>
                  <small className="muted">
                    {n.author}, {n.at}
                  </small>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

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
