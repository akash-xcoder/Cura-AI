import { useCallback, useEffect, useRef, useState } from 'react';
import { Users, Stethoscope, Smartphone, Search, ChevronRight, LogOut } from 'lucide-react';
import CareTeam, { CARE_TABS } from './care/CareTeam';
import DoctorDashboard from './doctor/DoctorDashboard';
import PatientView from './patient/PatientView';
import { Toasts } from './components/ui';
import { CommandPalette, NotificationBell, ShortcutsHelp } from './components/shell';
import { AppProvider, useApp } from './store/AppContext';
import { DOCTORS } from './data/seed';
import { todayISO, addDays } from './lib/utils';
import { useAuth, displayNameOf } from './auth/AuthProvider';
import AuthPage, { AuthSpinner } from './auth/AuthPage';
import HomePage from './home/HomePage';
import LegalPage from './legal/LegalPage';
import { StaffEmergencyBanner } from './components/UrgentCall';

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

// The address bar carries the current page as a plain path (/reception, /doctor, /patient) so a page
// can be bookmarked or shared. Old links in the #/page form still work and are converted.
function pageKey() {
  const legacy = window.location.hash.replace(/^#\/?/, '');
  if (legacy) return legacy;
  return window.location.pathname.replace(/^\/+|\/+$/g, '');
}
function readRoute() {
  const key = pageKey();
  if (key === 'doctor' || key === 'patient') return { role: key };
  if (CARE_TABS.some((t) => t.id === key)) return { role: 'care', tab: key };
  return null;
}
const pathFor = (role, careTab) => `/${role === 'care' ? careTab : role}`;

const ROLE_PATH = { care: null, doctor: '/doctor', patient: '/patient' };

// Which dashboard a signed-in user may use. The role comes from app_metadata (set by the database at
// sign up, not editable by the user); the database's row-level security enforces the same rule.
// Without Supabase (local demo mode) every dashboard is open.
function roleOf(user) {
  const r = user?.app_metadata?.role || user?.user_metadata?.role;
  return r === 'care' || r === 'doctor' || r === 'patient' ? r : null;
}
const homeFor = (r) => ROLE_PATH[r] || '/overview';
const NEXT_KEY = 'cura.next'; // page a signed-out visitor asked for, restored after login

// Auth gate. Nothing below it (clinic data, dashboards) mounts until a session exists:
// spinner until getSession resolves, the login page for every URL while signed out.
// The page they asked for is remembered while signed out, so after login they land on it. With no page in the URL, the role picked at sign up decides the first dashboard;
// that role is only a landing preference, never an access check.
export default function App() {
  const { loading, signedIn, recovery, user } = useAuth();
  const userId = user?.id;

  // Privacy & Terms are public: shown whether or not someone is signed in
  const legalPath = window.location.pathname.replace(/\/+$/, '');
  if (legalPath === '/privacy' || legalPath === '/terms') return <LegalPage />;

  if (loading) return <AuthSpinner />;
  if (!signedIn || recovery) return <SignedOut recovery={recovery} />;

  // Signed in: leave /login for the app, back on the page they asked for (if any)
  if (window.location.pathname === '/login' || window.location.pathname === '/signup') {
    let next = '';
    try {
      next = sessionStorage.getItem(NEXT_KEY) || '';
      sessionStorage.removeItem(NEXT_KEY);
    } catch (e) {
      /* ignore */
    }
    window.history.replaceState(null, '', next.startsWith('/') ? next : '/');
  }
  // Old #/page links become plain paths
  if (window.location.hash.startsWith('#/')) window.history.replaceState(null, '', `/${pageKey()}`);

  // Runs before the dashboards mount so their routing picks it up; idempotent across renders
  const role = roleOf(user);
  const asked = readRoute();
  if (role && (!asked || asked.role !== role)) {
    window.history.replaceState(null, '', homeFor(role));
  }
  return (
    <AppProvider key={userId || 'local'}>
      <DataGate>
        <Dashboards />
      </DataGate>
    </AppProvider>
  );
}

// Where a signed-out visitor is: the homepage at "/", the auth screens at /login and /signup.
// Any other address (a dashboard link) is remembered for after login and shows the login screen.
function signedOutPath(recovery) {
  const p = window.location.pathname.replace(/\/+$/, '') || '/';
  if (recovery) return '/login';
  if (p === '/' || p === '/login' || p === '/signup') return p;
  if (readRoute()) {
    try {
      sessionStorage.setItem(NEXT_KEY, `/${pageKey()}`);
    } catch (e) {
      /* storage blocked: they land on their role's dashboard instead */
    }
  }
  return '/login';
}

function SignedOut({ recovery }) {
  const [path, setPath] = useState(() => signedOutPath(recovery));
  useEffect(() => {
    if (window.location.pathname !== path) window.history.replaceState(null, '', path);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onPop = () => setPath(signedOutPath(recovery));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [recovery]);
  const navigate = useCallback((to) => {
    if (window.location.pathname !== to) window.history.pushState(null, '', to);
    setPath(to);
    window.scrollTo(0, 0);
  }, []);

  if (path === '/' && !recovery) return <HomePage onLogin={() => navigate('/login')} onSignup={() => navigate('/signup')} />;
  return <AuthPage key={recovery ? 'recover' : path} onHome={() => navigate('/')} />;
}

function Dashboards() {
  const { user: authUser, enabled: authOn } = useAuth();
  const lockedRole = authOn ? roleOf(authUser) : null; // null = all dashboards (local demo mode)
  const allowedRoles = lockedRole ? ROLES.filter((r) => r.id === lockedRole) : ROLES;
  const [role, setRoleRaw] = useState(() => lockedRole || readRoute()?.role || 'care');
  // Switching to a dashboard the user may not use is ignored
  const setRole = useCallback((r) => {
    if (!lockedRole || r === lockedRole) setRoleRaw(r);
  }, [lockedRole]);
  const [careTab, setCareTab] = useState(() => readRoute()?.tab || 'overview');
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
    const target = dest.role || 'care';
    if (lockedRole && target !== lockedRole) return; // search results etc. can't open another role's pages
    setRole(target);
    if (dest.tab) setCareTab(dest.tab);
    if (dest.patientId) setOpenPatient(dest.patientId);
  }, [lockedRole, setRole]);
  const clearOpenPatient = useCallback(() => setOpenPatient(null), []);
  const careTabRef = useRef(careTab);
  careTabRef.current = careTab;
  const roleRef = useRef(role);
  roleRef.current = role;

  // Keep the address bar and the current page in step, both ways. Moving to a new page adds a
  // history entry, so the browser's Back and Forward buttons move between pages.
  useEffect(() => {
    const next = pathFor(role, careTab);
    if (window.location.hash) window.history.replaceState(null, '', next); // old #/page link: convert in place
    else if (window.location.pathname !== next) window.history.pushState(null, '', next);
  }, [role, careTab]);
  useEffect(() => {
    const onPop = () => {
      const dest = readRoute();
      if (!dest) {
        // Back onto /, /login or /signup while signed in: stay on the current page and fix the address bar
        window.history.replaceState(null, '', pathFor(roleRef.current, careTabRef.current));
        return;
      }
      if (lockedRole && dest.role !== lockedRole) {
        window.history.replaceState(null, '', pathFor(lockedRole, careTabRef.current));
        return;
      }
      setRole(dest.role);
      if (dest.tab) setCareTab(dest.tab);
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onPop); // old #/page links typed into the address bar
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onPop);
    };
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

        {allowedRoles.length > 1 && (
        <nav className="role-switch" aria-label="Switch role">
          {allowedRoles.map((r) => (
            <button key={r.id} className={role === r.id ? 'active' : ''} onClick={() => setRole(r.id)} aria-pressed={role === r.id}>
              <r.icon size={15} />
              <span>{r.label}</span>
              {r.id === 'doctor' && redFlags > 0 && <b className="dot-count">{redFlags}</b>}
            </button>
          ))}
        </nav>
        )}

        <div className="top-tools">
          <button className="top-search" onClick={() => setPalette(true)} aria-label="Search patients and pages">
            <Search size={15} />
            <span>Search patients and pages</span>
            <kbd>Ctrl K</kbd>
          </button>
          <SyncBadge sync={sync} />
          <NotificationBell onGo={go} />
          <span className="top-divider" aria-hidden="true" />
          {!lockedRole || lockedRole === 'care' ? (
            <button className="top-user" onClick={() => go({ tab: 'settings' })} title="Clinic settings" aria-label={`${userName}, open clinic settings`}>
              <span className="foot-avatar">{initialsOf(userName)}</span>
              <span className="top-user-text">
                <b>{userName}</b>
                <small>{state.settings.clinicName}</small>
              </span>
            </button>
          ) : (
            // Clinic settings live in the care team dashboard, which this account can't open
            <div className="top-user top-user-static">
              <span className="foot-avatar">{initialsOf(userName)}</span>
              <span className="top-user-text">
                <b>{userName}</b>
                <small>{state.settings.clinicName}</small>
              </span>
            </div>
          )}
          {authEnabled && (
            <button className="top-icon" onClick={handleSignOut} aria-label="Sign out" title="Sign out">
              <LogOut size={16} />
            </button>
          )}
        </div>
      </header>
      )}

      <main className="main">
        {role !== 'patient' && <StaffEmergencyBanner byName={userName} onOpenPatient={(patientId) => go({ role, patientId })} />}
        {role === 'care' && <CareTeam tab={careTab} setTab={setCareTab} openPatient={openPatient} onPatientOpened={clearOpenPatient} />}
        {role === 'doctor' && <DoctorDashboard openPatient={openPatient} onPatientOpened={clearOpenPatient} />}
        {role === 'patient' && <PatientView userMenu={<UserDock name={userName} clinic={state.settings.clinicName} role={role} setRole={setRole} roles={allowedRoles} onSignOut={authEnabled ? handleSignOut : null} sync={sync} />} />}
      </main>

      <CommandPalette open={palette} onClose={() => setPalette(false)} onGo={go} role={role} locked={!!lockedRole} />
      <ShortcutsHelp open={help} onClose={() => setHelp(false)} />
      <Toasts />
    </div>
  );
}

