import { createContext, useContext, useState } from 'react';
import { LayoutDashboard, LineChart, Users, UserPlus, PhoneCall } from 'lucide-react';
import Overview from './Overview';
import Analytics from './Analytics';
import Directory from './Directory';
import Registration from './Registration';
import Outreach from './Outreach';
import PatientDrawer from './PatientDrawer';
import WhatsAppModal from './WhatsAppModal';
import CallSimulator from './CallSimulator';
import { useApp } from '../store/AppContext';

const CareCtx = createContext(null);
export const useCare = () => useContext(CareCtx);

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'analytics', label: 'Call analytics', icon: LineChart },
  { id: 'directory', label: 'Patients & care gaps', icon: Users },
  { id: 'register', label: 'Register patient', icon: UserPlus },
  { id: 'outreach', label: 'Outreach simulator', icon: PhoneCall },
];

export default function CareTeam() {
  const [tab, setTab] = useState('overview');
  const [detail, setDetail] = useState(null);
  const [wa, setWa] = useState(null);
  const [call, setCall] = useState(null);
  const [dirFilter, setDirFilter] = useState('All');
  const { state } = useApp();
  const overdue = state.patients.filter((p) => p.status === 'Overdue').length;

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

  return (
    <CareCtx.Provider value={api}>
      <div className="workspace">
        <aside className="sidebar">
          <p className="sidebar-title">Care team</p>
          {TABS.map((t) => (
            <button key={t.id} className={`side-link ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
              <t.icon size={17} />
              <span>{t.label}</span>
              {t.id === 'directory' && overdue > 0 && <b className="side-count">{overdue}</b>}
            </button>
          ))}
          <div className="sidebar-foot">
            <p>Sunrise Multispeciality Clinic</p>
            <small>Care coordinator: Neha Kapoor</small>
          </div>
        </aside>

        <section className="content">
          {tab === 'overview' && <Overview />}
          {tab === 'analytics' && <Analytics />}
          {tab === 'directory' && <Directory />}
          {tab === 'register' && <Registration onDone={() => setTab('directory')} />}
          {tab === 'outreach' && <Outreach />}
        </section>
      </div>

      <PatientDrawer id={detail} onClose={() => setDetail(null)} />
      {wa && <WhatsAppModal id={wa} onClose={() => setWa(null)} />}
      {call && <CallSimulator id={call} onClose={() => setCall(null)} />}
    </CareCtx.Provider>
  );
}
