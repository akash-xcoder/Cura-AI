import { useState } from 'react';
import { Siren, Video, ExternalLink, Check, X, PhoneCall } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { Btn, Modal } from './ui';
import { fullName } from '../lib/utils';

// Emergency video consult. The patient presses Emergency; the doctor and care team get an alert;
// one of them creates a Google Meet or Zoom room (signed in as themselves) and sends the link back,
// and the patient joins from their dashboard. Cura can't create Meet/Zoom rooms itself without a
// Google/Zoom account connection, so staff paste the link.

const OPEN = ['requested', 'link-sent'];
export const isOpenUrgent = (p) => OPEN.includes(p?.urgentCall?.status);

// Only real meeting links: https on Google Meet, Zoom or Microsoft Teams
export function validMeetingLink(raw) {
  try {
    const u = new URL(String(raw || '').trim());
    if (u.protocol !== 'https:') return null;
    const h = u.hostname.toLowerCase();
    const ok = h === 'meet.google.com' || h === 'zoom.us' || h.endsWith('.zoom.us') || h === 'teams.microsoft.com' || h === 'teams.live.com';
    return ok ? u.toString() : null;
  } catch {
    return null;
  }
}
const providerOf = (link) => (/zoom\.us/i.test(link) ? 'Zoom' : /teams\./i.test(link) ? 'Teams' : 'Google Meet');
const timeAgo = (iso) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.floor(m / 60)} h ${m % 60} min ago`;
};

// ---- Patient side --------------------------------------------------------------------------
// Status under the greeting once the patient has pressed Emergency (nothing before that)
export function PatientEmergency({ p }) {
  const uc = p.urgentCall;
  const open = isOpenUrgent(p);

  if (open && uc.status === 'link-sent') {
    return (
      <section className="uc-patient uc-ready" aria-live="polite">
        <span className="uc-ico"><Video size={20} /></span>
        <div className="uc-body">
          <b>{uc.by || p.doctor} is ready for your video call</b>
          <p>Tap to join on {providerOf(uc.link)}. Keep this page open.</p>
        </div>
        <a className="uc-join" href={uc.link} target="_blank" rel="noopener noreferrer">
          <Video size={16} /> Join video call <ExternalLink size={14} />
        </a>
      </section>
    );
  }
  if (open) {
    return (
      <section className="uc-patient uc-waiting" aria-live="polite">
        <span className="uc-ico"><Siren size={20} /></span>
        <div className="uc-body">
          <b>Emergency request sent</b>
          <p>Your doctor and the care team have been alerted ({timeAgo(uc.at)}). A video call link will appear here. If it's life-threatening, call <a href="tel:112">112</a> (or <a href="tel:108">108</a> for an ambulance) now.</p>
        </div>
      </section>
    );
  }
  return null;
}

// The Emergency card in the patient's top row (where "Request a call back" used to be)
export function EmergencyCard({ p }) {
  const { dispatch, notify } = useApp();
  const [asking, setAsking] = useState(false);
  const open = isOpenUrgent(p);
  return (
    <article className={`pd-card pd-stat pd-widget uc-card ${open ? 'uc-card-sent' : ''}`}>
      <button type="button" className="pd-widget-btn" onClick={() => setAsking(true)} disabled={open}>
        <span className="pd-round uc-card-round">{open ? <Check size={18} /> : <Siren size={18} />}</span>
        <b>{open ? 'Doctor alerted' : 'Emergency'}</b>
        <small>{open ? (p.urgentCall.status === 'link-sent' ? 'Your video call is ready above' : 'A video call link is on its way') : 'Talk to a doctor now'}</small>
      </button>
      {asking && (
        <Modal open onClose={() => setAsking(false)} title="Talk to a doctor now?" width={420}>
          <p className="uc-confirm-text">
            Your doctor and the care team will be alerted straight away and will send you a video call link here.
          </p>
          <p className="uc-112">
            <PhoneCall size={15} />
            <span>
              Severe chest pain, trouble breathing, heavy bleeding or fainting? Call <a href="tel:112">112</a> or <a href="tel:108">108</a> instead.
            </span>
          </p>
          <div className="uc-actions">
            <Btn variant="ghost" onClick={() => setAsking(false)}>Cancel</Btn>
            <Btn
              variant="primary"
              className="uc-send"
              onClick={() => {
                dispatch({ type: 'URGENT_REQUEST', id: p.id });
                notify('Emergency request sent. Your doctor has been alerted.', 'red');
                setAsking(false);
              }}
            >
              <Siren size={15} /> Alert my doctor
            </Btn>
          </div>
        </Modal>
      )}
    </article>
  );
}

// ---- Staff side: banner on the doctor and care team dashboards ----------------------------
export function StaffEmergencyBanner({ byName, onOpenPatient }) {
  const { state, dispatch, notify } = useApp();
  const [linkFor, setLinkFor] = useState(null); // patient id
  const open = state.patients.filter(isOpenUrgent).sort((a, b) => b.urgentCall.at.localeCompare(a.urgentCall.at));
  if (open.length === 0) return null;
  return (
    <>
      <div className="uc-banner" role="alert">
        {open.map((p) => (
          <div key={p.id} className={`uc-row ${p.urgentCall.status}`}>
            <span className="uc-ico"><Siren size={18} /></span>
            <div className="uc-body">
              <b>
                {p.urgentCall.status === 'requested' ? 'Emergency: ' : 'Video call link sent: '}
                <button type="button" className="uc-name" onClick={() => onOpenPatient?.(p.id)}>{fullName(p)}</button>
              </b>
              <small>
                {p.urgentCall.status === 'requested'
                  ? `Asked to talk to a doctor ${timeAgo(p.urgentCall.at)} · ${p.doctor} · ${p.phone}`
                  : `${p.urgentCall.by} sent a ${providerOf(p.urgentCall.link)} link ${timeAgo(p.urgentCall.sentAt)}`}
              </small>
            </div>
            <div className="uc-row-actions">
              {p.urgentCall.status === 'link-sent' && (
                <a className="uc-btn ghost" href={p.urgentCall.link} target="_blank" rel="noopener noreferrer">
                  <Video size={15} /> Join
                </a>
              )}
              <button type="button" className={`uc-btn ${p.urgentCall.status === 'link-sent' ? 'ghost' : ''}`} onClick={() => setLinkFor(p.id)}>
                <Video size={15} /> {p.urgentCall.status === 'requested' ? 'Start video call' : 'Change link'}
              </button>
              <button
                type="button"
                className="uc-btn ghost uc-btn-close"
                title="Close: the call is done or the request is handled"
                aria-label={`Close the emergency request for ${fullName(p)}`}
                onClick={() => {
                  dispatch({ type: 'URGENT_CLOSE', id: p.id, by: byName });
                  notify(`Emergency request for ${p.firstName} closed`);
                }}
              >
                <X size={15} /> Close
              </button>
            </div>
          </div>
        ))}
      </div>
      {linkFor && <SendLinkModal id={linkFor} byName={byName} onClose={() => setLinkFor(null)} />}
    </>
  );
}

function SendLinkModal({ id, byName, onClose }) {
  const { state, dispatch, notify } = useApp();
  const p = state.patients.find((x) => x.id === id);
  const [link, setLink] = useState(p?.urgentCall?.link || '');
  const [touched, setTouched] = useState(false);
  if (!p) return null;
  const valid = validMeetingLink(link);

  return (
    <Modal open onClose={onClose} title={`Video call with ${fullName(p)}`} width={480}>
      <ol className="uc-steps">
        <li>
          Create a meeting (opens in a new tab, signed in as you):
          <div className="uc-new">
            <a className="uc-btn ghost" href="https://meet.google.com/new" target="_blank" rel="noopener noreferrer">
              <Video size={15} /> New Google Meet
            </a>
            <a className="uc-btn ghost" href="https://zoom.us/start/videomeeting" target="_blank" rel="noopener noreferrer">
              <Video size={15} /> New Zoom meeting
            </a>
          </div>
        </li>
        <li>
          Copy the meeting link and paste it here:
          <input
            className="uc-input"
            type="url"
            inputMode="url"
            placeholder="https://meet.google.com/abc-defg-hij"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onBlur={() => setTouched(true)}
            aria-invalid={touched && link && !valid ? true : undefined}
            autoFocus
          />
          {touched && link && !valid && <small className="field-err">Paste a Google Meet, Zoom or Teams link starting with https://</small>}
        </li>
      </ol>
      <div className="uc-actions spread">
        <button
          type="button"
          className="uc-close"
          onClick={() => {
            dispatch({ type: 'URGENT_CLOSE', id: p.id, by: byName });
            notify(`Emergency request for ${p.firstName} closed`);
            onClose();
          }}
        >
          <Check size={15} /> Mark handled
        </button>
        <div className="uc-actions">
          <Btn variant="ghost" onClick={onClose}><X size={15} /> Cancel</Btn>
          <Btn
            variant="primary"
            disabled={!valid}
            onClick={() => {
              dispatch({ type: 'URGENT_LINK', id: p.id, link: valid, by: byName });
              notify(`Video call link sent to ${p.firstName}`, 'blue');
              onClose();
            }}
          >
            <Video size={15} /> Send link to patient
          </Btn>
        </div>
      </div>
    </Modal>
  );
}
