import { createContext, useContext, useEffect, useState } from 'react';
import { LayoutDashboard, LineChart, Users, UserPlus, ListChecks, History, Settings as SettingsIcon, ConciergeBell, CalendarCheck, CalendarDays, Siren, FileBarChart, Route, UserX, FlaskConical, Gauge } from 'lucide-react';
import Overview from './Overview';
import Analytics from './Analytics';
import Directory from './Directory';
import Registration from './Registration';
import Tasks from './Tasks';
import Activity from './Activity';
import Settings from './Settings';
import Reception from './pages/Reception';
import Appointments from './pages/Appointments';
import FollowUpCalendar from './pages/FollowUpCalendar';
import Reports from './pages/Reports';
import PatientProgress from './pages/PatientProgress';
import NoShowFollowups from './pages/NoShowFollowups';
import LabTracker from './pages/LabTracker';
import DoctorKpis from './pages/DoctorKpis';
import SeverePatients from './pages/SeverePatients';
import { useCallResults } from '../lib/callResults';
import PatientDrawer from './PatientDrawer';
import WhatsAppModal from './WhatsAppModal';
import CallSimulator from './CallSimulator';
import { useApp } from '../store/AppContext';

const CareCtx = createContext(null);
export const useCare = () => useContext(CareCtx);

export const CARE_TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'Care team' },
  { id: 'reception', label: 'Reception', icon: ConciergeBell, page: Reception },
  { id: 'directory', label: 'Patients & care gaps', icon: Users },
  { id: 'calendar', label: 'Follow-up calendar', icon: CalendarDays, page: FollowUpCalendar },
  { id: 'appointments', label: 'Appointments', icon: CalendarCheck, page: Appointments },
  { id: 'noshow', label: 'No-show follow-ups', icon: UserX, page: NoShowFollowups },
  { id: 'tasks', label: 'Tasks', icon: ListChecks },
  { id: 'severe', label: 'Red flags & severe', icon: Siren, group: 'Clinical', page: SeverePatients },
  { id: 'labs', label: 'Lab tracker', icon: FlaskConical, page: LabTracker },
  { id: 'progress', label: 'Patient progress', icon: Route, page: PatientProgress },
  { id: 'analytics', label: 'Call analytics', icon: LineChart, group: 'Insights' },
  { id: 'reports', label: 'Reports', icon: FileBarChart, page: Reports },
  { id: 'kpi', label: 'Doctor KPIs', icon: Gauge, page: DoctorKpis },
  { id: 'activity', label: 'Activity log', icon: History },
  { id: 'register', label: 'Register patient', icon: UserPlus, group: 'Manage' },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

export default function CareTeam({ tab, setTab, openPatient, onPatientOpened }) {
  const [detail, setDetail] = useState(null);
  const [wa, setWa] = useState(null);
  const [call, setCall] = useState(null);
  const [dirFilter, setDirFilter] = useState('All');
  const { state } = useApp();
  useCallResults(); // save finished real AI calls (summary, transcript, recording) onto the patient
  // Automatic simulated reminder calls (2 h before each visit) are off: their made-up results were
  // confirming visits on their own. The real AI call 2 min before each staff-booked visit
  // (lib/visitCalls.js) replaces them; the Reminder calls page still places calls by hand.
  const overdue = state.patients.filter((p) => p.status === 'Overdue').length;
  const openTasks = state.tasks.filter((t) => !t.done).length;

  // Search and notifications hand over a patient to open
  useEffect(() => {
    if (!openPatient) return;
    setDetail(openPatient);
    onPatientOpened();
  }, [openPatient, onPatientOpened]);

  const api = {
    openDetail: setDetail,
    openWhatsApp: (id) => setWa(id),
    openCall: (id) => setCall(id),
    goTo: (t, filter) => {
      if (filter) setDirFilter(filter);
      setTab(t);
    },
    dirFilter,
    setDirFilter,
  };

  const redFlags = state.patients.filter((p) => p.call?.redFlag && !p.reviewed).length;
  const counts = { directory: overdue, tasks: openTasks, severe: redFlags };
  // Pages added later register themselves on the tab entry
  const ExtraPage = CARE_TABS.find((t) => t.id === tab)?.page;

  return (
    <CareCtx.Provider value={api}>
      <div className="workspace">
        <aside className="sidebar">
          {CARE_TABS.map((t) => (
            <div key={t.id} className="side-item">
              {t.group && <p className="sidebar-title">{t.group}</p>}
              <button className={`side-link ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)} aria-current={tab === t.id ? 'page' : undefined}>
                <t.icon size={17} />
                <span>{t.label}</span>
                {counts[t.id] > 0 && <b className={`side-count ${t.id === 'tasks' ? 'neutral' : ''}`}>{counts[t.id]}</b>}
              </button>
            </div>
          ))}
          <div className="sidebar-foot">
            <p>{state.settings.clinicName}</p>
            <small>
              {state.patients.length} patients, {openTasks} open tasks
            </small>
          </div>
        </aside>

        <section className="content">
          {tab === 'overview' && <Overview />}
          {tab === 'analytics' && <Analytics />}
          {tab === 'directory' && <Directory />}
          {tab === 'tasks' && <Tasks />}
          {tab === 'activity' && <Activity />}
          {tab === 'register' && <Registration onDone={() => setTab('directory')} />}
          {tab === 'settings' && <Settings />}
          {ExtraPage && <ExtraPage />}
        </section>
      </div>

      <PatientDrawer id={detail} onClose={() => setDetail(null)} />
      {wa && <WhatsAppModal id={wa} onClose={() => setWa(null)} />}
      {call && <CallSimulator id={call} onClose={() => setCall(null)} />}
    </CareCtx.Provider>
  );
}
