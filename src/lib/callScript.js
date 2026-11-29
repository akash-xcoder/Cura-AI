import { addDays, todayISO, fmtDate, parseISO, DROP_OFF_REASONS } from './utils';

// Builds a realistic AI voice-agent transcript for a given drop-off scenario,
// plus the structured fields the "AI" extracts from it.
export function buildCall(patient, reason) {
  const first = patient.firstName;
  const doc = patient.doctor;
  const gap = gapPhrase(patient);
  const preferred = addDays(todayISO(), reason === 'Symptoms Worsened' ? 0 : reason === 'Financial Concern' ? 5 : 3);

  const opening = [
    { s: 'ai', t: `Namaste, am I speaking with ${first} ${patient.lastName}?` },
    { s: 'patient', t: 'Haan ji, speaking. Who is this?' },
    { s: 'ai', t: `This is the Cura care assistant calling on behalf of ${doc}'s clinic. We noticed your ${gap} is overdue. Do you have two minutes?` },
    { s: 'patient', t: 'Yes, tell me.' },
  ];

  const bodies = {
    'Forgot / Busy': [
      { s: 'patient', t: 'Sorry, it completely slipped my mind. Work has been very hectic this month.' },
      { s: 'ai', t: 'I understand. Keeping this visit helps us make sure your treatment is working. Can I book you for a convenient time?' },
      { s: 'patient', t: `Yes, ${fmtDate(preferred, { weekday: 'long' })} morning works for me.` },
      { s: 'ai', t: `Done. I've noted ${fmtDate(preferred, { weekday: 'long', day: 'numeric', month: 'short' })}, morning slot. You'll get a WhatsApp confirmation shortly.` },
    ],
    'Transport Issue': [
      { s: 'patient', t: 'Getting to the clinic is hard. My son works and there is nobody to bring me.' },
      { s: 'ai', t: 'Thank you for telling me. The clinic can arrange a teleconsultation, or a morning slot when traffic is lighter. Which would help?' },
      { s: 'patient', t: 'A morning slot on the weekend would be better, my son can come then.' },
      { s: 'ai', t: `I'll request a weekend morning slot near ${fmtDate(preferred, { day: 'numeric', month: 'short' })} and ask the care team to confirm.` },
    ],
    'Financial Concern': [
      { s: 'patient', t: 'Honestly, the tests and medicines are getting expensive. I was waiting till next month.' },
      { s: 'ai', t: 'I understand. The care team can check if you are eligible for Ayushman Bharat or the clinic’s subsidised package. Would you like a call back about that?' },
      { s: 'patient', t: 'Yes, that would really help.' },
      { s: 'ai', t: 'I have logged this for the care coordinator. They will call you within two days to discuss options.' },
    ],
    'Feeling Better': [
      { s: 'patient', t: 'I am feeling fine now, so I thought there is no need to come.' },
      { s: 'ai', t: `That's good to hear. Even when you feel well, ${doc} needs to review your progress and adjust medicines safely. Can we call you next week to fix a time?` },
      { s: 'patient', t: 'Okay, call me next week.' },
      { s: 'ai', t: 'Noted. We will remind you next week. Please continue your medicines as prescribed.' },
    ],
    'Pending Labs': [
      { s: 'patient', t: `I haven't done the ${patient.pendingLab || 'blood test'} yet, so I didn't book the follow-up.` },
      { s: 'ai', t: 'No problem. You can do the test at any partner lab and upload the report from the WhatsApp link. Shall I book the follow-up after that?' },
      { s: 'patient', t: `Yes, I'll get the test done tomorrow and come on ${fmtDate(preferred, { weekday: 'long' })}.` },
      { s: 'ai', t: `Great. Follow-up noted for ${fmtDate(preferred, { day: 'numeric', month: 'short' })}. I'll send the upload link on WhatsApp.` },
    ],
    'Symptoms Worsened': [
      { s: 'patient', t: 'Actually, for two days I have had chest tightness and some dizziness when I climb stairs.' },
      { s: 'ai', t: 'Thank you for telling me. Is the tightness there right now, or does it spread to your arm, jaw or back?' },
      { s: 'patient', t: 'It is mild now, but yesterday it went to my left arm for some time.' },
      { s: 'ai', t: `This needs urgent attention. I am alerting ${doc} immediately. If the pain returns or gets worse, please go to the nearest emergency or call 108.` },
      { s: 'patient', t: 'Okay, I understand.' },
      { s: 'ai', t: 'The clinic will call you back within 30 minutes. Please keep your phone close.' },
    ],
  };

  const closing = [
    { s: 'patient', t: 'Thank you.' },
    { s: 'ai', t: 'Take care. Goodbye.' },
  ];

  const transcript = [...opening, ...(bodies[reason] || bodies['Forgot / Busy']), ...closing];

  const outcomeMap = {
    'Forgot / Busy': 'Agreed to visit',
    'Transport Issue': 'Agreed to visit',
    'Pending Labs': 'Agreed to visit',
    'Feeling Better': 'Remind to call',
    'Financial Concern': 'Drop-off reason logged',
    'Symptoms Worsened': 'Red flag escalated',
  };

  const summaries = {
    'Forgot / Busy': `${first} forgot due to work and agreed to visit on ${fmtDate(preferred)}.`,
    'Transport Issue': `${first} has no one to bring them. Requested a weekend morning slot.`,
    'Financial Concern': `${first} is delaying care due to cost. Coordinator to discuss subsidy options.`,
    'Feeling Better': `${first} feels well and skipped the visit. Asked to be called again next week.`,
    'Pending Labs': `${first} will complete the ${patient.pendingLab || 'pending test'} and visit on ${fmtDate(preferred)}.`,
    'Symptoms Worsened': `${first} reported chest tightness radiating to left arm with dizziness. Doctor alerted.`,
  };

  return {
    transcript,
    extracted: {
      outcome: outcomeMap[reason],
      reason,
      redFlag: reason === 'Symptoms Worsened',
      preferredDate: reason === 'Feeling Better' || reason === 'Financial Concern' ? null : preferred,
      summary: summaries[reason],
    },
  };
}

