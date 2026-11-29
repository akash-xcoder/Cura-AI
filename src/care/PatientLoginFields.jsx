import { useState } from 'react';
import { Eye, EyeOff, KeyRound } from 'lucide-react';

// Email + password for the patient's own sign-in. The patient logs in at /login with these and
// sees only their own dashboard. They can change the password later with "Forgot your password?".
export default function PatientLoginFields({ email, password, onEmail, onPassword, errors = {} }) {
  const [show, setShow] = useState(false);
  return (
    <div className="pl-fields">
      <label className="field">
        <span>Patient's email</span>
        <input type="email" inputMode="email" autoComplete="off" value={email} onChange={(e) => onEmail(e.target.value)} placeholder="patient@example.com" aria-invalid={errors.email ? true : undefined} />
        {errors.email && <small className="field-err">{errors.email}</small>}
      </label>
      <label className="field">
        <span>Password (at least 8 characters)</span>
        <div className="pl-pw">
          <input type={show ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={(e) => onPassword(e.target.value)} placeholder="Set a password for the patient" aria-invalid={errors.password ? true : undefined} />
          <button type="button" className="pl-eye" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'}>
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        {errors.password && <small className="field-err">{errors.password}</small>}
      </label>
      <p className="pl-note">
        <KeyRound size={14} /> Share these with the patient. They sign in at the Cura login page and can change the password with "Forgot your password?".
      </p>
    </div>
  );
}
