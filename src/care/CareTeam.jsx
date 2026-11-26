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

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'Care team' },
  { id: 'directory', label: 'Patients & care gaps', icon: Users },
  { id: 'tasks', label: 'Tasks', icon: ListChecks },
  { id: 'outreach', label: 'Outreach simulator', icon: PhoneCall },
  { id: 'analytics', label: 'Call analytics', icon: LineChart, group: 'Insights' },
  { id: 'activity', label: 'Activity log', icon: History },
  { id: 'register', label: 'Register patient', icon: UserPlus, group: 'Manage' },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

export default function CareTeam({ intent, onIntentDone }) {
  const [tab, setTab] = useState('overview');
  const [detail, setDetail] = useState(null);
  const [wa, setWa] = useState(null);
  const [call, setCall] = useState(null);
  const [dirFilter, setDirFilter] = useState('All');
  const { state } = useApp();
  const overdue = state.patients.filter((p) => p.status === 'Overdue').length;
  const openTasks = state.tasks.filter((t) => !t.done).length;

  // Search, notifications and shortcuts land here with a tab or patient to open
  useEffect(() => {
    if (!intent) return;
    if (intent.tab) setTab(intent.tab);
    if (intent.patientId) setDetail(intent.patientId);
    onIntentDone();
  }, [intent, onIntentDone]);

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
          {TABS.map((t) => (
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
            <span className="foot-avatar" aria-hidden="true">
              {state.settings.coordinator
                .split(' ')
                .map((w) => w[0])
                .slice(0, 2)
                .join('')
                .toUpperCase()}
            </span>
            <div>
              <p>{state.settings.coordinator}</p>
              <small>{state.settings.clinicName}</small>
            </div>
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