export function gapPhrase(p) {
  if (p.gapType === 'Pending Lab') return `${p.pendingLab || 'lab investigation'}`;
  if (p.gapType === 'Missed Appointment') return 'appointment';
  return 'follow-up visit';
}

export const LANGUAGES = [
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिंदी' },
];

// `sign` ({ name, phone }) adds the clinic's signature under the message
export function whatsappMessage(p, lang = 'en', sign = null) {
  const body = whatsappBody(p, lang);
  return sign?.name ? `${body}\n\n— ${sign.name}${sign.phone ? `, ${sign.phone}` : ''}` : body;
}

// The signature for reminders, or null when the clinic turned it off
export function reminderSignature(settings) {
  return settings.signReminders ? { name: settings.clinicName, phone: settings.clinicPhone } : null;
}

function whatsappBody(p, lang) {
  if (lang === 'hi') return whatsappHindi(p);
  const when = fmtDate(p.dueDate, { weekday: 'long', day: 'numeric', month: 'short' });
  if (p.gapType === 'Pending Lab') {
    return `Namaste ${p.firstName} 🙏

This is a reminder from ${p.doctor}'s clinic. Your ${p.pendingLab || 'lab test'} was due on ${when}.

Please reply:
1️⃣ Confirm — I'll get it done
2️⃣ Reschedule
3️⃣ Upload report 📎`;
  }
  if (p.gapType === 'Missed Appointment') {
    return `Namaste ${p.firstName} 🙏

We missed you at ${p.doctor}'s clinic on ${when}. Regular visits help keep your ${p.condition} under control.

Please reply:
1️⃣ Confirm a new visit
2️⃣ Reschedule`;
  }
  return `Namaste ${p.firstName} 🙏

Your follow-up with ${p.doctor} for ${p.condition} is due on ${when}.

Please reply:
1️⃣ Confirm
2️⃣ Reschedule`;
}

function whatsappHindi(p) {
  const when = parseISO(p.dueDate).toLocaleDateString('hi-IN', { weekday: 'long', day: 'numeric', month: 'short' });
  if (p.gapType === 'Pending Lab') {
    return `नमस्ते ${p.firstName} 🙏

${p.doctor} के क्लिनिक से रिमाइंडर: आपकी ${p.pendingLab || 'लैब'} जांच ${when} को होनी थी।

कृपया जवाब दें:
1️⃣ कन्फर्म — जांच करवा लूंगा/लूंगी
2️⃣ समय बदलें
3️⃣ रिपोर्ट अपलोड करें 📎`;
  }
  if (p.gapType === 'Missed Appointment') {
    return `नमस्ते ${p.firstName} 🙏

${when} को ${p.doctor} के क्लिनिक में आपकी अपॉइंटमेंट छूट गई। नियमित जांच से आपकी सेहत पर नज़र बनी रहती है।

कृपया जवाब दें:
1️⃣ नई अपॉइंटमेंट कन्फर्म करें
2️⃣ समय बदलें`;
  }
  return `नमस्ते ${p.firstName} 🙏

${p.doctor} के साथ आपका फॉलो-अप ${when} को है।

कृपया जवाब दें:
1️⃣ कन्फर्म
2️⃣ समय बदलें`;
}

// Scenario the AI call simulator starts with for a patient
export function defaultScenario(p) {
  if (p.call?.reason) return p.call.reason;
  if (p.gapType === 'Pending Lab') return 'Pending Labs';
  const i = p.id.split('').reduce((sum, c) => sum + c.charCodeAt(0), 0);
  return DROP_OFF_REASONS[i % DROP_OFF_REASONS.length];
}

// The follow-up job an AI call leaves for the care team
export function taskForCall(p, extracted, from = todayISO()) {
  const name = `${p.firstName} ${p.lastName}`.trim();
  const map = {
    'Forgot / Busy': [`Send visit confirmation on WhatsApp to ${name}`, 0],
    'Transport Issue': [`Arrange a weekend morning slot or teleconsult for ${name}`, 1],
    'Financial Concern': [`Call ${name} about Ayushman Bharat and subsidy options`, 2],
    'Feeling Better': [`Call ${name} again to fix a visit`, 7],
    'Pending Labs': [`Send the lab report upload link to ${name}`, 0],
    'Symptoms Worsened': [`Confirm ${p.doctor} called back ${name} (red flag)`, 0],
  };
  const [text, inDays] = map[extracted.reason] || [`Follow up with ${name} after AI call`, 1];
  return { text, due: addDays(from, inDays), patientId: p.id, source: 'AI call', urgent: !!extracted.redFlag };
}
