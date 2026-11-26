import { useState } from 'react';
import { Users, Stethoscope, Smartphone, RotateCcw } from 'lucide-react';
import CareTeam from './care/CareTeam';
import DoctorDashboard from './doctor/DoctorDashboard';
import PatientView from './patient/PatientView';
import { Toasts, Btn } from './components/ui';
import { useApp } from './store/AppContext';

const ROLES = [
  { id: 'care', label: 'Care Team', icon: Users },
  { id: 'doctor', label: 'Doctor', icon: Stethoscope },
  { id: 'patient', label: 'Patient', icon: Smartphone },
];

export default function App() {
  const [role, setRole] = useState('care');
  const { state, dispatch, notify } = useApp();
  const redFlags = state.patients.filter((p) => p.call?.redFlag && !p.reviewed).length;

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

        <Btn
          variant="ghost" className="reset-btn"
          onClick={() => {
            if (window.confirm('Reset the demo to its starting data?')) {
              dispatch({ type: 'RESET' });
              notify('Demo data reset', 'blue');
            }
          }}
        >
          <RotateCcw size={15} />
          <span>Reset demo</span>
        </Btn>
      </header>

      <main className="main">
        {role === 'care' && <CareTeam />}
        {role === 'doctor' && <DoctorDashboard />}
        {role === 'patient' && <PatientView />}
      </main>
      <Toasts />
    </div>
  );
}
