import { useState } from 'react';
import { Btn } from '../components/ui';
import { useApp } from '../store/AppContext';
import PatientLoginFields, { LoginShareCard } from './PatientLoginFields';
import { EMAIL_RE } from '../lib/patientAccount';
import { allDoctors, doctorTitle, createDoctorLogin } from '../lib/doctors';

const EMPTY = { name: '', specialty: '', phone: '+91 ' };

// Care team adds a doctor: the doctor joins every doctor list (assign patients, filters, KPIs) and,
// with an email and password, gets their own sign-in to the doctor dashboard.
export default function AddDoctor() {
  const { state, dispatch, notify } = useApp();
  const [f, setF] = useState(EMPTY);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [shared, setShared] = useState(null); // { name, email, password, phone }
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const doctors = allDoctors(state);

  const validate = () => {
    const e = {};
    const name = doctorTitle(f.name);
    if (name.length < 6) e.name = "Enter the doctor's name";
    else if (doctors.some((d) => d.name.toLowerCase() === name.toLowerCase())) e.name = 'A doctor with this name already exists';
    if (!f.specialty.trim()) e.specialty = 'Enter the specialty';
    if (email.trim() || password) {
      if (!EMAIL_RE.test(email.trim())) e.email = "Enter the doctor's email";
      if (password.length < 8) e.password = 'At least 8 characters';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (busy || !validate()) return;
    const name = doctorTitle(f.name);
    const phone = f.phone.trim().length > 4 ? f.phone.trim() : '';
    const doctor = { name, specialty: f.specialty.trim(), phone, addedAt: new Date().toISOString() };
    const em = email.trim().toLowerCase();
    setBusy(true);
    try {
      // Create the login first, so a failed login (e.g. email already used) adds nothing half-done
      if (em) {
        const r = await createDoctorLogin(name, em, password);
        Object.assign(doctor, { email: em, userId: r.userId });
      }
      dispatch({ type: 'SET_SETTINGS', patch: { doctors: [...(state.settings.doctors || []), doctor] } });
      notify(`${name} added`);
      if (em) setShared({ name, email: em, password, phone });
      setF(EMPTY);
      setEmail('');
      setPassword('');
      setErrors({});
    } catch (err) {
      setErrors({ form: err.message });
    } finally {
      setBusy(false);
    }
  };

  const err = (k) => errors[k] && <small className="field-err">{errors[k]}</small>;
  const patientsOf = (n) => state.patients.filter((p) => p.doctor === n).length;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Add doctor</h1>
          <p className="muted">The doctor appears in every doctor list straight away. Add an email and password to give them their own sign-in.</p>
        </div>
      </header>

      {shared && (
        <div className="mb-4">
          <LoginShareCard {...shared} onDone={() => setShared(null)} />
        </div>
      )}

      <form className="card form" onSubmit={submit} noValidate>
        <fieldset>
          <legend>Doctor details</legend>
          <div className="form-grid">
            <label className="field">
              <span>Full name</span>
              <input value={f.name} onChange={set('name')} placeholder="Dr. Rahul Nair" />
              {err('name')}
            </label>
            <label className="field">
              <span>Specialty</span>
              <input value={f.specialty} onChange={set('specialty')} placeholder="General Physician" />
              {err('specialty')}
            </label>
            <label className="field">
              <span>Phone / WhatsApp (optional)</span>
              <input type="tel" value={f.phone} onChange={set('phone')} placeholder="+91 98765 43210" />
            </label>
          </div>
        </fieldset>

        <fieldset>
          <legend>Doctor login (optional)</legend>
          <PatientLoginFields who="doctor" email={email} password={password} onEmail={setEmail} onPassword={setPassword} errors={{ email: errors.email, password: errors.password }} />
        </fieldset>

        {errors.form && <div className="banner banner-red">The doctor wasn't added: {errors.form}</div>}

        <div className="form-actions">
          <Btn type="button" variant="ghost" onClick={() => { setF(EMPTY); setEmail(''); setPassword(''); setErrors({}); }}>
            Clear form
          </Btn>
          <Btn type="submit" variant="primary" disabled={busy}>
            {busy ? 'Adding…' : 'Add doctor'}
          </Btn>
        </div>
      </form>

      <section className="card form mt-6">
        <fieldset>
          <legend>Clinic doctors ({doctors.length})</legend>
          <ul className="divide-y">
            {doctors.map((d) => (
              <li key={d.name} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <b>{d.name}</b>
                  <div className="muted text-sm">
                    {d.specialty}
                    {d.email ? ` · ${d.email}` : ''}
                  </div>
                </div>
                <span className="muted text-sm">
                  {patientsOf(d.name)} patient{patientsOf(d.name) === 1 ? '' : 's'}
                </span>
              </li>
            ))}
          </ul>
        </fieldset>
      </section>
    </div>
  );
}
