import { todayISO, daysBetween } from './utils';

const RETURNED = ['Returned', 'Confirmed', 'Resolved', 'Rescheduled'];

export function computeMetrics(state) {
  const today = todayISO();
  const { patients, appts } = state;
  const total = patients.length || 1;

  const overdue = patients.filter((p) => p.status === 'Overdue');
  const pastDue = patients.filter((p) => p.call || p.status === 'Overdue' || (p.dueDate < today && p.status !== 'Confirmed' && p.status !== 'Resolved'));
  const called = patients.filter((p) => p.call);
  const returned = called.filter((p) => RETURNED.includes(p.status));
  const missed = patients.filter((p) => daysBetween(p.lastVisit, today) > 90 && p.status !== 'Returned');

  const outcomeCount = (list) =>
    list.reduce((acc, p) => {
      const k = p.call.outcome;
      acc[k] = (acc[k] || 0) + 1;
      return acc;
    }, {});

  const risk = { High: 0, Moderate: 0, Low: 0 };
  patients.forEach((p) => (risk[p.risk] = (risk[p.risk] || 0) + 1));

  const reasons = {};
  called.forEach((p) => (reasons[p.call.reason] = (reasons[p.call.reason] || 0) + 1));

  return {
    total: patients.length,
    appointmentsToday: appts.filter((a) => a.date === today && a.status !== 'Cancelled').length,
    overdue: overdue.length,
    overduePct: Math.round((overdue.length / total) * 100),
    pendingLabs: patients.filter((p) => p.gapType === 'Pending Lab' && !p.labUploaded).length,
    callsTriggered: state.callsTriggered,
    called: called.length,
    calledPct: Math.round((called.length / Math.max(pastDue.length, 1)) * 100),
    pastDue: pastDue.length,
    calledOutcomes: outcomeCount(called),
    returned: returned.length,
    returnedPct: Math.round((returned.length / Math.max(called.length, 1)) * 100),
    returnedOutcomes: outcomeCount(returned),
    missed: missed.length,
    missedPct: Math.round((missed.length / total) * 100),
    risk,
    reasons,
    redFlags: patients.filter((p) => p.call?.redFlag && !p.reviewed).length,
  };
}

const RESPONDED = ['Confirmed', 'Reschedule requested', 'Report received'];

// Where patients are in the two-stage outreach (counts overlap by design)
export function pipeline(state) {
  const { patients } = state;
  const total = patients.length || 1;
  const rows = [
    ['Care gaps tracked', patients.length],
    ['Reminded on WhatsApp', patients.filter((p) => p.whatsapp.status !== 'Not sent').length],
    ['Replied on WhatsApp', patients.filter((p) => RESPONDED.includes(p.whatsapp.status)).length],
    ['Reached by AI call', patients.filter((p) => p.call).length],
    ['Back in care', patients.filter((p) => RETURNED.includes(p.status)).length],
  ];
  return rows.map(([label, count]) => ({ label, count, pct: Math.round((count / total) * 100) }));
}

export function byDoctor(state, doctors) {
  return doctors.map((d) => {
    const mine = state.patients.filter((p) => p.doctor === d.name);
    const called = mine.filter((p) => p.call);
    const back = mine.filter((p) => RETURNED.includes(p.status));
    return {
      name: d.name,
      specialty: d.specialty,
      patients: mine.length,
      overdue: mine.filter((p) => p.status === 'Overdue').length,
      redFlags: mine.filter((p) => p.call?.redFlag && !p.reviewed).length,
      called: called.length,
      backPct: mine.length ? Math.round((back.length / mine.length) * 100) : 0,
    };
  });
}

// Patients the escalation rule would hand to the AI agent right now
export function autoCallEligible(state) {
  const after = state.settings.aiCallAfterDays;
  return state.patients.filter((p) => {
    if (p.status !== 'Overdue' || p.call) return false;
    const days = daysBetween(p.dueDate, todayISO());
    return p.whatsapp.status === 'No reply' || (p.whatsapp.status === 'Sent' && days >= after);
  });
}

export function gapBucket(p) {
  return p.gapType;
}
