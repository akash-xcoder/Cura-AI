import { useState } from 'react';
import { Eye, EyeOff, Users, Stethoscope, HeartPulse, Loader2, MailCheck, ArrowLeft, Mail, Lock, User, PhoneCall, MessageCircle, AlertTriangle, Pill, Bot, Quote } from 'lucide-react';
import * as Input from '@/components/align/input';
import * as Label from '@/components/align/label';
import * as Button from '@/components/align/button';
import * as LinkButton from '@/components/align/link-button';
import * as SegmentedControl from '@/components/align/segmented-control';
import { useAuth } from './AuthProvider';
import './auth.css';

const ROLE_OPTIONS = [
  { id: 'care', label: 'Care team', icon: Users },
  { id: 'doctor', label: 'Doctor', icon: Stethoscope },
  { id: 'patient', label: 'Patient', icon: HeartPulse },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Supabase messages are mostly clear already; soften the few that are not
function friendly(err) {
  const msg = err?.message || 'Something went wrong. Please try again.';
  if (/email not confirmed/i.test(msg)) return 'Please confirm your email first. Check your inbox for the link.';
  if (/rate limit|too many/i.test(msg)) return 'Too many attempts. Please wait a minute and try again.';
  if (/failed to fetch|network/i.test(msg)) return 'Could not reach the server. Check your connection and try again.';
  return msg;
}

export function Logo({ size = 36 }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="var(--brand)" />
      <path d="M7 17h5l2.5-6 4 11 2.5-5H25" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function AuthPage() {
  const { signIn, signUp, resetPassword, updatePassword, recovery } = useAuth();
  const [mode, setMode] = useState(recovery ? 'recover' : window.location.pathname === '/signup' ? 'signup' : 'login'); // login | signup | forgot | recover
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('care');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fieldErr, setFieldErr] = useState({});
  const [notice, setNotice] = useState(null); // { title, body }

  const switchMode = (m) => {
    setMode(m);
    // the address bar shows /login or /signup
    const path = m === 'signup' ? '/signup' : '/login';
    if (window.location.pathname !== path) window.history.replaceState(null, '', path);
    setError('');
    setFieldErr({});
    setNotice(null);
    setShowPw(false);
  };

  const validate = () => {
    const e = {};
    if (mode === 'signup' && !fullName.trim()) e.fullName = 'Enter your full name';
    if (mode !== 'recover') {
      if (!email.trim()) e.email = 'Enter your email';
      else if (!EMAIL_RE.test(email.trim())) e.email = 'Enter a valid email address';
    }
    if (mode !== 'forgot') {
      if (!password) e.password = 'Enter your password';
      else if ((mode === 'signup' || mode === 'recover') && password.length < 6) e.password = 'Use at least 6 characters';
    }
    setFieldErr(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    setError('');
    setNotice(null);
    if (!validate()) return;
    setBusy(true);
    try {
      if (mode === 'login') {
        await signIn(email, password);
      } else if (mode === 'signup') {
        const data = await signUp({ email, password, fullName, role });
        // With email confirmation on, an existing address comes back as a user with no identities
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          setError('An account with this email already exists. Sign in instead.');
        } else if (!data.session) {
          setNotice({ title: 'Check your inbox', body: `We sent a confirmation link to ${email.trim()}. Confirm your email, then log in.` });
          setPassword('');
          setMode('login');
        }
      } else if (mode === 'forgot') {
        await resetPassword(email);
        setNotice({ title: 'Reset link sent', body: `If an account exists for ${email.trim()}, a password reset link is on its way.` });
      } else if (mode === 'recover') {
        await updatePassword(password);
      }
    } catch (err) {
      setError(friendly(err));
    } finally {
      setBusy(false);
    }
  };

  const titles = {
    login: ['Welcome Back!', 'Sign in to your Cura AI workspace and pick up where your care team left off.'],
    signup: ['Create your account', 'Set up Cura AI in under a minute and start following up with every patient.'],
    forgot: ['Reset your password', 'Enter your email and we will send you a reset link.'],
    recover: ['Choose a new password', 'Pick a new password for your account.'],
  };
  const submitLabel = { login: 'Sign In', signup: 'Create account', forgot: 'Send reset link', recover: 'Save new password' }[mode];

  return (
    <div className="auth">
      <div className="auth-shell">
        <section className="auth-form-side">
          <header className="auth-brand">
            <Logo size={34} />
            <strong>Cura AI</strong>
          </header>

          <div className="auth-card">
            {mode === 'forgot' && (
              <LinkButton.Root type="button" variant="gray" size="medium" className="auth-back" onClick={() => switchMode('login')}>
                <LinkButton.Icon as={ArrowLeft} /> Back to sign in
              </LinkButton.Root>
            )}

            <h1>{titles[mode][0]}</h1>
            <p className="auth-sub">{titles[mode][1]}</p>

            {notice && (
              <div className="auth-notice" role="status">
                <MailCheck size={20} />
                <div>
                  <b>{notice.title}</b>
                  <span>{notice.body}</span>
                </div>
              </div>
            )}

            <form onSubmit={submit} noValidate className="auth-form">
              {mode === 'signup' && (
                <Field label="Full name" error={fieldErr.fullName} id="auth-name">
                  <Input.Root hasError={!!fieldErr.fullName}>
                    <Input.Wrapper>
                      <Input.Icon as={User} />
                      <Input.Input id="auth-name" type="text" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Enter your full name" />
                    </Input.Wrapper>
                  </Input.Root>
                </Field>
              )}
              {mode !== 'recover' && (
                <Field label="Email" error={fieldErr.email} id="auth-email">
                  <Input.Root hasError={!!fieldErr.email}>
                    <Input.Wrapper>
                      <Input.Icon as={Mail} />
                      <Input.Input id="auth-email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Enter your email" />
                    </Input.Wrapper>
                  </Input.Root>
                </Field>
              )}
              {mode !== 'forgot' && (
                <Field
                  label={mode === 'recover' ? 'New password' : 'Password'}
                  error={fieldErr.password}
                  id="auth-password"
                  hint={(mode === 'signup' || mode === 'recover') && !fieldErr.password ? 'At least 6 characters' : null}
                  below={
                    mode === 'login' && (
                      <LinkButton.Root type="button" variant="primary" size="small" onClick={() => switchMode('forgot')}>
                        Forgot Password?
                      </LinkButton.Root>
                    )
                  }
                >
                  <Input.Root hasError={!!fieldErr.password}>
                    <Input.Wrapper>
                      <Input.Icon as={Lock} />
                      <Input.Input
                        id="auth-password"
                        type={showPw ? 'text' : 'password'}
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={mode === 'login' ? 'Enter your password' : 'Create a password'}
                      />
                      <button type="button" className="auth-eye" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'Hide password' : 'Show password'} aria-pressed={showPw}>
                        {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </Input.Wrapper>
                  </Input.Root>
                </Field>
              )}

              {mode === 'signup' && (
                <div className="auth-field">
                  <Label.Root>I am a…</Label.Root>
                  <SegmentedControl.Root value={role} onValueChange={setRole}>
                    <SegmentedControl.List>
                      {ROLE_OPTIONS.map((r) => (
                        <SegmentedControl.Trigger key={r.id} value={r.id}>
                          <r.icon size={15} /> {r.label}
                        </SegmentedControl.Trigger>
                      ))}
                    </SegmentedControl.List>
                  </SegmentedControl.Root>
                </div>
              )}

              {error && (
                <p className="auth-error" role="alert">
                  {error}
                </p>
              )}

              <Button.Root type="submit" variant="primary" mode="filled" size="medium" className="auth-submit" disabled={busy} aria-busy={busy}>
                {busy && <Button.Icon as={Loader2} className="auth-spin" />}
                {busy ? 'Please wait…' : submitLabel}
              </Button.Root>
            </form>

            {mode === 'login' && (
              <p className="auth-switch">
                Don&rsquo;t have an Account?{' '}
                <LinkButton.Root type="button" variant="primary" size="medium" onClick={() => switchMode('signup')}>
                  Sign Up
                </LinkButton.Root>
              </p>
            )}
            {mode === 'signup' && (
              <p className="auth-switch">
                Already have an Account?{' '}
                <LinkButton.Root type="button" variant="primary" size="medium" onClick={() => switchMode('login')}>
                  Sign In
                </LinkButton.Root>
              </p>
            )}
          </div>
        </section>

        <aside className="auth-panel" aria-hidden="true">
          <div className="auth-panel-copy">
            <h2>Bring every patient back for care</h2>
            <figure className="auth-quote">
              <Quote size={26} className="auth-quote-mark" />
              <blockquote>“Namaste, this is the Cura care assistant calling for your doctor. Your follow-up is due this week. Shall I book a time that suits you?”</blockquote>
              <figcaption>
                <span className="auth-quote-ava">
                  <Bot size={20} />
                </span>
                <span>
                  <b>Cura AI voice agent</b>
                  <small>Sample follow-up call</small>
                </span>
              </figcaption>
            </figure>
          </div>
          <div className="auth-panel-foot">
            <div className="auth-panel-label">
              <span>Built for clinic teams</span>
            </div>
            <ul className="auth-chips">
              <li><PhoneCall size={16} /> AI voice check-ins</li>
              <li><MessageCircle size={16} /> WhatsApp reminders</li>
              <li><AlertTriangle size={16} /> Red-flag alerts</li>
              <li><Pill size={16} /> Doctor prescriptions</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Field({ label, id, error, hint, below, children }) {
  return (
    <div className={`auth-field ${error ? 'has-error' : ''}`}>
      <Label.Root htmlFor={id}>{label}</Label.Root>
      {children}
      {(error || hint || below) && (
        <div className="auth-field-foot">
          {error ? <small className="auth-field-error">{error}</small> : hint ? <small className="auth-hint">{hint}</small> : <span />}
          {below}
        </div>
      )}
    </div>
  );
}

export function AuthSpinner() {
  return (
    <div className="auth-loading" role="status" aria-label="Loading">
      <Loader2 size={28} className="auth-spin" />
    </div>
  );
}
