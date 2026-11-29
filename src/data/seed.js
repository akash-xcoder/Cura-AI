import { addDays, todayISO, startOfWeek, uid, fmtDate } from '../lib/utils';
import { buildCall, whatsappMessage, taskForCall } from '../lib/callScript';
import { demoVitals } from '../lib/vitals';

export const DEFAULT_SETTINGS = {
  clinicName: 'Sunrise Multispeciality Clinic',
  coordinator: 'Neha Kapoor',
  language: 'en', // default WhatsApp reminder language
  aiCallAfterDays: 3, // days overdue with no reply before the AI agent calls
  clinicPhone: '+91 11 4000 1234', // demo front-desk number
  signReminders: true, // end WhatsApp reminders with the clinic name and number
  autoTasks: true, // every AI call leaves a follow-up task for the care team
  // Real AI reminder calls go only to this showcase patient, at this number (set by the clinic in Settings)
  liveCalls: { enabled: false, patientId: 'p1', phone: '' },
};

export const DOCTORS = [
  { name: 'Dr. Priya Sharma', specialty: 'Cardiologist' },
  { name: 'Dr. Arjun Mehta', specialty: 'Endocrinologist' },
  { name: 'Dr. Kavita Rao', specialty: 'Obstetrician' },
];

// raw profiles: dueOffset is days from today (negative = in the past)
const RAW = [
  { f: 'Ramesh', l: 'Kumar', g: 'Male', age: 58, bg: 'B+', cond: 'Post-Angioplasty', doc: 0, risk: 'High', gap: 'Overdue Follow-up', due: -9, city: 'Delhi', area: 'Lajpat Nagar', pin: '110024', wa: 'No reply', call: 'Symptoms Worsened', last: 52 },
  { f: 'Sunita', l: 'Devi', g: 'Female', age: 64, bg: 'O+', cond: 'Hypertension', doc: 0, risk: 'High', gap: 'Missed Appointment', due: -6, city: 'Delhi', area: 'Rohini', pin: '110085', wa: 'No reply', call: 'Transport Issue', last: 97 },
  { f: 'Anil', l: 'Verma', g: 'Male', age: 52, bg: 'A+', cond: 'Type 2 Diabetes', doc: 1, risk: 'Moderate', gap: 'Pending Lab', lab: 'HbA1c', due: -4, city: 'Gurugram', area: 'Sector 45', pin: '122003', wa: 'Sent', last: 61 },
  { f: 'Meera', l: 'Iyer', g: 'Female', age: 29, bg: 'AB+', cond: 'Prenatal Care (24 weeks)', doc: 2, risk: 'Moderate', gap: 'Pending Lab', lab: 'Glucose tolerance test', due: 0, city: 'Bengaluru', area: 'Indiranagar', pin: '560038', wa: 'Not sent', last: 21 },
  { f: 'Farhan', l: 'Sheikh', g: 'Male', age: 45, bg: 'O-', cond: 'Heart Failure (HFrEF)', doc: 0, risk: 'High', gap: 'Overdue Follow-up', due: -15, city: 'Mumbai', area: 'Kurla', pin: '400070', wa: 'No reply', call: 'Financial Concern', last: 104 },
  { f: 'Lakshmi', l: 'Narayanan', g: 'Female', age: 71, bg: 'B+', cond: 'Hypothyroidism', doc: 1, risk: 'Low', gap: 'Pending Lab', lab: 'TSH, Free T4', due: -3, city: 'Chennai', area: 'Adyar', pin: '600020', wa: 'No reply', call: 'Pending Labs', last: 88 },
  { f: 'Vikram', l: 'Singh', g: 'Male', age: 39, bg: 'A-', cond: 'Hypertension', doc: 0, risk: 'Moderate', gap: 'Missed Appointment', due: -5, city: 'Jaipur', area: 'Malviya Nagar', pin: '302017', wa: 'No reply', call: 'Forgot / Busy', last: 70 },
  { f: 'Pooja', l: 'Patel', g: 'Female', age: 34, bg: 'B-', cond: 'PCOS with Thyroid', doc: 1, risk: 'Low', gap: 'Overdue Follow-up', due: -8, city: 'Ahmedabad', area: 'Satellite', pin: '380015', wa: 'No reply', call: 'Feeling Better', last: 112 },
  { f: 'Rajesh', l: 'Gupta', g: 'Male', age: 61, bg: 'O+', cond: 'Type 2 Diabetes with CKD', doc: 1, risk: 'High', gap: 'Pending Lab', lab: 'Kidney function test (eGFR)', due: -11, city: 'Lucknow', area: 'Gomti Nagar', pin: '226010', wa: 'No reply', last: 95 },
  { f: 'Ananya', l: 'Reddy', g: 'Female', age: 26, bg: 'A+', cond: 'Prenatal Care (32 weeks)', doc: 2, risk: 'High', gap: 'Missed Appointment', due: -2, city: 'Hyderabad', area: 'Kondapur', pin: '500084', wa: 'Sent', last: 30 },
  { f: 'Suresh', l: 'Nair', g: 'Male', age: 67, bg: 'AB-', cond: 'Atrial Fibrillation', doc: 0, risk: 'High', gap: 'Pending Lab', lab: 'INR (PT/INR)', due: 1, city: 'Kochi', area: 'Kakkanad', pin: '682030', wa: 'Sent', last: 27 },
  { f: 'Kavya', l: 'Joshi', g: 'Female', age: 42, bg: 'O+', cond: 'Hypertension', doc: 0, risk: 'Low', gap: 'Overdue Follow-up', due: -20, city: 'Pune', area: 'Kothrud', pin: '411038', wa: 'No reply', call: 'Forgot / Busy', returned: true, last: 4 },
  { f: 'Mohammed', l: 'Irfan', g: 'Male', age: 55, bg: 'B+', cond: 'Post-Angioplasty', doc: 0, risk: 'Moderate', gap: 'Pending Lab', lab: 'Lipid profile & ECG', due: 3, city: 'Bhopal', area: 'Arera Colony', pin: '462016', wa: 'Confirmed', last: 40 },
  { f: 'Geeta', l: 'Bhatia', g: 'Female', age: 49, bg: 'A+', cond: 'Type 2 Diabetes', doc: 1, risk: 'Moderate', gap: 'Missed Appointment', due: -7, city: 'Chandigarh', area: 'Sector 22', pin: '160022', wa: 'No reply', call: 'Transport Issue', last: 128 },
  { f: 'Harish', l: 'Chandra', g: 'Male', age: 73, bg: 'O+', cond: 'COPD with Hypertension', doc: 0, risk: 'Low', gap: 'Overdue Follow-up', due: 2, city: 'Kolkata', area: 'Salt Lake', pin: '700091', wa: 'Not sent', last: 85 },
];

