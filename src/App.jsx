import { useCallback, useEffect, useRef, useState } from 'react';
import { Users, Stethoscope, Smartphone, RotateCcw, Search, ChevronRight, LogOut } from 'lucide-react';
import CareTeam, { CARE_TABS } from './care/CareTeam';
import DoctorDashboard from './doctor/DoctorDashboard';
import PatientView from './patient/PatientView';
import { Toasts } from './components/ui';
import { CommandPalette, NotificationBell, ShortcutsHelp } from './components/shell';
import { AppProvider, useApp } from './store/AppContext';
import { useAuth, displayNameOf } from './auth/AuthProvider';
import AuthPage, { AuthSpinner } from './auth/AuthPage';

const ROLES = [
  { id: 'care', label: 'Care Team', icon: Users },
  { id: 'doctor', label: 'Doctor', icon: Stethoscope },
  { id: 'patient', label: 'Patient', icon: Smartphone },
];

const initialsOf = (name) =>
  (name || '?')
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

// The address bar carries the current page (#/reception, #/doctor) so a page can be bookmarked or shared
function readHash() {
  const key = window.location.hash.replace(/^#\/?/, '');
  if (key === 'doctor' || key === 'patient') return { role: key };
  if (CARE_TABS.some((t) => t.id === key)) return { role: 'care', tab: key };
  return null;
}

const ROLE_HASH = { care: null, doctor: '#/doctor', patient: '#/patient' };
const NEXT_KEY = 'cura.next'; // page a signed-out visitor asked for, restored after login

// Auth gate. Nothing below it (clinic data, dashboards) mounts until a session exists:
// spinner until getSession resolves, the login page for every URL while signed out.
// The hash is left untouched while signed out, so after login the user lands on the page they
// asked for. With no page in the URL, the role picked at sign up decides the first dashboard;
// that role is only a landing preference, never an access check.
export default function App() {
  const { loading, signedIn, recovery, user } = useAuth();
  const userId = user?.id;

  if (loading) return <AuthSpinner />;
  if (!signedIn || recovery) {
    // Signed out: the address bar shows /login (or /signup); remember the page they asked for
    const path = window.location.pathname;
    if (path !== '/login' && path !== '/signup') {
      if (window.location.hash) {
        try {
          sessionStorage.setItem(NEXT_KEY, window.location.hash);
        } catch (e) {
          /* storage blocked: they land on their role's dashboard instead */
        }
      }
      window.history.replaceState(null, '', '/login');
    }
    return <AuthPage key={recovery ? 'recover' : 'auth'} />;
  }

  // Signed in: leave /login for the app, back on the page they asked for (if any)
  if (window.location.pathname === '/login' || window.location.pathname === '/signup') {
    let next = '';
    try {
      next = sessionStorage.getItem(NEXT_KEY) || '';
      sessionStorage.removeItem(NEXT_KEY);
    } catch (e) {
      /* ignore */
    }
    window.history.replaceState(null, '', `/${next}`);
  }

  // Runs before the dashboards mount so their hash routing picks it up; idempotent across renders
  const role = user?.user_metadata?.role;
  if (!readHash() && role in ROLE_HASH) {
    const target = ROLE_HASH[role] || '#/overview';
    window.history.replaceState(null, '', target);
  }
  return (
    <AppProvider key={userId || 'local'}>
      <Dashboards />
    </AppProvider>
  );
}

function Dashboards() {
  const [role, setRole] = useState(() => readHash()?.role || 'care');
  const [careTab, setCareTab] = useState(() => readHash()?.tab || 'overview');
  const [openPatient, setOpenPatient] = useState(null); // patient the care team view should open next
  const [palette, setPalette] = useState(false);
  const [help, setHelp] = useState(false);
  const { state, dispatch, notify, sync } = useApp();
  const { user, enabled: authEnabled, signOut } = useAuth();
  const userName = user ? displayNameOf(user) : state.settings.coordinator;
  const handleSignOut = useCallback(async () => {
    try {
      await signOut();
    } catch {
      notify('Could not sign out. Please try again.', 'red');
    }
  }, [signOut, notify]);
  const redFlags = state.patients.filter((p) => p.call?.redFlag && !p.reviewed).length;

  // Single way to move around the app: search, notifications and shortcuts all use it
  const go = useCallback((dest) => {
    if (dest.help) {
      setHelp(true);
      return;
    }
    setRole(dest.role || 'care');
    if (dest.tab) setCareTab(dest.tab);
    if (dest.patientId) setOpenPatient(dest.patientId);
  }, []);
  const clearOpenPatient = useCallback(() => setOpenPatient(null), []);

  // Keep the address bar and the current page in step, both ways
  useEffect(() => {
    const next = `#/${role === 'care' ? careTab : role}`;
    if (window.location.hash !== next) window.history.replaceState(null, '', next);
  }, [role, careTab]);
  useEffect(() => {
    const onHash = () => {
      const dest = readHash();
      if (!dest) return;
      setRole(dest.role);
      if (dest.tab) setCareTab(dest.tab);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette((o) => !o);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      // Single-key shortcuts stay out of the way while typing or while a dialog is open
      if (e.target.closest?.('input, textarea, select, [contenteditable="true"]') || document.querySelector('[role="dialog"]')) return;
      const key = e.key.toLowerCase();
      if (e.key === '/') {
        e.preventDefault();
        setPalette(true);
      } else if (e.key === '?') setHelp(true);
      else if (key === '1') setRole('care');
      else if (key === '2') setRole('doctor');
      else if (key === '3') setRole('patient');
      else if (key === 'n') go({ tab: 'register' });
      else if (key === 't') go({ tab: 'tasks' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  const here =
    role === 'care'
      ? ['Care team', CARE_TABS.find((t) => t.id === careTab)?.label]
      : role === 'doctor'
        ? ['Doctor', 'Dashboard']
        : ['Patient', 'Dashboard'];

  return (
    <div className={`app ${role === 'patient' ? 'app-patient' : ''}`}>
      {role !== 'patient' && (
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" width="28" height="28">
              <rect width="32" height="32" rx="9" fill="var(--brand)" />
              <path d="M7 17h5l2.5-6 4 11 2.5-5H25" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <strong>Cura AI</strong>
          <nav className="crumbs" aria-label="You are here">
            <ChevronRight size={14} />
            <span>{here[0]}</span>
            <ChevronRight size={14} />
            <b>{here[1]}</b>
          </nav>
        </div>

        <nav className="role-switch" aria-label="Switch role">
          {ROLES.map((r) => (
            <button key={r.id} className={role === r.id ? 'active' : ''} onClick={() => setRole(r.id)} aria-pressed={role === r.id}>
              <r.icon size={15} />
              <span>{r.label}</span>
              {r.id === 'doctor' && redFlags > 0 && <b className="dot-count">{redFlags}</b>}
            </button>
          ))}
        </nav>

        <div className="top-tools">
          <button className="top-search" onClick={() => setPalette(true)} aria-label="Search patients and pages">
            <Search size={15} />
            <span>Search patients and pages</span>
            <kbd>Ctrl K</kbd>
          </button>
          <SyncBadge sync={sync} />
          <NotificationBell onGo={go} />
          <button
            className="top-icon"
            aria-label="Reset demo data"
            title="Reset demo data"
            onClick={() => {
              const shared = sync !== 'local';
              if (window.confirm(shared ? 'Reset the clinic data to the demo starting point? This replaces the data in the shared database for everyone.' : 'Reset the demo to its starting data?')) {
                dispatch({ type: 'RESET' });
                notify('Demo data reset', 'blue');
              }
            }}
          >
            <RotateCcw size={16} />
          </button>
          <span className="top-divider" aria-hidden="true" />
          <button className="top-user" onClick={() => go({ tab: 'settings' })} title="Clinic settings" aria-label={`${userName}, open clinic settings`}>
            <span className="foot-avatar">{initialsOf(userName)}</span>
            <span className="top-user-text">
              <b>{userName}</b>
              <small>{state.settings.clinicName}</small>
            </span>
          </button>
          {authEnabled && (
            <button className="top-icon" onClick={handleSignOut} aria-label="Sign out" title="Sign out">
              <LogOut size={16} />
            </button>
          )}
        </div>
      </header>
      )}

      <main className="main">
        {role === 'care' && <CareTeam tab={careTab} setTab={setCareTab} openPatient={openPatient} onPatientOpened={clearOpenPatient} />}
        {role === 'doctor' && <DoctorDashboard />}
        {role === 'patient' && <PatientView userMenu={<UserDock name={userName} clinic={state.settings.clinicName} role={role} setRole={setRole} onSignOut={authEnabled ? handleSignOut : null} sync={sync} />} />}
      </main>

      <CommandPalette open={palette} onClose={() => setPalette(false)} onGo={go} />
      <ShortcutsHelp open={help} onClose={() => setHelp(false)} />
      <Toasts />
    </div>
  );
}

// Patient view hides the top bar; this chip in its header keeps a way back to the other roles
function UserDock({ name, clinic, role, setRole, onSignOut, sync }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  return (
    <div className="user-dock" ref={ref}>
      {open && (
        <div className="user-dock-menu" role="menu">
          {sync && <SyncBadge sync={sync} inline />}
          <small>Switch view</small>
          {ROLES.map((r) => (
            <button key={r.id} role="menuitemradio" aria-checked={role === r.id} className={role === r.id ? 'on' : ''} onClick={() => { setRole(r.id); setOpen(false); }}>
              <r.icon size={15} /> {r.label}
            </button>
          ))}
          {onSignOut && (
            <>
              <span className="user-dock-sep" aria-hidden="true" />
              <button role="menuitem" className="user-dock-signout" onClick={() => { setOpen(false); onSignOut(); }}>
                <LogOut size={15} /> Sign out
              </button>
            </>
          )}
        </div>
      )}
      <button className="top-user user-dock-chip" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" aria-label={`${name}, switch view`}>
        <span className="foot-avatar">{initialsOf(name)}</span>
        <span className="top-user-text">
          <b>{name}</b>
          <small>{clinic}</small>
        </span>
      </button>
    </div>
  );
}

// Shows whether clinic data is live in Supabase, saving, or only in this browser
const SYNC_LABEL = { live: 'Live', saving: 'Saving…', connecting: 'Connecting…', offline: 'Offline', local: 'This browser only' };
const SYNC_TITLE = {
  live: 'Connected to the clinic database. Changes are shared instantly.',
  saving: 'Saving your latest change to the clinic database.',
  connecting: 'Loading clinic data from the database.',
  offline: 'Cannot reach the clinic database. Changes are kept in this browser for now.',
  local: 'No database configured. Data is kept in this browser only.',
};
function SyncBadge({ sync, inline }) {
  if (!sync) return null;
  return (
    <span className={`sync-badge sync-${sync} ${inline ? 'sync-inline' : ''}`} title={SYNC_TITLE[sync]} role="status" aria-live="polite">
      <i aria-hidden="true" />
      {SYNC_LABEL[sync]}
    </span>
  );
}
