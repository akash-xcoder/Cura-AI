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

export function gapBucket(p) {
  return p.gapType;
}