// Every demo patient uses the clinic's Bolna-verified test number (WhatsApp and emergency)
const DEMO_PHONE = '+91 86603 92925';

// A second batch of demo insights. Also added once to demos saved before they existed.
export function extraInsights() {
  return [
    { id: uid('al'), kind: 'insight', patientId: 'p4', text: 'Meera Iyer has a glucose tolerance test due today at 24 weeks — send the reminder this morning', time: 'Today, 8:15 am', ack: false },
    { id: uid('al'), kind: 'insight', patientId: 'p3', text: 'Anil Verma has not replied to the HbA1c reminder for 4 days — due for an AI voice call', time: 'Today, 8:00 am', ack: false },
    { id: uid('al'), kind: 'insight', patientId: 'p6', text: 'Lakshmi Narayanan agreed on the AI call to send her thyroid report — nothing uploaded yet', time: 'Yesterday', ack: false },
    { id: uid('al'), kind: 'insight', patientId: 'p2', text: 'Weekend morning slots are the most requested visit time on AI calls this month', time: '3 days ago', ack: false },
  ];
}

export function makeSeed() {
  const today = todayISO();
  const patients = RAW.map((r, i) => {
    const dueDate = addDays(today, r.due);
    const p = {
      id: `p${i + 1}`,
      firstName: r.f,
      lastName: r.l,
      gender: r.g,
      age: r.age,
      bloodGroup: r.bg,
      phone: DEMO_PHONE,
      emergency: DEMO_PHONE,
      doctor: DOCTORS[r.doc].name,
      condition: r.cond,
      risk: r.risk,
      gapType: r.gap,
      dueDate,
      pendingLab: r.lab || '',
      remarks: '',
      city: r.city,
      area: r.area,
      pin: r.pin,
      lastVisit: addDays(today, -r.last),
      status: r.due < 0 ? 'Overdue' : 'Due',
      whatsapp: { status: r.wa, log: [] },
      call: null,
      labUploaded: false,
      reviewed: false,
      timeline: [
        { date: addDays(today, -r.last), text: 'Last clinic visit', kind: 'visit' },
        { date: dueDate, text: `${r.gap} due${r.lab ? ` — ${r.lab}` : ''}`, kind: 'due' },
      ],
    };

    p.vitals = demoVitals(p); // readings the doctor recorded at past visits

    if (r.wa !== 'Not sent') {
      p.whatsapp.log.push({ from: 'clinic', text: whatsappMessage(p), time: `${fmtDate(dueDate)}, 9:00 am` });
      p.timeline.push({ date: dueDate, text: 'WhatsApp reminder sent', kind: 'whatsapp' });
    }
    if (r.wa === 'Confirmed') {
      p.whatsapp.log.push({ from: 'patient', text: '1️⃣ Confirm', time: `${fmtDate(dueDate)}, 9:14 am` });
      p.status = 'Confirmed';
    }

    if (r.call) {
      const { transcript, extracted } = buildCall(p, r.call);
      const callDate = addDays(today, Math.max(r.due + 2, -2));
      p.call = { status: 'Completed', at: callDate, transcript, ...extracted };
      p.timeline.push({ date: callDate, text: `AI call — ${extracted.outcome} (${r.call})`, kind: extracted.redFlag ? 'redflag' : 'call' });
      if (extracted.preferredDate && !extracted.redFlag) {
        p.status = 'Rescheduled';
        p.timeline.push({ date: extracted.preferredDate, text: 'Rescheduled visit', kind: 'appointment' });
      }
    }

    if (r.returned) {
      p.status = 'Returned';
      p.timeline.push({ date: addDays(today, -4), text: 'Returned to care — visit completed', kind: 'visit' });
    }
    p.timeline.sort((a, b) => a.date.localeCompare(b.date));
    return p;
  });

  // Appointments for the doctor calendar (current week + scheduled reschedules)
  const wk = startOfWeek(today);
  const appts = [];
  const add = (pid, dayOffsetOrISO, start, type, status, dur = 0.5) => {
    const date = typeof dayOffsetOrISO === 'string' ? dayOffsetOrISO : addDays(wk, dayOffsetOrISO);
    appts.push({ id: uid('a'), patientId: pid, date, start, duration: dur, type, status });
  };
  add('p13', 0, 9.5, 'Pre-review consult', 'Completed');
  add('p2', 0, 11, 'BP review', 'Missed');
  add('p12', 1, 10, 'Follow-up', 'Completed');
  add('p11', 1, 15, 'INR check review', 'Scheduled');
  add('p15', 2, 9, 'Follow-up', 'Scheduled');
  add('p1', 2, 11.5, 'Post-PCI follow-up', 'Missed', 1);
  add('p5', 3, 14, 'HF titration review', 'Scheduled', 1);
  add('p13', 3, 10, 'Lipid & ECG review', 'Confirmed');
  add('p4', 2, 12, 'Antenatal visit', 'Scheduled');
  add('p10', 4, 10.5, 'Antenatal visit', 'Scheduled');
  add('p3', 4, 15.5, 'Diabetes review', 'Scheduled');
  add('p9', 1, 12, 'CKD review', 'Missed');
  add('p14', 0, 16, 'Diabetes review', 'Missed');
  add('p6', 3, 11, 'Thyroid review', 'Scheduled');
  add('p8', 5, 10, 'Thyroid follow-up', 'Scheduled');
  // today always has at least a few appointments
  add('p13', today, 16.5, 'Medication check', 'Confirmed');
  add('p11', today, 9, 'Anticoagulation clinic', 'Scheduled');
  add('p4', today, 14.5, 'Lab counselling', 'Scheduled');

  // reschedules from AI calls
  patients.forEach((p) => {
    if (p.status === 'Rescheduled' && p.call?.preferredDate) {
      add(p.id, p.call.preferredDate, 10, 'Rescheduled visit', 'Rescheduled');
    }
  });

  const alerts = [
    { id: uid('al'), kind: 'redflag', patientId: 'p1', text: 'Ramesh Kumar reported chest tightness & dizziness on AI call — Dr. Priya Sharma notified', time: 'Today, 9:42 am', ack: false },
    { id: uid('al'), kind: 'insight', patientId: 'p5', text: 'Farhan Sheikh is delaying heart-failure review over cost — flag for Ayushman Bharat counselling', time: 'Yesterday', ack: false },
    { id: uid('al'), kind: 'insight', patientId: 'p9', text: 'Rajesh Gupta has 11 days of no response to WhatsApp — eligible for AI voice call', time: 'Yesterday', ack: false },
    { id: uid('al'), kind: 'insight', patientId: 'p2', text: 'Transport is the top drop-off reason this week for patients over 60', time: '2 days ago', ack: false },
    ...extraInsights(),
  ];

  // Follow-up jobs and an activity trail derived from the seeded AI calls
  const called = patients.filter((p) => p.call);
  const tasks = called.map((p, i) => ({
    id: uid('t'),
    done: p.status === 'Returned',
    doneAt: p.status === 'Returned' ? fmtDate(addDays(today, -4)) : null,
    createdAt: fmtDate(p.call.at),
    ...taskForCall(p, p.call),
  }));
  const activity = [];
  patients.forEach((p) => {
    const name = `${p.firstName} ${p.lastName}`;
    if (p.whatsapp.status !== 'Not sent') {
      activity.push({ day: p.dueDate, actor: 'Care team', text: `Sent a WhatsApp reminder to ${name}`, patientId: p.id, time: '9:00 am' });
    }
    if (p.whatsapp.status === 'Confirmed') {
      activity.push({ day: p.dueDate, actor: 'Patient', text: `${name} confirmed the visit on WhatsApp`, patientId: p.id, time: '9:14 am' });
    }
    if (p.call) {
      activity.push({ day: p.call.at, actor: 'AI agent', text: `Called ${name}: ${p.call.outcome.toLowerCase()} (${p.call.reason})`, patientId: p.id, time: '10:30 am' });
    }
    if (p.status === 'Returned') {
      activity.push({ day: addDays(today, -4), actor: 'Doctor', text: `Appointment for ${name} set to completed`, patientId: p.id, time: '11:15 am' });
    }
  });
  activity.sort((a, b) => b.day.localeCompare(a.day) || b.time.localeCompare(a.time));

  return {
    patients,
    appts,
    alerts,
    tasks,
    activity: activity.map(({ day, time, ...rest }) => ({ id: uid('ac'), ...rest, at: `${fmtDate(day)}, ${time}` })),
    settings: { ...DEFAULT_SETTINGS },
    callsTriggered: 34,
    demoInsights: 2,
    version: 4,
  };
}

// Historical monthly trend (last value is replaced by live numbers)
export const MONTHS = (() => {
  const out = [];
  const d = new Date();
  for (let i = 5; i >= 0; i--) {
    const x = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push(x.toLocaleDateString('en-IN', { month: 'short' }));
  }
  return out;
})();

export const HISTORY = {
  overduePct: [52, 49, 47, 45, 43],
  calledPct: [55, 60, 64, 68, 70],
  returnedPct: [38, 44, 49, 55, 58],
  missedPct: [41, 39, 38, 36, 35],
  riskWeekly: { High: +2, Moderate: -1, Low: +3 },
  highRisk: [9, 8, 8, 7], // demo history: high-risk patients at the end of the four months before this one
};
