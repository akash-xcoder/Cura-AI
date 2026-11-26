import { daysBetween, daysOverdue, todayISO } from './utils';

const BASE = { High: 40, Moderate: 25, Low: 10 };
const BACK_IN_CARE = ['Returned', 'Confirmed', 'Resolved'];

// Explainable drop-off risk score (0–100). Every point comes from a named factor,
// so the care team can see why a patient is ranked where they are.
export function riskScore(p) {
  const factors = [{ label: `${p.risk} clinical risk`, points: BASE[p.risk] ?? 20 }];
  const add = (label, points) => factors.push({ label, points });

  const days = daysOverdue(p);
  if (p.status === 'Overdue' && days > 0) add(`${days} day${days === 1 ? '' : 's'} overdue`, Math.min(days * 2, 24));
  if (p.whatsapp.status === 'No reply') add('No reply on WhatsApp', 10);
  if (p.age >= 65) add('Age 65 or above', 8);
  if (daysBetween(p.lastVisit, todayISO()) > 90) add('No visit in 3 months', 8);
  if (p.call?.redFlag && !p.reviewed) add('Worsening symptoms on AI call', 20);
  if (p.gapType === 'Pending Lab' && !p.labUploaded) add('Investigation still pending', 5);
  if (BACK_IN_CARE.includes(p.status)) add('Back in care', -20);
  else if (p.status === 'Rescheduled') add('New visit booked', -10);

  const score = Math.max(0, Math.min(100, factors.reduce((sum, f) => sum + f.points, 0)));
  return { score, factors, band: score >= 60 ? 'red' : score >= 35 ? 'amber' : 'green' };
}
