import { useEffect, useMemo, useRef, useState } from 'react';
import { PhoneCall, PhoneOff, Bot, User, Siren, Sparkles } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { Modal, Avatar, CallPill, Btn, Select } from '../components/ui';
import { buildCall, defaultScenario, gapPhrase } from '../lib/callScript';
import { startBolnaCall, getBolnaCall, parseTranscript, toExtracted, FINAL } from '../lib/bolna';
import { fullName, DROP_OFF_REASONS, fmtLongDate } from '../lib/utils';

export default function CallSimulator({ id, onClose }) {
  const { state, dispatch, notify } = useApp();
  const p = state.patients.find((x) => x.id === id);
  const [scenario, setScenario] = useState(() => (p ? defaultScenario(p) : DROP_OFF_REASONS[0]));
  const [phase, setPhase] = useState('setup');
  const [shown, setShown] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [result, setResult] = useState(null);
  const scroller = useRef(null);
  // Real call via Bolna
  const [mode, setMode] = useState('sim');
  const [phone, setPhone] = useState(p?.phone && p.phone !== '—' ? p.phone : '');
  const [real, setReal] = useState(null); // { executionId, status, transcript[], error }
  const [dialing, setDialing] = useState(false);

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

  // Poll the Bolna execution until it reaches a final status
  useEffect(() => {
    if (mode !== 'real' || phase !== 'live' || !real?.executionId) return;
    let stop = false;
    const tick = async () => {
      try {
        const exec = await getBolnaCall(real.executionId);
        if (stop) return;
        const transcript = parseTranscript(exec.transcript);
        setReal((r) => ({ ...r, status: exec.status, transcript, error: exec.error }));
        if (FINAL.includes(exec.status)) {
          const extracted = toExtracted(exec);
          dispatch({ type: 'COMPLETE_CALL', id, transcript, extracted });
          setResult(extracted);
          setPhase('done');
          if (extracted.redFlag) notify(`Red flag: ${p.doctor} alerted about ${p.firstName}`, 'red');
          else notify(`Call ${exec.status} — ${extracted.outcome}`);
          return;
        }
      } catch (e) {
        if (!stop) setReal((r) => ({ ...r, error: e.message }));
      }
      if (!stop) timer = setTimeout(tick, 3000);
    };
    let timer = setTimeout(tick, 2000);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [mode, phase, real?.executionId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' });
  }, [shown, phase]);

  if (!p) return null;
  const isReal = mode === 'real';
  const lines = isReal ? real?.transcript || [] : call.transcript.slice(0, shown);
  const speaking = isReal ? (phase === 'live' && real?.status === 'in-progress' ? 'ai' : null) : phase === 'live' && shown < call.transcript.length ? call.transcript[shown]?.s : null;
  const finished = isReal ? FINAL.includes(real?.status) : shown >= call.transcript.length;

  const dial = async () => {
    setDialing(true);
    try {
      const r = await startBolnaCall(phone, {
        patient_name: fullName(p),
        first_name: p.firstName,
        doctor: p.doctor,
        condition: p.condition,
        overdue_item: gapPhrase(p),
      });
      setReal({ executionId: r.executionId, status: r.status || 'queued', transcript: [], error: null });
      setPhase('live');
    } catch (e) {
      notify(e.message, 'red');
    } finally {
      setDialing(false);
    }
  };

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
          {phase === 'live' && (isReal ? `Bolna: ${real?.status || 'queued'} · ${mmss}` : finished ? 'Call ended' : `On call ${mmss}`)}
          {phase === 'done' && 'Data extracted'}
        </span>
      </div>

      {phase === 'setup' && (
        <div className="sim-box">
          <label className="field">
            <span>Call type</span>
            <Select value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="sim">Simulated (demo)</option>
              <option value="real">Real phone call (Bolna)</option>
            </Select>
          </label>
          {isReal ? (
            <>
              <label className="field">
                <span>Phone number to dial</span>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+919876543210" inputMode="tel" />
              </label>
              <p className="small muted">Places a live call through the Bolna voice agent. The transcript and extracted fields are logged when the call ends.</p>
              <Btn variant="primary" block onClick={dial} disabled={dialing || !phone.trim()}>
                <PhoneCall size={16} /> {dialing ? 'Dialing…' : 'Place real call'}
              </Btn>
            </>
          ) : (
          <>
          <label className="field">
            <span>Patient response to simulate</span>
            <Select value={scenario} onChange={(e) => setScenario(e.target.value)}>
              {DROP_OFF_REASONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </Select>
          </label>
          <p className="small muted">The AI agent reminds the patient, asks why they dropped off and screens for warning symptoms. Choose “Symptoms Worsened” to see a red-flag escalation.</p>
          <Btn variant="primary" block onClick={() => setPhase('live')}>
            <PhoneCall size={16} /> Start call
          </Btn>
          </>
          )}
        </div>
      )}

      {phase !== 'setup' && (
        <>
          <div className={`wave ${speaking ? `wave-${speaking}` : 'wave-idle'}`} aria-hidden="true">
            {Array.from({ length: 36 }).map((_, i) => (
              <span key={i} style={{ animationDelay: `${(i % 9) * 0.09}s` }} />
            ))}
          </div>
          {isReal && real?.error && <p className="small text-red">{real.error}</p>}
          <p className="speaking small muted">{isReal && !finished ? (lines.length ? 'Live transcript updates as Bolna reports it' : 'Waiting for Bolna, the transcript appears when the call ends') : speaking === 'ai' ? 'Cura AI is speaking' : speaking === 'patient' ? `${p.firstName} is speaking` : finished ? 'Conversation finished' : 'Connecting'}</p>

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

      {phase === 'live' && !isReal && (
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
          {result.summary && result.source === 'bolna' && <p className="small">{result.summary}</p>}
          {result.recordingUrl && <audio controls src={result.recordingUrl} style={{ width: '100%' }} />}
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
