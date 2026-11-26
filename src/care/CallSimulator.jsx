import { useEffect, useMemo, useRef, useState } from 'react';
import { PhoneCall, PhoneOff, Bot, User, Siren, Sparkles } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { Modal, Avatar, CallPill, Btn } from '../components/ui';
import { buildCall } from '../lib/callScript';
import { fullName, DROP_OFF_REASONS, fmtLongDate } from '../lib/utils';

function defaultScenario(p) {
  if (p.call?.reason) return p.call.reason;
  if (p.gapType === 'Pending Lab') return 'Pending Labs';
  const i = p.id.split('').reduce((s, c) => s + c.charCodeAt(0), 0);
  return DROP_OFF_REASONS[i % DROP_OFF_REASONS.length];
}

export default function CallSimulator({ id, onClose }) {
  const { state, dispatch, notify } = useApp();
  const p = state.patients.find((x) => x.id === id);
  const [scenario, setScenario] = useState(() => (p ? defaultScenario(p) : DROP_OFF_REASONS[0]));
  const [phase, setPhase] = useState('setup');
  const [shown, setShown] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [result, setResult] = useState(null);
  const scroller = useRef(null);

  const call = useMemo(() => (p ? buildCall(p, scenario) : null), [p?.id, scenario]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (phase !== 'live') return;
    if (shown >= call.transcript.length) return;
    const t = setTimeout(() => setShown((n) => n + 1), shown === 0 ? 700 : 1500);
    return () => clearTimeout(t);
  }, [phase, shown, call]);

  useEffect(() => {
    if (phase !== 'live') return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [phase]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' });
  }, [shown, phase]);

  if (!p) return null;
  const lines = call.transcript.slice(0, shown);
  const speaking = phase === 'live' && shown < call.transcript.length ? call.transcript[shown]?.s : null;
  const finished = shown >= call.transcript.length;

  const complete = () => {
    setShown(call.transcript.length);
    dispatch({ type: 'COMPLETE_CALL', id, transcript: call.transcript, extracted: call.extracted });
    setResult(call.extracted);
    setPhase('done');
    if (call.extracted.redFlag) notify(`Red flag: ${p.doctor} alerted about ${p.firstName}`, 'red');
    else notify(`Call logged — ${call.extracted.outcome}`);
  };

  const mmss = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  return (
    <Modal open onClose={onClose} title="AI voice call" width={620}>
      <div className={`call-head ${phase}`}>
        <Avatar p={p} size={44} />
        <div>
          <b>{fullName(p)}</b>
          <small className="muted block">
            {p.phone}, {p.condition}
          </small>
        </div>
        <span className="call-status">
          {phase === 'setup' && 'Ready to dial'}
          {phase === 'live' && (finished ? 'Call ended' : `On call ${mmss}`)}
          {phase === 'done' && 'Data extracted'}
        </span>
      </div>

      {phase === 'setup' && (
        <div className="sim-box">
          <label className="field">
            <span>Patient response to simulate</span>
            <select value={scenario} onChange={(e) => setScenario(e.target.value)}>
              {DROP_OFF_REASONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          <p className="small muted">The AI agent reminds the patient, asks why they dropped off and screens for warning symptoms. Choose “Symptoms Worsened” to see a red-flag escalation.</p>
          <Btn variant="primary" block onClick={() => setPhase('live')}>
            <PhoneCall size={16} /> Start call
          </Btn>
        </div>
      )}

      {phase !== 'setup' && (
        <>
          <div className={`wave ${speaking ? `wave-${speaking}` : 'wave-idle'}`} aria-hidden="true">
            {Array.from({ length: 36 }).map((_, i) => (
              <span key={i} style={{ animationDelay: `${(i % 9) * 0.09}s` }} />
            ))}
          </div>
          <p className="speaking small muted">{speaking === 'ai' ? 'Cura AI is speaking' : speaking === 'patient' ? `${p.firstName} is speaking` : finished ? 'Conversation finished' : 'Connecting'}</p>

          <div className="transcript live" ref={scroller}>
            {lines.map((l, i) => (
              <div key={i} className={`tx tx-${l.s} tx-in`}>
                <span className="tx-who">{l.s === 'ai' ? <Bot size={14} /> : <User size={14} />}</span>
                <p>
                  <b>{l.s === 'ai' ? 'Cura AI' : p.firstName}</b> {l.t}
                </p>
              </div>
            ))}
          </div>
        </>
      )}

      {phase === 'live' && (
        <Btn variant={finished ? 'primary' : 'dark'} block onClick={complete}>
          <PhoneOff size={16} /> Complete call & extract data
        </Btn>
      )}

      {phase === 'done' && result && (
        <div className="extract-panel">
          <p className="small strong">
            <Sparkles size={14} /> Extracted by Cura AI
          </p>
          <div className="extract">
            <div>
              <span>Call outcome</span>
              <CallPill call={result} />
            </div>
            <div>
              <span>Drop-off reason</span>
              <b>{result.reason}</b>
            </div>
            <div>
              <span>Red flag detected</span>
              <b className={result.redFlag ? 'text-red' : 'text-green'}>{result.redFlag ? 'Yes' : 'No'}</b>
            </div>
            <div>
              <span>Preferred reschedule date</span>
              <b>{result.preferredDate ? fmtLongDate(result.preferredDate) : 'Not given'}</b>
            </div>
          </div>
          {result.redFlag ? (
            <div className="banner banner-red">
              <Siren size={16} /> <b>Critical escalation sent to {p.doctor}.</b> The patient has been moved to high risk and appears in the doctor’s urgent panel.
            </div>
          ) : (
            <div className="banner banner-green">
              Dashboard updated. {result.preferredDate ? 'A visit was added to the doctor’s calendar.' : 'The care team will follow up.'}
            </div>
          )}
          <Btn variant="ghost" block onClick={onClose}>
            Close
          </Btn>
        </div>
      )}
    </Modal>
  );
}
