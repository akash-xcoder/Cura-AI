import { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Users, Stethoscope, HeartPulse } from 'lucide-react';
import { RiErrorWarningLine, RiMailSendLine } from '@remixicon/react';
import { useAuth } from './AuthProvider';
import './auth.css';

// Login and sign up, in the same layout and colours as the attendance app's auth pages
// (white page, ribbon background, centred card with a frosted footer strip), wired to Supabase Auth.

const ROLE_OPTIONS = [
  { id: 'care', label: 'Care team', icon: Users },
  { id: 'doctor', label: 'Doctor', icon: Stethoscope },
  { id: 'patient', label: 'Patient', icon: HeartPulse },
];

// Showcase accounts (example.com addresses, demo data only). The buttons fill the form; they don't sign in.
const DEMO_PASSWORD = 'CuraDemo@2026';
const DEMO_ACCOUNTS = [
  { label: 'Care team', who: 'Neha Kapoor', email: 'care.team@example.com', icon: Users },
  { label: 'Doctor', who: 'Dr. Priya Sharma', email: 'priya.sharma@example.com', icon: Stethoscope },
  { label: 'Patient', who: 'Ramesh Kumar', email: 'ramesh.kumar@example.com', icon: HeartPulse },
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

export function Logo({ size = 26 }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#675dff" />
      <path d="M7 17h5l2.5-6 4 11 2.5-5H25" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function AuthPage({ onHome }) {
  const { signIn, signUp, resetPassword, updatePassword, recovery } = useAuth();
  const [mode, setMode] = useState(recovery ? 'recover' : window.location.pathname === '/signup' ? 'signup' : 'login'); // login | signup | forgot | recover
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('care');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(null); // { title, body, back }

  const switchMode = (m) => {
    setMode(m);
    setError('');
    setNotice(null);
    setShowPw(false);
    // the address bar shows /login or /signup
    const path = m === 'signup' ? '/signup' : '/login';
    if (window.location.pathname !== path) window.history.replaceState(null, '', path);
  };

  const submit = async (ev) => {
    ev.preventDefault();
    setError('');
    // Read from the form: Chrome autofill fills the inputs without firing onChange
    const fd = new FormData(ev.currentTarget);
    const em = String(fd.get('email') ?? email).trim();
    const pw = String(fd.get('password') ?? password);
    const name = String(fd.get('name') ?? fullName).trim();

    if (mode === 'signup' && !name) return setError('Enter your full name.');
    if (mode !== 'recover' && !em) return setError(mode === 'forgot' ? 'Enter your email address.' : 'Enter your email and password.');
    if (mode !== 'recover' && !EMAIL_RE.test(em)) return setError('Enter a valid email address.');
    if (mode !== 'forgot' && !pw) return setError('Enter your password.');
    if ((mode === 'signup' || mode === 'recover') && pw.length < 6) return setError('Use at least 6 characters for your password.');

    setBusy(true);
    try {
      if (mode === 'login') {
        await signIn(em, pw);
      } else if (mode === 'signup') {
        const data = await signUp({ email: em, password: pw, fullName: name, role });
        // With email confirmation on, an existing address comes back as a user with no identities
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          setError('An account with this email already exists. Sign in instead.');
        } else if (!data.session) {
          setNotice({ title: 'Confirm your email', body: <>We sent a confirmation link to <strong>{em}</strong>. Open it to activate your account, then sign in.</>, back: 'Back to sign in' });
        }
      } else if (mode === 'forgot') {
        await resetPassword(em);
        setNotice({ title: 'Check your email', body: <>If an account exists for <strong>{em}</strong>, a password reset link is on its way.</>, back: 'Back to sign in' });
      } else if (mode === 'recover') {
        await updatePassword(pw);
      }
    } catch (err) {
      setError(friendly(err));
    } finally {
      setBusy(false);
    }
  };

  const footer =
    mode === 'login' ? (
      <>
        Don&rsquo;t have an account?{' '}
        <button type="button" className="auth-link" onClick={() => switchMode('signup')}>
          Sign up
        </button>
      </>
    ) : mode === 'signup' ? (
      <>
        Have an account?{' '}
        <button type="button" className="auth-link" onClick={() => switchMode('login')}>
          Sign in
        </button>
      </>
    ) : mode === 'forgot' ? (
      <>
        Remembered it?{' '}
        <button type="button" className="auth-link" onClick={() => switchMode('login')}>
          Back to sign in
        </button>
      </>
    ) : null;

  return (
    <div className="auth-page">
      <div className="auth-bg" aria-hidden="true" />

      <header className="auth-header">
        <div className="auth-header-inner">
          <a
            href="/"
            className="auth-brand"
            aria-label="Cura AI home"
            onClick={(e) => {
              e.preventDefault();
              if (onHome) onHome();
              else switchMode('login');
            }}
          >
            <Logo />
            Cura AI
          </a>
        </div>
      </header>

      <div className="auth-container">
        <main className="auth-card">
          <div className="auth-card-body">
            {notice ? (
              <div className="auth-notice">
                <div className="auth-notice-icon">
                  <RiMailSendLine size={22} />
                </div>
                <h1 className="auth-title" style={{ marginBottom: 8 }}>
                  {notice.title}
                </h1>
                <p className="auth-notice-text">{notice.body}</p>
                <button type="button" className="auth-secondary" onClick={() => switchMode('login')}>
                  {notice.back}
                </button>
              </div>
            ) : (
              <>
                {mode === 'forgot' && (
                  <button type="button" className="auth-link auth-back" onClick={() => switchMode('login')}>
                    <ArrowLeft size={15} /> Back to sign in
                  </button>
                )}
                <h1 className="auth-title">
                  {{ login: 'Sign in to your account', signup: 'Create your account', forgot: 'Reset your password', recover: 'Choose a new password' }[mode]}
                </h1>
                {mode === 'signup' && <p className="auth-subtitle">Follow up with every patient, from the care team desk to the doctor&rsquo;s calendar.</p>}
                {mode === 'forgot' && <p className="auth-subtitle">Enter your email and we&rsquo;ll send you a link to reset your password.</p>}

                <form onSubmit={submit} className="auth-form auth-stagger" noValidate key={mode}>
                  {mode === 'signup' && (
                    <div className="auth-field">
                      <div className="auth-label-row">
                        <label htmlFor="auth-name" className="auth-label">
                          Full name
                        </label>
                      </div>
                      <input id="auth-name" name="name" type="text" autoFocus autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="auth-input" placeholder="e.g. Priya Sharma" />
                    </div>
                  )}

                  {mode !== 'recover' && (
                    <div className="auth-field">
                      <div className="auth-label-row">
                        <label htmlFor="auth-email" className="auth-label">
                          Email
                        </label>
                      </div>
                      <input
                        id="auth-email"
                        name="email"
                        type="email"
                        autoFocus={mode !== 'signup'}
                        autoComplete="email"
                        inputMode="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="auth-input"
                        placeholder="you@example.com"
                      />
                    </div>
                  )}

                  {mode !== 'forgot' && (
                    <div className="auth-field">
                      <div className="auth-label-row">
                        <label htmlFor="auth-password" className="auth-label">
                          {mode === 'recover' ? 'New password' : 'Password'}
                        </label>
                        {mode === 'login' ? (
                          <button type="button" className="auth-link" onClick={() => switchMode('forgot')}>
                            Forgot your password?
                          </button>
                        ) : (
                          <span className="auth-label" style={{ fontWeight: 400, color: '#687385' }}>
                            6+ characters
                          </span>
                        )}
                      </div>
                      <div className="auth-pw">
                        <input
                          id="auth-password"
                          name="password"
                          type={showPw ? 'text' : 'password'}
                          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="auth-input"
                          placeholder={mode === 'login' ? 'Enter your password' : 'At least 6 characters'}
                          aria-invalid={error && !busy && password ? true : undefined}
                        />
                        <button type="button" className="auth-eye" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'Hide password' : 'Show password'} aria-pressed={showPw}>
                          {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
                        </button>
                      </div>
                    </div>
                  )}

                  {mode === 'signup' && (
                    <fieldset className="auth-roles">
                      <legend>I am a…</legend>
                      <div className="auth-role-grid">
                        {ROLE_OPTIONS.map((r) => (
                          <label key={r.id} className={`auth-role ${role === r.id ? 'on' : ''}`}>
                            <input type="radio" name="role" value={r.id} checked={role === r.id} onChange={() => setRole(r.id)} />
                            <r.icon size={16} />
                            {r.label}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  )}

                  {error ? (
                    <div className="auth-error" role="alert">
                      <RiErrorWarningLine size={18} style={{ flex: 'none', marginTop: 1 }} />
                      <span>{error}</span>
                    </div>
                  ) : null}

                  <button type="submit" className="auth-primary" disabled={busy}>
                    {busy ? <span className="auth-spinner" aria-hidden /> : null}
                    {busy
                      ? { login: 'Signing in…', signup: 'Creating account…', forgot: 'Sending link…', recover: 'Saving…' }[mode]
                      : { login: 'Sign in', signup: 'Create account', forgot: 'Send reset link', recover: 'Save new password' }[mode]}
                  </button>

                  {mode === 'signup' && (
                    <p className="auth-consent">
                      By creating an account you agree to the <a href="/terms">Terms of Use</a> and <a href="/privacy">Privacy Policy</a>.
                    </p>
                  )}

                  {mode === 'login' && (
                    <>
                      <div className="auth-divider">Or try a demo account</div>
                      <div className="auth-demo-grid">
                        {DEMO_ACCOUNTS.map((d) => (
                          <button
                            key={d.email}
                            type="button"
                            className="auth-secondary"
                            onClick={() => {
                              setEmail(d.email);
                              setPassword(DEMO_PASSWORD);
                              setError('');
                            }}
                          >
                            <span className="auth-demo-ico">
                              <d.icon size={17} />
                            </span>
                            {d.label}
                            <small>{d.who}</small>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </form>
              </>
            )}
          </div>
          {footer && !notice ? <div className="auth-card-footer">{footer}</div> : null}
        </main>

        <footer className="auth-footer">
          <span>&copy; Cura AI</span>
          <a href="/privacy">Privacy &amp; terms</a>
        </footer>
      </div>
    </div>
  );
}

// Full-page branded loader: the Cura mark with its heartbeat line drawing itself
export function AuthSpinner({ label = 'Loading…' }) {
  return (
    <div className="cura-loader" role="status" aria-live="polite">
      <div className="cura-loader-mark" aria-hidden="true">
        <span className="cura-loader-ring" />
        <span className="cura-loader-ring cura-loader-ring-2" />
        <svg viewBox="0 0 32 32" width="56" height="56">
          <rect width="32" height="32" rx="9" fill="#675dff" />
          <path className="cura-loader-beat" d="M7 17h5l2.5-6 4 11 2.5-5H25" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" pathLength="100" />
        </svg>
      </div>
      <b className="cura-loader-brand">Cura AI</b>
      <span className="cura-loader-label">{label}</span>
      <span className="cura-loader-bar" aria-hidden="true"><i /></span>
    </div>
  );
}
