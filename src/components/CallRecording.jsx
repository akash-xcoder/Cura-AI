import { useState } from 'react';
import { Bot, User, ChevronDown, Mic } from 'lucide-react';

// Recording player, summary and transcript of a real AI call (care team drawer, doctor brief)
export default function CallRecording({ call, patientName = 'Patient', collapsible = false, showSummary = false }) {
  const [open, setOpen] = useState(!collapsible);
  if (!call) return null;
  const lines = Array.isArray(call.transcript) ? call.transcript : [];
  const mins = call.duration ? `${Math.floor(call.duration / 60)}:${String(Math.round(call.duration % 60)).padStart(2, '0')}` : null;

  return (
    <section className="call-rec" aria-label="AI call recording and transcript">
      {call.recordingUrl ? (
        <div className="call-rec-audio">
          <span className="call-rec-label">
            <Mic size={14} /> Call recording{mins ? ` · ${mins}` : ''}
          </span>
          <audio controls preload="none" src={call.recordingUrl}>
            <a href={call.recordingUrl} target="_blank" rel="noreferrer">Open the recording</a>
          </audio>
        </div>
      ) : (
        call.source === 'bolna' && <p className="muted small">No recording was saved for this call.</p>
      )}

      {showSummary && call.summary && <p className="call-rec-summary">{call.summary}</p>}

      {lines.length > 0 && (
        <>
          {collapsible && (
            <button type="button" className="call-rec-toggle" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
              <ChevronDown size={15} className={open ? 'up' : ''} /> {open ? 'Hide transcript' : `Show transcript (${lines.length} lines)`}
            </button>
          )}
          {open && (
            <div className="transcript call-rec-transcript">
              {lines.map((l, i) => (
                <div key={i} className={`tx tx-${l.s}`}>
                  <span className="tx-who">{l.s === 'ai' ? <Bot size={14} /> : <User size={14} />}</span>
                  <p>
                    <b>{l.s === 'ai' ? 'Cura AI' : patientName}</b> {l.t}
                  </p>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
