import { createContext, useContext, useEffect, useState } from 'react';
import { LayoutDashboard, LineChart, Users, UserPlus, PhoneCall, ListChecks, History, Settings as SettingsIcon } from 'lucide-react';
import Overview from './Overview';
import Analytics from './Analytics';
import Directory from './Directory';
import Registration from './Registration';
import Outreach from './Outreach';
import Tasks from './Tasks';
import Activity from './Activity';
import Settings from './Settings';
import PatientDrawer from './PatientDrawer';
import WhatsAppModal from './WhatsAppModal';
import CallSimulator from './CallSimulator';
import { useApp } from '../store/AppContext';

const CareCtx = createContext(null);
export const useCare = () => useContext(CareCtx);

export const CARE_TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'Care team' },
  { id: 'directory', label: 'Patients & care gaps', icon: Users },
  { id: 'tasks', label: 'Tasks', icon: ListChecks },
  { id: 'outreach', label: 'Outreach simulator', icon: PhoneCall },
  { id: 'analytics', label: 'Call analytics', icon: LineChart, group: 'Insights' },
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

  const counts = { directory: overdue, tasks: openTasks };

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
          {tab === 'outreach' && <Outreach />}
          {tab === 'settings' && <Settings />}
        </section>
      </div>

      <PatientDrawer id={detail} onClose={() => setDetail(null)} />
      {wa && <WhatsAppModal id={wa} onClose={() => setWa(null)} />}
      {call && <CallSimulator id={call} onClose={() => setCall(null)} />}
    </CareCtx.Provider>
  );
}
