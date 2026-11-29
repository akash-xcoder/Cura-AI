import { useEffect, useMemo, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  Search,
  Bell,
  Siren,
  Sparkles,
  LayoutDashboard,
  LineChart,
  Users,
  UserPlus,
  PhoneCall,
  ListChecks,
  History,
  Settings as SettingsIcon,
  Stethoscope,
  Smartphone,
  CornerDownLeft,
  Check,
  Keyboard,
  ConciergeBell,
  BookOpen,
  Route,
  UserX,
  FlaskConical,
  Gauge,
  PieChart,
  CalendarCheck,
  CalendarDays,
  FileBarChart,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { Modal, Avatar, Btn } from './ui';
import { fullName } from '../lib/utils';

// Every place the command palette can jump to
export const DESTINATIONS = [
  { id: 'overview', label: 'Overview', hint: 'Care team', icon: LayoutDashboard, go: { role: 'care', tab: 'overview' } },
  { id: 'analytics', label: 'Call analytics', hint: 'Care team', icon: LineChart, go: { role: 'care', tab: 'analytics' } },
  { id: 'directory', label: 'Patients & care gaps', hint: 'Care team', icon: Users, go: { role: 'care', tab: 'directory' } },
  { id: 'tasks', label: 'Tasks', hint: 'Care team', icon: ListChecks, go: { role: 'care', tab: 'tasks' } },
  { id: 'reception', label: 'Reception desk', hint: 'Care team', icon: ConciergeBell, go: { role: 'care', tab: 'reception' } },
  { id: 'appointments', label: 'Appointments', hint: 'Care team', icon: CalendarCheck, go: { role: 'care', tab: 'appointments' } },
  { id: 'calendar', label: 'Follow-up calendar', hint: 'Care team', icon: CalendarDays, go: { role: 'care', tab: 'calendar' } },
  { id: 'severe', label: 'Red flags & severe patients', hint: 'Clinical', icon: Siren, go: { role: 'care', tab: 'severe' } },
  { id: 'progress', label: 'Patient progress', hint: 'Clinical', icon: Route, go: { role: 'care', tab: 'progress' } },
  { id: 'noshow', label: 'No-show follow-ups', hint: 'Care team', icon: UserX, go: { role: 'care', tab: 'noshow' } },
  { id: 'labs', label: 'Lab tracker', hint: 'Clinical', icon: FlaskConical, go: { role: 'care', tab: 'labs' } },
  { id: 'kpi', label: 'Doctor KPIs', hint: 'Insights', icon: Gauge, go: { role: 'care', tab: 'kpi' } },
  { id: 'intake', label: 'Intake analysis', hint: 'Insights', icon: PieChart, go: { role: 'care', tab: 'intake' } },
  { id: 'reports', label: 'Reports', hint: 'Insights', icon: FileBarChart, go: { role: 'care', tab: 'reports' } },
  { id: 'notifications', label: 'Notifications', hint: 'Insights', icon: Bell, go: { role: 'care', tab: 'notifications' } },
  { id: 'outreach', label: 'Outreach simulator', hint: 'Care team', icon: PhoneCall, go: { role: 'care', tab: 'outreach' } },
  { id: 'register', label: 'Register a new patient', hint: 'Care team', icon: UserPlus, go: { role: 'care', tab: 'register' } },
  { id: 'activity', label: 'Activity log', hint: 'Care team', icon: History, go: { role: 'care', tab: 'activity' } },
  { id: 'guides', label: 'All guides', hint: 'Help', icon: BookOpen, go: { role: 'care', tab: 'guides' } },
  { id: 'settings', label: 'Clinic settings', hint: 'Care team', icon: SettingsIcon, go: { role: 'care', tab: 'settings' } },
  { id: 'doctor', label: 'Doctor dashboard', hint: 'Switch role', icon: Stethoscope, go: { role: 'doctor' } },
  { id: 'patient', label: 'Patient reminders view', hint: 'Switch role', icon: Smartphone, go: { role: 'patient' } },
  { id: 'help', label: 'Keyboard shortcuts', hint: 'Help', icon: Keyboard, go: { help: true } },
];

// role: the dashboard the user is on. locked: true when the account may only use that one
// dashboard, so search only offers pages it can actually open.
export function CommandPalette({ open, onClose, onGo, role = 'care', locked = false }) {
  const { state } = useApp();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const listRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQ('');
      setActive(0);
    }
  }, [open]);

  const items = useMemo(() => {
    const term = q.trim().toLowerCase();
    const reachable = locked ? DESTINATIONS.filter((d) => d.go.help || d.go.role === role) : DESTINATIONS;
    const pages = reachable.filter((d) => !term || d.label.toLowerCase().includes(term)).map((d) => ({ ...d, group: 'Go to' }));
    // Patient accounts never search the clinic's patient list
    const patientTarget = locked ? (role === 'patient' ? null : role) : 'care';
    const patients = (patientTarget ? state.patients : [])
      .filter((p) => !term || `${fullName(p)} ${p.condition} ${p.city} ${p.doctor} ${p.phone}`.toLowerCase().includes(term))
      .slice(0, term ? 8 : 5)
      .map((p) => ({ id: p.id, label: fullName(p), hint: `${p.condition}, ${p.city}`, patient: p, group: 'Patients', go: { role: patientTarget, patientId: p.id } }));
    return term ? [...patients, ...pages] : [...pages, ...patients];
  }, [q, state.patients, role, locked]);

  useEffect(() => setActive(0), [q]);
  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const run = (item) => {
    if (!item) return;
    onGo(item.go);
    onClose();
  };

  const onKey = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, items.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      run(items[active]);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="cmd-overlay" />
        <Dialog.Content className="cmd" aria-describedby={undefined} onKeyDown={onKey}>
          <Dialog.Title className="sr-only">Search patients and pages</Dialog.Title>
          <div className="cmd-input">
            <Search size={17} />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search patients, pages and actions" aria-label="Search" />
            <kbd>Esc</kbd>
          </div>
          <div className="cmd-list" ref={listRef} role="listbox">
            {items.length === 0 && <p className="cmd-empty">Nothing matches “{q}”. Try a patient name, condition or city.</p>}
            {items.map((item, i) => (
              <div key={`${item.group}-${item.id}`}>
                {(i === 0 || items[i - 1].group !== item.group) && <p className="cmd-group">{item.group}</p>}
                <button
                  role="option"
                  aria-selected={i === active}
                  data-active={i === active}
                  className="cmd-item"
                  onMouseMove={() => setActive(i)}
                  onClick={() => run(item)}
                >
                  {item.patient ? <Avatar p={item.patient} size={24} /> : <item.icon size={16} />}
                  <span className="cmd-label">{item.label}</span>
                  <span className="cmd-hint">{item.hint}</span>
                  {i === active && <CornerDownLeft size={14} className="cmd-enter" />}
                </button>
              </div>
            ))}
          </div>
          <footer className="cmd-foot">
            <span>
              <kbd>↑</kbd>
              <kbd>↓</kbd> to move
            </span>
            <span>
              <kbd>Enter</kbd> to open
            </span>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function NotificationBell({ onGo }) {
  const { state, dispatch } = useApp();
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  const unread = state.alerts.filter((a) => !a.ack);

  useEffect(() => {
    if (!open) return;
    const outside = (e) => !wrap.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', outside);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  // Unread first, then the most recent handled ones
  const list = [...unread, ...state.alerts.filter((a) => a.ack)].slice(0, 12);

  return (
    <div className="bell-wrap" ref={wrap}>
      <button className="top-icon" aria-label={`Notifications, ${unread.length} unread`} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Bell size={17} />
        {unread.length > 0 && <b className="bell-dot">{unread.length}</b>}
      </button>
      {open && (
        <div className="bell-panel" role="dialog" aria-label="Notifications">
          <header>
            <b>Notifications</b>
            {unread.length > 0 && (
              <button className="link-btn" onClick={() => dispatch({ type: 'ACK_ALL' })}>
                Mark all read
              </button>
            )}
          </header>
          {list.length === 0 && <p className="bell-empty">No notifications yet. Red flags from AI calls appear here.</p>}
          <ul>
            {list.map((a) => (
              <li key={a.id} className={a.ack ? 'read' : ''}>
                <span className={`bell-icon ${a.kind === 'redflag' ? 'red' : ''}`}>{a.kind === 'redflag' ? <Siren size={14} /> : <Sparkles size={14} />}</span>
                <div>
                  <p>{a.text}</p>
                  <small>{a.time}</small>
                  <div className="bell-actions">
                    <button
                      className="link-btn"
                      onClick={() => {
                        onGo({ role: 'care', patientId: a.patientId });
                        setOpen(false);
                      }}
                    >
                      Open patient
                    </button>
                    {!a.ack && (
                      <button className="link-btn" onClick={() => dispatch({ type: 'ACK_ALERT', id: a.id })}>
                        <Check size={13} /> Mark read
                      </button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

const SHORTCUTS = [
  ['Ctrl K', 'Search patients, pages and actions'],
  ['/', 'Open search'],
  ['1', 'Care team dashboard'],
  ['2', 'Doctor dashboard'],
  ['3', 'Patient reminders view'],
  ['N', 'Register a new patient'],
  ['T', 'Open tasks'],
  ['?', 'Show this list'],
  ['Esc', 'Close a dialog or panel'],
];

export function ShortcutsHelp({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title="Keyboard shortcuts" width={420} footer={<Btn onClick={onClose}>Close</Btn>}>
      <dl className="shortcuts">
        {SHORTCUTS.map(([key, what]) => (
          <div key={key}>
            <dt>{what}</dt>
            <dd>
              {key.split(' ').map((k) => (
                <kbd key={k}>{k}</kbd>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}
