import { useCallback, useEffect, useState } from 'react';
import { Users, Stethoscope, Smartphone, RotateCcw, Search, Keyboard } from 'lucide-react';
import CareTeam from './care/CareTeam';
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

export default function App() {
  const [role, setRole] = useState('care');
  const [intent, setIntent] = useState(null); // where the care team view should jump: { tab, patientId }
  const [palette, setPalette] = useState(false);
  const [help, setHelp] = useState(false);
  const { state, dispatch, notify } = useApp();
  const redFlags = state.patients.filter((p) => p.call?.redFlag && !p.reviewed).length;

  const go = useCallback(({ role: r = 'care', tab, patientId }) => {
    setRole(r);
    if (tab || patientId) setIntent({ tab, patientId });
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
          <div>
            <strong>Cura AI</strong>
            <small>Care continuity</small>
          </div>
        </div>

        <nav className="role-switch" aria-label="Switch role">
          {ROLES.map((r) => (
            <button key={r.id} className={role === r.id ? 'active' : ''} onClick={() => setRole(r.id)} aria-pressed={role === r.id}>
              <r.icon size={16} />
              <span>{r.label}</span>
              {r.id === 'doctor' && redFlags > 0 && <b className="dot-count">{redFlags}</b>}
            </button>
          ))}
        </nav>

        <div className="top-tools">
          <button className="top-search" onClick={() => setPalette(true)} aria-label="Search patients and pages">
            <Search size={15} />
            <span>Search</span>
            <kbd>Ctrl K</kbd>
          </button>
          <NotificationBell onGo={go} />
          <button className="top-icon" aria-label="Keyboard shortcuts" title="Keyboard shortcuts" onClick={() => setHelp(true)}>
            <Keyboard size={17} />
          </button>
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
        </div>
      </header>

      <main className="main">
        {role === 'care' && <CareTeam intent={intent} onIntentDone={() => setIntent(null)} />}
        {role === 'doctor' && <DoctorDashboard />}
        {role === 'patient' && <PatientView />}
      </main>

      <CommandPalette open={palette} onClose={() => setPalette(false)} onGo={go} />
      <ShortcutsHelp open={help} onClose={() => setHelp(false)} />
      <Toasts />
    </div>
  );
}
