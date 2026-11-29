import { useState } from 'react';
import { Send, Check, CalendarClock, Upload, Clock } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { Modal, Avatar, Btn, Select } from '../components/ui';
import { whatsappMessage, reminderSignature, LANGUAGES } from '../lib/callScript';
import { fullName, addDays, todayISO, fmtHour, fmtDate, TIME_SLOTS } from '../lib/utils';
import { isLiveWhatsApp, sendWhatsAppText } from '../lib/whatsapp';
import { useVisitCalls } from '../lib/visitCalls';

export default function WhatsAppModal({ id, onClose }) {
  const { state, dispatch, notify } = useApp();
  const { callForVisit } = useVisitCalls();
  const p = state.patients.find((x) => x.id === id);
  const [sent, setSent] = useState(false);
  const [mode, setMode] = useState(null); // 'reschedule'
  const [date, setDate] = useState(addDays(todayISO(), 2));
  const [slot, setSlot] = useState(10);
  const [done, setDone] = useState(null);
  const [lang, setLang] = useState(state.settings.language);
  const [sentText, setSentText] = useState(null); // frozen copy of what was delivered
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  if (!p) return null;
  const live = isLiveWhatsApp(state.settings, p); // real WhatsApp to the live demo number, simulated otherwise

  const draft = sentText ?? whatsappMessage(p, lang, reminderSignature(state.settings));
  const reply = (r) => {
    if (r === 'reschedule') {
      dispatch({ type: 'WA_REPLY', id, reply: r, date, start: slot, label: `${fmtDate(date)}, ${fmtHour(slot)}` });
      callForVisit(id, date, slot, 'Rescheduled'); // the AI call moves with the visit
      setDone(`${p.firstName} asked to reschedule to ${fmtDate(date)}, ${fmtHour(slot)}. The doctor’s calendar is updated.`);
      notify(`${p.firstName} rescheduled via WhatsApp`, 'blue');
    } else if (r === 'confirm') {
      dispatch({ type: 'WA_REPLY', id, reply: r });
      setDone(`${p.firstName} confirmed the visit. Status is now Confirmed.`);
      notify(`${p.firstName} confirmed via WhatsApp`);
    } else if (r === 'upload') {
      dispatch({ type: 'WA_REPLY', id, reply: r });
      setDone(`${p.firstName} uploaded the ${p.pendingLab || 'lab report'}. The pending investigation is cleared and sent for doctor review.`);
      notify('Lab report received');
    } else {
      dispatch({ type: 'WA_REPLY', id, reply: 'noreply' });
      setDone(`No reply from ${p.firstName}. Marked overdue — an AI voice call can now be triggered.`);
      notify(`${p.firstName} marked overdue`, 'red');
    }
    setMode(null);
  };

  return (
    <Modal open onClose={onClose} title="WhatsApp reminder" width={460}>
      <div className="wa-phone">
        <div className="wa-top">
          <Avatar p={p} size={32} />
          <div>
            <b>{fullName(p)}</b>
            <small>{p.phone}</small>
          </div>
        </div>
        <div className="wa-thread">
          <div className="wa-bubble out">
            <p>{draft}</p>
            <small>{sent ? (live ? 'Sent on WhatsApp ✓' : 'Delivered ✓✓ (simulated)') : 'Draft'}</small>
          </div>
          {done && !done.startsWith('No reply') && (
            <div className="wa-bubble in">
              <p>{done.includes('reschedule') ? `2️⃣ Reschedule — ${fmtDate(date)}, ${fmtHour(slot)}` : done.includes('uploaded') ? '📎 lab_report.pdf' : '1️⃣ Confirm'}</p>
              <small>just now</small>
            </div>
          )}
        </div>
      </div>

      {!sent && (
        <div className="lang-row" role="group" aria-label="Reminder language">
          <span className="small muted">Language</span>
          <div className="seg seg-inline">
            {LANGUAGES.map((l) => (
              <button key={l.id} className={lang === l.id ? 'active' : ''} aria-pressed={lang === l.id} onClick={() => setLang(l.id)}>
                {l.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {!sent && (
        <p className={`small ${live ? 'wa-live-note' : 'muted'}`}>
          {live ? `Real message: this goes to ${p.phone} on WhatsApp.` : 'Simulated: only the live demo number in Settings gets real WhatsApp messages.'}
        </p>
      )}
      {error && <div className="banner banner-red">{error}</div>}

      {!sent && (
        <Btn
          variant="wa" block
          disabled={sending}
          onClick={async () => {
            setError('');
            if (live) {
              setSending(true);
              try {
                await sendWhatsAppText(p.phone, draft);
              } catch (e) {
                setError(`Not sent: ${e.message}`);
                setSending(false);
                return;
              }
              setSending(false);
            }
            setSentText(draft);
            dispatch({ type: 'SEND_WHATSAPP', id, lang });
            setSent(true);
            notify(live ? `WhatsApp sent to ${p.firstName}` : `Reminder sent to ${p.firstName} (simulated)`);
          }}
        >
          <Send size={16} /> {sending ? 'Sending…' : live ? 'Send on WhatsApp' : 'Send reminder'}
        </Btn>
      )}

      {sent && !done && (
        <div className="sim-box">
          <p className="small strong">Simulate the patient’s reply</p>
          {mode !== 'reschedule' ? (
            <div className="sim-grid">
              <Btn variant="outline-green" onClick={() => reply('confirm')}>
                <Check size={16} /> Confirm
              </Btn>
              <Btn variant="outline-blue" onClick={() => setMode('reschedule')}>
                <CalendarClock size={16} /> Reschedule
              </Btn>
              {p.gapType === 'Pending Lab' && !p.labUploaded && (
                <Btn variant="outline-amber" onClick={() => reply('upload')}>
                  <Upload size={16} /> Upload report
                </Btn>
              )}
              <Btn variant="outline-red" onClick={() => reply('noreply')}>
                <Clock size={16} /> No reply — mark overdue
              </Btn>
            </div>
          ) : (
            <div className="resched">
              <label>
                New date
                <input type="date" value={date} min={todayISO()} onChange={(e) => setDate(e.target.value)} />
              </label>
              <label>
                Time slot
                <Select value={slot} onChange={(e) => setSlot(Number(e.target.value))}>
                  {TIME_SLOTS.map((s) => (
                    <option key={s} value={s}>
                      {fmtHour(s)}
                    </option>
                  ))}
                </Select>
              </label>
              <div className="resched-actions">
                <Btn variant="ghost" onClick={() => setMode(null)}>
                  Back
                </Btn>
                <Btn variant="primary" disabled={!date || date < todayISO()} onClick={() => reply('reschedule')}>
                  Send reschedule request
                </Btn>
              </div>
            </div>
          )}
        </div>
      )}

      {done && (
        <div className={`banner ${done.startsWith('No reply') ? 'banner-red' : 'banner-green'}`}>
          {done}
          <div className="banner-actions">
            <Btn variant="ghost" size="sm" onClick={onClose}>
              Close
            </Btn>
          </div>
        </div>
      )}
    </Modal>
  );
}
