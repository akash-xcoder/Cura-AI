// Automatic AI call 2 minutes before a visit booked or moved by the doctor or care team.
// Bolna holds the call and dials it at that time, so nobody needs Cura open. A patient has one
// scheduled call at a time: booking or moving a visit replaces it, and cancelling, completing or
// missing the visit cancels it. A call that can't be placed never blocks saving the visit.
import { useCallback } from 'react';
import { useApp } from '../store/AppContext';
import { fullName } from './utils';
import { gapPhrase } from './callScript';
import { scheduleBolnaCall, stopBolnaCall, FINAL } from './bolna';

export const LEAD_MINUTES = 2;
const OPEN = ['Scheduled', 'Confirmed', 'Rescheduled'];

const pad = (n) => String(n).padStart(2, '0');
const fmt12 = (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
// "2026-11-29" + 14.083 (2:05 PM) -> local Date
export function visitDate(date, start) {
  const h = Math.floor(start);
  const m = Math.round((start - h) * 60);
  return new Date(`${date}T${pad(h)}:${pad(m)}`);
}

export function useVisitCalls() {
  const { state, dispatch, notify } = useApp();

  const cancelCallFor = useCallback(
    async (patientId, { quiet } = {}) => {
      const p = state.patients.find((x) => x.id === patientId);
      const sc = p?.scheduledCall;
      if (!sc?.executionId || FINAL.includes(sc.status)) return;
      try {
        await stopBolnaCall(sc.executionId);
        dispatch({ type: 'CANCEL_SCHEDULED_CALL', id: patientId });
        if (!quiet) notify(`AI call to ${p.firstName} cancelled`);
      } catch (e) {
        if (!quiet) notify(`Couldn't cancel the AI call: ${e.message}`, 'red');
      }
    },
    [state.patients, dispatch, notify],
  );

  // Schedule (or move) the call for a visit on `date` at `start` (fractional hours)
  const callForVisit = useCallback(
    async (patientId, date, start, status = 'Scheduled') => {
      const p = state.patients.find((x) => x.id === patientId);
      if (!p) return;
      if (!OPEN.includes(status)) return cancelCallFor(patientId);
      const target = visitDate(date, start);
      const callAt = new Date(target.getTime() - LEAD_MINUTES * 60 * 1000);
      if (callAt.getTime() - Date.now() < 60 * 1000) {
        notify(`Visit saved. No AI call: ${fmt12(target)} is too soon (the call goes ${LEAD_MINUTES} min before).`, 'blue');
        return;
      }
      // Same visit time already queued: nothing to do
      const sc = p.scheduledCall;
      if (sc && !FINAL.includes(sc.status) && sc.at === target.toISOString()) return;
      try {
        await cancelCallFor(patientId, { quiet: true }); // one scheduled call per patient
        const r = await scheduleBolnaCall(
          p.phone,
          { patient_name: fullName(p), first_name: p.firstName, doctor: p.doctor, condition: p.condition, overdue_item: gapPhrase(p) },
          callAt,
        );
        dispatch({
          type: 'SCHEDULE_CALL',
          id: patientId,
          call: {
            executionId: r.executionId,
            status: 'scheduled',
            at: target.toISOString(),
            callAt: callAt.toISOString(),
            time: fmt12(target),
            callTime: fmt12(callAt),
            phone: p.phone,
            by: p.doctor,
            logged: false,
            auto: true,
          },
        });
        notify(`AI will call ${p.firstName} at ${fmt12(callAt)}, ${LEAD_MINUTES} min before the visit`, 'blue');
      } catch (e) {
        notify(`Visit saved. AI call not scheduled: ${e.message}`, 'red');
      }
    },
    [state.patients, dispatch, notify, cancelCallFor],
  );

  return { callForVisit, cancelCallFor };
}
