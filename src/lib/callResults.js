// Saves the result of finished real AI calls (outcome, summary, transcript, recording) onto the
// patient while any care team or doctor dashboard is open, so nobody has to keep the patient's
// brief open for the call to be recorded. COMPLETE_CALL ignores an execution it already saved,
// so two open tabs can't record the same call twice.
import { useEffect, useRef } from 'react';
import { useApp } from '../store/AppContext';
import { getBolnaCall, parseTranscript, toExtracted, FINAL } from './bolna';

const CHECK_EVERY_MS = 20000;

export function useCallResults() {
  const { state, dispatch } = useApp();
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    let stop = false;
    const busy = new Set();
    const tick = async () => {
      const now = Date.now();
      const pending = stateRef.current.patients.filter((p) => {
        const sc = p.scheduledCall;
        return sc?.executionId && !sc.logged && sc.status !== 'stopped' && sc.status !== 'canceled' && new Date(sc.callAt).getTime() <= now;
      });
      for (const p of pending) {
        const sc = p.scheduledCall;
        if (stop || busy.has(sc.executionId)) continue;
        busy.add(sc.executionId);
        try {
          const exec = await getBolnaCall(sc.executionId);
          if (stop) return;
          if (exec.status !== sc.status) dispatch({ type: 'UPDATE_SCHEDULED_CALL', id: p.id, patch: { status: exec.status, error: exec.error || null } });
          if (FINAL.includes(exec.status) && exec.status !== 'stopped' && exec.status !== 'canceled') {
            dispatch({ type: 'UPDATE_SCHEDULED_CALL', id: p.id, patch: { logged: true } });
            dispatch({ type: 'COMPLETE_CALL', id: p.id, transcript: parseTranscript(exec.transcript), extracted: toExtracted(exec) });
          }
        } catch {
          /* offline or session ended: try again on the next tick */
        } finally {
          busy.delete(sc.executionId);
        }
      }
    };
    tick();
    const t = setInterval(tick, CHECK_EVERY_MS);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [dispatch]);
}
