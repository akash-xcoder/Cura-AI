// Places one AI reminder call for an appointment and records the result on it (SET_REMINDER).
// Real Bolna call for the clinic's live demo patient; a short simulated call for everyone else.
import { startBolnaCall, getBolnaCall, FINAL } from './bolna';
import { isLiveTarget, simulatedOutcome } from './reminders';
import { fullName, fmtDate, fmtHour, nowStamp } from './utils';
import { patientMeds } from './medicines';

const running = new Set(); // appointment ids with a call in progress in this tab

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// What the patient said, read from Bolna's summary / transcript / extracted data
function outcomeFromCall(exec) {
  if (exec.status === 'no-answer' || exec.status === 'busy') return { status: 'no-answer', outcome: 'No answer' };
  if (exec.status !== 'completed') return { status: 'failed', outcome: 'Call failed' };
  const x = exec.extracted || {};
  const text = `${JSON.stringify(x)} ${exec.summary || ''} ${exec.transcript || ''}`.toLowerCase();
  const requested = x.requested_appointment_date || x.requested_date || null;
  if (/reschedul|another (day|date|time)|can'?t (make|come|attend)|cannot (make|come|attend)|unable to attend|not able to (come|attend)/.test(text)) {
    return { status: 'done', outcome: 'Asked to reschedule', note: requested ? `Asked for ${requested}${x.requested_appointment_time ? `, ${x.requested_appointment_time}` : ''}.` : 'Asked to move the visit.' };
  }
  if (/confirm|will (come|attend|be there)|i('ll| will) come|yes,? (i|that)|see you/.test(text)) {
    return { status: 'done', outcome: 'Confirmed', note: 'Patient confirmed on the call.' };
  }
  return { status: 'done', outcome: 'Reminder delivered', note: 'The reminder was given. Review the call summary.' };
}

export async function runReminderCall(appt, state, dispatch) {
  if (running.has(appt.id)) return;
  running.add(appt.id);
  const p = state.patients.find((x) => x.id === appt.patientId);
  const live = isLiveTarget(state.settings, appt);
  try {
    dispatch({ type: 'SET_REMINDER', apptId: appt.id, reminder: { status: 'calling', live, startedAt: nowStamp(), error: null } });

    if (!live) {
      await wait(2500);
      const r = simulatedOutcome(appt);
      dispatch({ type: 'SET_REMINDER', apptId: appt.id, reminder: { ...r, live: false, at: nowStamp() } });
      return;
    }

    // Variables the Bolna "Cura AI patient follow-up" agent prompt uses
    const { executionId } = await startBolnaCall(state.settings.liveCalls.phone, {
      patient_name: p ? fullName(p) : 'there',
      patient_id: appt.patientId,
      patient_phone: state.settings.liveCalls.phone,
      doctor_name: p?.doctor || 'your doctor',
      hospital_name: state.settings.clinicName,
      appointment_date: fmtDate(appt.date, { weekday: 'long', day: 'numeric', month: 'long' }),
      appointment_time: fmtHour(appt.start),
      consultation_date: p?.lastVisit ? fmtDate(p.lastVisit, { day: 'numeric', month: 'long' }) : 'your last visit',
      treatment_plan_summary: p ? `${p.condition}. Medicines: ${patientMeds(p).map((m) => m.name).join(', ') || 'as prescribed'}.` : 'as advised by your doctor',
    });
    dispatch({ type: 'SET_REMINDER', apptId: appt.id, reminder: { executionId } });

    // Follow the call until Bolna reports a final state (up to ~10 minutes)
    for (let i = 0; i < 200; i++) {
      await wait(3000);
      const exec = await getBolnaCall(executionId);
      if (FINAL.includes(exec.status)) {
        const r = outcomeFromCall(exec);
        dispatch({
          type: 'SET_REMINDER',
          apptId: appt.id,
          reminder: { ...r, live: true, at: nowStamp(), summary: exec.summary || '', recordingUrl: exec.recordingUrl || null, duration: exec.duration || null },
        });
        return;
      }
    }
    dispatch({ type: 'SET_REMINDER', apptId: appt.id, reminder: { status: 'failed', outcome: 'Call timed out', live: true, at: nowStamp() } });
  } catch (e) {
    dispatch({ type: 'SET_REMINDER', apptId: appt.id, reminder: { status: 'failed', outcome: 'Call failed', error: e?.message || String(e), live, at: nowStamp() } });
  } finally {
    running.delete(appt.id);
  }
}

export const isRunning = (apptId) => running.has(apptId);
