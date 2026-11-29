import { useState } from 'react';
import { Eye, EyeOff, KeyRound, Wand2, Copy, Check, MessageCircle } from 'lucide-react';

// An easy password a patient can remember and type: "Cura" + 4 digits (8 characters)
export const easyPassword = () => `Cura${String(Math.floor(1000 + Math.random() * 9000))}`;

// Email + password for the patient's (or a doctor's) own sign-in.
export default function PatientLoginFields({ email, password, onEmail, onPassword, errors = {}, who = 'patient' }) {
  const [show, setShow] = useState(false);
  return (
    <div className="pl-fields">
      <label className="field">
        <span>{who === 'doctor' ? "Doctor's" : "Patient's"} email</span>
        <input type="email" inputMode="email" autoComplete="off" value={email} onChange={(e) => onEmail(e.target.value)} placeholder={`${who}@example.com`} aria-invalid={errors.email ? true : undefined} />
        {errors.email && <small className="field-err">{errors.email}</small>}
      </label>
      <div className="field">
        <span>Password (at least 8 characters)</span>
        <div className="pl-pw-row">
          <div className="pl-pw">
            <input type={show ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={(e) => onPassword(e.target.value)} placeholder="e.g. Cura4827" aria-label="Password" aria-invalid={errors.password ? true : undefined} />
            <button type="button" className="pl-eye" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <button
            type="button"
            className="pl-gen"
            onClick={() => {
              onPassword(easyPassword());
              setShow(true);
            }}
          >
            <Wand2 size={15} /> Make easy password
          </button>
        </div>
        {errors.password && <small className="field-err">{errors.password}</small>}
      </div>
      <p className="pl-note">
        <KeyRound size={14} /> Give these to the {who}. They sign in to Cura with this email and password.
      </p>
    </div>
  );
}

// Shown right after a login is created: the details to hand over, with Copy and WhatsApp
export function LoginShareCard({ name, email, password, phone, onDone }) {
  const [copied, setCopied] = useState(false);
  const site = `${window.location.origin}/login`;
  const message = `Hi ${name}, your Cura login:\nWebsite: ${site}\nEmail: ${email}\nPassword: ${password}`;
  const digits = String(phone || '').replace(/\D/g, '');
  const waTo = digits.length === 10 ? `91${digits}` : digits;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the details are on screen to copy by hand */
    }
  };
  return (
    <div className="pl-share" role="status">
      <b className="pl-share-title">
        <Check size={16} /> Login created for {name}
      </b>
      <dl className="pl-share-list">
        <div><dt>Website</dt><dd>{site}</dd></div>
        <div><dt>Email</dt><dd>{email}</dd></div>
        <div><dt>Password</dt><dd className="pl-share-pw">{password}</dd></div>
      </dl>
      <p className="pl-share-note">This password won't be shown again, so share it now.</p>
      <div className="pl-share-actions">
        <button type="button" className="pl-share-btn" onClick={copy}>
          {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Copied' : 'Copy'}
        </button>
        {waTo.length >= 10 && (
          <a className="pl-share-btn wa" href={`https://wa.me/${waTo}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={15} /> Send on WhatsApp
          </a>
        )}
        {onDone && (
          <button type="button" className="pl-share-btn primary" onClick={onDone}>
            Done
          </button>
        )}
      </div>
    </div>
  );
}