// Patient view hides the top bar; this chip in its header keeps a way back to the other roles
function UserDock({ name, clinic, role, setRole, onSignOut, sync, roles = ROLES }) {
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
          {roles.length > 1 && <small>Switch view</small>}
          {roles.length > 1 && roles.map((r) => (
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

// Shows whether clinic data is live in Supabase, saving, or not being saved (nothing is stored in the browser)
const SYNC_LABEL = { live: 'Live', saving: 'Saving…', connecting: 'Connecting…', offline: 'Offline', local: 'Demo data' };
const SYNC_TITLE = {
  live: 'Connected to the clinic database. Changes are shared instantly.',
  saving: 'Saving your latest change to the clinic database.',
  connecting: 'Loading clinic data from the database.',
  offline: 'Cannot reach the clinic database. Changes made now are not saved and will be lost on reload.',
  local: 'No database configured. Showing in-memory demo data; nothing is saved.',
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

// Clinic data comes only from Supabase: wait for it, and offer a retry if it can't be reached
function DataGate({ children }) {
  const { ready, sync, retry } = useApp();
  useOwnPatientRecord(ready);
  if (ready) return children;
  if (sync === 'offline') {
    return (
      <div className="data-gate" role="alert">
        <div className="data-gate-card">
          <b>Can't reach the clinic database</b>
          <p>Check your internet connection and try again. Nothing is stored on this device.</p>
          <button type="button" className="data-gate-btn" onClick={retry}>
            Try again
          </button>
        </div>
      </div>
    );
  }
  return (
    <AuthSpinner label="Loading clinic data…" />
  );
}

// Someone who signed up as a Patient gets a patient record linked to their login (once), so they appear
// in the care team's patient list and their own dashboard shows them. The care team fills in the
// clinical details (doctor, condition, care gap) from the patient drawer afterwards.
function useOwnPatientRecord(ready) {
  const { state, dispatch } = useApp();
  const { user } = useAuth();
  const meta = user?.user_metadata || {};
  const isPatient = roleOf(user) === 'patient' && !meta.demo;
  const id = user ? `pu_${user.id}` : null;
  const exists = !!id && state.patients.some((p) => p.id === id || p.userId === user.id);
  useEffect(() => {
    if (!ready || !isPatient || exists) return;
    const full = String(meta.full_name || user.email.split('@')[0]).trim();
    const [firstName, ...rest] = full.split(/\s+/);
    const today = todayISO();
    const due = addDays(today, 7);
    dispatch({
      type: 'ADD_PATIENT',
      patient: {
        id,
        userId: user.id,
        email: user.email,
        firstName,
        lastName: rest.join(' '),
        gender: '',
        age: '',
        bloodGroup: '',
        phone: user.phone || '—',
        emergency: '—',
        doctor: DOCTORS[0].name,
        condition: 'New patient',
        risk: 'Low',
        gapType: 'Overdue Follow-up',
        dueDate: due,
        pendingLab: '',
        remarks: 'Signed up on the patient app. Care team to complete details.',
        city: '—',
        area: '—',
        pin: '',
        lastVisit: today,
        status: 'Due',
        whatsapp: { status: 'Not sent', log: [] },
        call: null,
        labUploaded: false,
        reviewed: false,
        timeline: [
          { date: today, text: 'Signed up on the patient app', kind: 'visit' },
          { date: due, text: 'First follow-up due', kind: 'due' },
        ],
      },
    });
  }, [ready, isPatient, exists]); // eslint-disable-line react-hooks/exhaustive-deps
}

