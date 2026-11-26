import { useCallback, useEffect, useState } from 'react';
import { Users, Stethoscope, Smartphone, RotateCcw, Search, ChevronRight } from 'lucide-react';
import CareTeam, { CARE_TABS } from './care/CareTeam';
import DoctorDashboard from './doctor/DoctorDashboard';
import PatientView from './patient/PatientView';
import { Toasts } from './components/ui';
import { CommandPalette, NotificationBell, ShortcutsHelp } from './components/shell';
import { useApp } from './store/AppContext';

const ROLES = [
  { id: 'care', label: 'Care Team', icon: Users },
  { id: 'doctor', label: 'Doctor', icon: Stethoscope },
  { id: 'patient', label: 'Patient', icon: Smartphone },
];

const initialsOf = (name) =>
  name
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

export default function App() {
  const [role, setRole] = useState(() => readHash()?.role || 'care');
  const [careTab, setCareTab] = useState(() => readHash()?.tab || 'overview');
  const [openPatient, setOpenPatient] = useState(null); // patient the care team view should open next
  const [palette, setPalette] = useState(false);
  const [help, setHelp] = useState(false);
  const { state, dispatch, notify } = useApp();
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
        : ['Patient', 'Reminders'];

  return (
    <div className="app">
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
          <NotificationBell onGo={go} />
          <button
            className="top-icon"
            aria-label="Reset demo data"
            title="Reset demo data"
            onClick={() => {
              if (window.confirm('Reset the demo to its starting data?')) {
                dispatch({ type: 'RESET' });
                notify('Demo data reset', 'blue');
              }
            }}
          >
            <RotateCcw size={16} />
          </button>
          <span className="top-divider" aria-hidden="true" />
          <button className="top-user" onClick={() => go({ tab: 'settings' })} title="Clinic settings" aria-label={`${state.settings.coordinator}, open clinic settings`}>
            <span className="foot-avatar">{initialsOf(state.settings.coordinator)}</span>
            <span className="top-user-text">
              <b>{state.settings.coordinator}</b>
              <small>{state.settings.clinicName}</small>
            </span>
          </button>
        </div>
      </header>

      <main className="main">
        {role === 'care' && <CareTeam tab={careTab} setTab={setCareTab} openPatient={openPatient} onPatientOpened={clearOpenPatient} />}
        {role === 'doctor' && <DoctorDashboard />}
        {role === 'patient' && <PatientView />}
      </main>

      <CommandPalette open={palette} onClose={() => setPalette(false)} onGo={go} />
      <ShortcutsHelp open={help} onClose={() => setHelp(false)} />
      <Toasts />
    </div>
  );
}
