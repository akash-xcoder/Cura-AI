import { Btn, Select } from '../components/ui';
import { useState } from 'react';
import { useApp } from '../store/AppContext';
import { DOCTORS } from '../data/seed';
import { allDoctors } from '../lib/doctors';
import { addDays, todayISO, uid, daysBetween } from '../lib/utils';
import { useCare } from './CareTeam';
import PatientLoginFields, { LoginShareCard } from './PatientLoginFields';
import { createPatientLogin, EMAIL_RE } from '../lib/patientAccount';

const EMPTY = {
  firstName: '',
  lastName: '',
  gender: 'Female',
  dob: '',
  age: '',
  bloodGroup: 'O+',
  phone: '+91 ',
  emergency: '+91 ',
  doctor: DOCTORS[0].name,
  condition: '',
  risk: 'Moderate',
  gapType: 'Overdue Follow-up',
  dueDate: addDays(todayISO(), 3),
  pendingLab: '',
  remarks: '',
  city: '',
  area: '',
  pin: '',
};

const GAP_OPTIONS = [
  { value: 'Missed Appointment', label: 'Appointment' },
  { value: 'Pending Lab', label: 'Lab test' },
  { value: 'Overdue Follow-up', label: 'Follow-up' },
];

export default function Registration({ onDone }) {
  const { state, dispatch, notify } = useApp();
  const care = useCare();
  const [f, setF] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  // Optional: a sign-in so the patient can log in to their own dashboard
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  // After registering with a login: the details to hand to the patient
  const [shared, setShared] = useState(null); // { name, email, password, phone, status, error }
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const ageFromDob = (dob) => (dob ? Math.floor(daysBetween(dob, todayISO()) / 365.25) : '');

  const validate = () => {
    const e = {};
    if (!f.firstName.trim()) e.firstName = 'Enter a first name';
    if (!f.lastName.trim()) e.lastName = 'Enter a last name';
    if (!f.dob && !f.age) e.age = 'Enter date of birth or age';
    if (f.phone.replace(/\D/g, '').length < 12) e.phone = 'Enter a 10-digit number after +91';
    if (!f.condition.trim()) e.condition = 'Enter the condition or diagnosis';
    if (!f.dueDate) e.dueDate = 'Pick a due date';
    if (f.gapType === 'Pending Lab' && !f.pendingLab.trim()) e.pendingLab = 'Name the pending test';
    if (f.pin && !/^\d{6}$/.test(f.pin)) e.pin = 'Pin code is 6 digits';
    if (loginEmail.trim() || loginPassword) {
      if (!EMAIL_RE.test(loginEmail.trim())) e.loginEmail = "Enter the patient's email";
      if (loginPassword.length < 8) e.loginPassword = 'At least 8 characters';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    const today = todayISO();
    const overdue = f.dueDate < today;
    const p = {
      id: uid('p'),
      firstName: f.firstName.trim(),
      lastName: f.lastName.trim(),
      gender: f.gender,
      age: f.age !== '' ? Number(f.age) : ageFromDob(f.dob),
      dob: f.dob,
      bloodGroup: f.bloodGroup,
      phone: f.phone.trim(),
      emergency: f.emergency.trim().length > 4 ? f.emergency.trim() : '—',
      doctor: f.doctor,
      condition: f.condition.trim(),
      risk: f.risk,
      gapType: f.gapType,
      dueDate: f.dueDate,
      pendingLab: f.gapType === 'Pending Lab' ? f.pendingLab.trim() : f.pendingLab.trim(),
      remarks: f.remarks.trim(),
      city: f.city.trim() || '—',
      area: f.area.trim() || '—',
      pin: f.pin.trim(),
      lastVisit: today,
      status: overdue ? 'Overdue' : 'Due',
      whatsapp: { status: 'Not sent', log: [] },
      call: null,
      labUploaded: false,
      reviewed: false,
      timeline: [
        { date: today, text: 'Registered on Cura AI', kind: 'visit' },
        { date: f.dueDate, text: `${f.gapType} due${f.pendingLab ? ` — ${f.pendingLab}` : ''}`, kind: 'due' },
      ].sort((a, b) => a.date.localeCompare(b.date)),
    };
    dispatch({ type: 'ADD_PATIENT', patient: p });
    notify(`${p.firstName} ${p.lastName} added to the care-gap queue`);
    setLoginEmail('');
    setLoginPassword('');
    setF(EMPTY);
    care.setDirFilter('All');
    if (!loginEmail.trim()) {
      onDone();
      return;
    }
    // Stay here to show the login details to share with the patient
    const email = loginEmail.trim().toLowerCase();
    const base = { name: p.firstName, email, password: loginPassword, phone: p.phone };
    setShared({ ...base, status: 'creating' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    createPatientLogin(p.id, email, loginPassword)
      .then((r) => {
        dispatch({ type: 'LINK_PATIENT_ACCOUNT', id: p.id, userId: r.userId, email });
        setShared({ ...base, status: 'done' });
      })
      .catch((err) => setShared({ ...base, status: 'error', error: err.message }));
  };

  const err = (k) => errors[k] && <small className="field-err">{errors[k]}</small>;

  if (shared) {
    return (
      <div className="page page-narrow">
        <header className="page-head">
          <div>
            <h1>Patient registered</h1>
            <p className="muted">{shared.name} is in the care-gap queue.</p>
          </div>
        </header>
        {shared.status === 'creating' && <p className="pl-note">Creating {shared.name}'s login…</p>}
        {shared.status === 'done' && <LoginShareCard {...shared} onDone={() => { setShared(null); onDone(); }} />}
        {shared.status === 'error' && (
          <div className="banner banner-red">
            The login wasn't created: {shared.error} You can try again from {shared.name}'s patient window.
            <div className="banner-actions">
              <Btn variant="ghost" size="sm" onClick={() => { setShared(null); onDone(); }}>Go to patients</Btn>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Register patient</h1>
          <p className="muted">The patient joins the care-gap queue immediately and appears in every dashboard.</p>
        </div>
      </header>

      <form className="card form" onSubmit={submit} noValidate>
        <fieldset>
          <legend>Patient details</legend>
          <div className="form-grid">
            <Field label="First name" err={err('firstName')}>
              <input value={f.firstName} onChange={set('firstName')} placeholder="Asha" />
            </Field>
            <Field label="Last name" err={err('lastName')}>
              <input value={f.lastName} onChange={set('lastName')} placeholder="Menon" />
            </Field>
            <Field label="Gender">
              <Select value={f.gender} onChange={set('gender')}>
                <option>Female</option>
                <option>Male</option>
                <option>Other</option>
              </Select>
            </Field>
            <Field label="Date of birth">
              <input type="date" value={f.dob} max={todayISO()} onChange={(e) => setF((x) => ({ ...x, dob: e.target.value, age: e.target.value ? String(ageFromDob(e.target.value)) : x.age }))} />
            </Field>
            <Field label="Age" err={err('age')}>
              <input type="number" min="0" max="120" value={f.age} onChange={set('age')} placeholder="45" />
            </Field>
            <Field label="Blood group">
              <Select value={f.bloodGroup} onChange={set('bloodGroup')}>
                {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </Select>
            </Field>
            <Field label="Contact / WhatsApp number" err={err('phone')}>
              <input type="tel" value={f.phone} onChange={set('phone')} placeholder="+91 98765 43210" />
            </Field>
            <Field label="Emergency number">
              <input type="tel" value={f.emergency} onChange={set('emergency')} />
            </Field>
          </div>
        </fieldset>

        <fieldset>
          <legend>Clinical & care gap</legend>
          <div className="form-grid">
            <Field label="Assigned doctor">
              <Select value={f.doctor} onChange={set('doctor')}>
                {allDoctors(state).map((d) => (
                  <option key={d.name} value={d.name}>
                    {d.name}, {d.specialty}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Condition / diagnosis" err={err('condition')}>
              <input value={f.condition} onChange={set('condition')} placeholder="Type 2 Diabetes" />
            </Field>
            <Field label="Risk level" group>
              <div className="choice">
                {['High', 'Moderate', 'Low'].map((r) => (
                  <button type="button" key={r} className={`choice-btn risk-${r} ${f.risk === r ? 'on' : ''}`} onClick={() => setF((x) => ({ ...x, risk: r }))}>
                    {r}
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Care gap type" group>
              <div className="choice">
                {GAP_OPTIONS.map((g) => (
                  <button type="button" key={g.value} className={`choice-btn ${f.gapType === g.value ? 'on' : ''}`} onClick={() => setF((x) => ({ ...x, gapType: g.value }))}>
                    {g.label}
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Due date" err={err('dueDate')}>
              <input type="date" value={f.dueDate} onChange={set('dueDate')} />
              {f.dueDate && f.dueDate < todayISO() && <small className="muted">Past date: the patient will start as overdue.</small>}
            </Field>
            <Field label={`Pending lab name${f.gapType === 'Pending Lab' ? '' : ' (optional)'}`} err={err('pendingLab')}>
              <input value={f.pendingLab} onChange={set('pendingLab')} placeholder="HbA1c, Lipid profile" />
            </Field>
            <Field label="Remarks" wide>
              <textarea rows={2} value={f.remarks} onChange={set('remarks')} placeholder="Prefers Hindi calls after 6 pm" />
            </Field>
          </div>
        </fieldset>

        <fieldset>
          <legend>Address</legend>
          <div className="form-grid">
            <Field label="City">
              <input value={f.city} onChange={set('city')} placeholder="Pune" />
            </Field>
            <Field label="Area">
              <input value={f.area} onChange={set('area')} placeholder="Baner" />
            </Field>
            <Field label="Pin code" err={err('pin')}>
              <input inputMode="numeric" maxLength={6} value={f.pin} onChange={set('pin')} placeholder="411045" />
            </Field>
          </div>
        </fieldset>

        <fieldset>
          <legend>Patient login (optional)</legend>
          <PatientLoginFields
            email={loginEmail}
            password={loginPassword}
            onEmail={setLoginEmail}
            onPassword={setLoginPassword}
            errors={{ email: errors.loginEmail, password: errors.loginPassword }}
          />
        </fieldset>

        <div className="form-actions">
          <Btn type="button" variant="ghost" onClick={() => { setF(EMPTY); setErrors({}); setLoginEmail(''); setLoginPassword(''); }}>
            Clear form
          </Btn>
          <Btn type="submit" variant="primary">
            Register patient
          </Btn>
        </div>
      </form>
    </div>
  );
}

function Field({ label, err, children, wide, group }) {
  const Tag = group ? 'div' : 'label';
  return (
    <Tag className={`field ${wide ? 'wide' : ''}`} role={group ? 'group' : undefined} aria-label={group ? label : undefined}>
      <span>{label}</span>
      {children}
      {err}
    </Tag>
  );
}
