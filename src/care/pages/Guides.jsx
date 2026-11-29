import './guides.css';
import { useRef, useState } from 'react';
import {
  Search,
  SearchX,
  X,
  ChevronDown,
  ChevronsUpDown,
  ChevronsDownUp,
  ArrowUpRight,
  CornerDownRight,
  ClipboardList,
  HeartPulse,
  BarChart3,
  Wrench,
  LayoutDashboard,
  ClipboardCheck,
  Users,
  CalendarDays,
  CalendarCheck,
  ListChecks,
  PhoneCall,
  Siren,
  Route,
  PanelRight,
  Stethoscope,
  Smartphone,
  LineChart,
  FileBarChart,
  History,
  Bell,
  UserPlus,
  Settings as SettingsIcon,
  Keyboard,
} from 'lucide-react';
import { useCare } from '../CareTeam';
import { PageHeader, SectionCard, SectionIcon, EmptyState } from '../../components/kit';
import { Btn } from '../../components/ui';

/*
 * All guide content lives here. To change a guide, edit the text below.
 *
 *   title, summary  shown on the closed row
 *   steps           3 to 5 short lines, numbered unless `bullets: true`
 *   tab             care-team tab id; adds an "Open page" button
 *   where           used instead of `tab` for places that are not a care-team
 *                   page: one line on how to get there
 *
 * Wrap a button or label name in *stars* to show it in bold.
 */
const CATEGORIES = [
  {
    id: 'daily',
    title: 'Daily work',
    icon: ClipboardList,
    guides: [
      {
        id: 'overview',
        tab: 'overview',
        icon: LayoutDashboard,
        title: 'Overview',
        summary: 'Start here each day. It shows what needs attention and who to contact.',
        bullets: true,
        steps: [
          'The four cards at the top count today’s appointments, overdue patients, pending investigations and AI calls. Click the overdue or pending card to open that list.',
          '*Patient risk* shows how many patients are at high, moderate and low risk. Click *View high risk* to see them.',
          '*AI insights & red flags* lists what needs a look, with red flags first. Click *Open* to see the patient, or the tick to dismiss the item.',
          '*Follow-ups* lists who to contact. Use the dropdown to switch between Overdue, Due today and Upcoming.',
          'Click *WhatsApp* on a row to send a reminder. *AI call* shows for overdue patients only.',
        ],
      },
      {
        id: 'reception',
        tab: 'reception',
        icon: ClipboardCheck,
        title: 'Reception',
        summary: 'Today’s appointments on a board, from arrival to visit done.',
        steps: [
          'The board has three columns: *Expected*, *Waiting* and *Done*.',
          'When a patient arrives, click *Check in*. The doctor then sees them as waiting at reception.',
          'When the visit is over, click *Visit done*. The patient is marked as returned to care.',
          'If the patient does not come, click *No-show*. They become overdue so the team can follow up.',
        ],
      },
      {
        id: 'directory',
        tab: 'directory',
        icon: Users,
        title: 'Patients & care gaps',
        summary: 'The full patient list, with filters, bulk reminders and CSV export.',
        steps: [
          'Pick a tab to narrow the list, for example *Overdue*, *Pending Labs* or *High Risk*.',
          'Search by name, condition, doctor or city, or choose one doctor. Click *Patient*, *Risk* or *Due / overdue* to sort.',
          'Use the icons at the end of a row to send a WhatsApp reminder, start an AI call or view the patient. AI calls are for overdue patients only.',
          'Tick several patients, then click *Send WhatsApp reminders* to message them together. Patients already back in care are skipped.',
          'Click *Export CSV* to download the list you see, or *Export selected* for the ticked patients.',
        ],
      },
      {
        id: 'calendar',
        tab: 'calendar',
        icon: CalendarDays,
        title: 'Follow-up calendar',
        summary: 'A month view of care-gap due dates and appointments.',
        steps: [
          'The calendar shows one month at a time.',
          'Each day shows the care gaps that fall due and the appointments booked on that date.',
          'Click a day to see its details.',
          'Use the outreach actions in the day’s details to contact a patient.',
        ],
      },
      {
        id: 'appointments',
        tab: 'appointments',
        icon: CalendarCheck,
        title: 'Appointments',
        summary: 'Every appointment in one table. Book, confirm, complete or cancel from here.',
        steps: [
          'Use the tabs to narrow the table.',
          'Use the search box and the doctor filter to find an appointment.',
          'Book a new appointment for a patient from this page.',
          'Use the actions on a row to confirm the appointment, mark it completed or missed, or cancel it.',
          'A completed visit marks the patient as returned to care. A missed visit makes them overdue.',
        ],
      },
      {
        id: 'tasks',
        tab: 'tasks',
        icon: ListChecks,
        title: 'Tasks',
        summary: 'Follow-up jobs for the care team. Each AI call adds its next step here.',
        steps: [
          'Type the job under *New task*. Pick a patient if it is about one, set the due date, then click *Add task*.',
          'Open tasks show urgent ones first, then the earliest due date.',
          'Tick the box to complete a task. Tick it again to reopen it.',
          'Use the *Open*, *Done* and *All* tabs to switch lists. Click a patient’s name to open their details.',
          'Click the bin icon to delete a task you no longer need.',
        ],
      },
      {
        id: 'outreach',
        tab: 'outreach',
        icon: PhoneCall,
        title: 'Outreach simulator',
        summary: 'Try the two stages of outreach: a WhatsApp reminder, then an AI voice call.',
        steps: [
          'Under *Stage 1: WhatsApp*, click *Send WhatsApp*, choose the language, then *Send reminder*. *Send all unsent* messages everyone at once.',
          'Choose how the patient replies: *Confirm*, *Reschedule*, *Upload report* (pending lab tests only) or *No reply*. No reply marks the patient overdue.',
          'Under *Stage 2: AI voice call*, click *Trigger AI call*, pick the patient response to simulate, then *Start call*.',
          'Click *Complete call & extract data*. The outcome and drop-off reason are saved and a follow-up task is added. Worsening symptoms raise a red flag for the doctor.',
          '*Auto-call* calls every overdue patient covered by the rule in Settings.',
        ],
      },
    ],
  },
  {
    id: 'clinical',
    title: 'Clinical',
    icon: HeartPulse,
    guides: [
      {
        id: 'severe',
        tab: 'severe',
        icon: Siren,
        title: 'Red flags & severe patients',
        summary: 'Red flags waiting for a doctor, and patients ranked by risk score.',
        bullets: true,
        steps: [
          'Red flags that are still waiting for a doctor are listed here.',
          'A red flag is raised when a patient reports worsening symptoms on an AI call. The patient also becomes high risk.',
          'A red flag stays open until the doctor marks the patient as reviewed.',
          'Patients are ranked by risk score. The score is out of 100. Open a patient’s details to see what drives it.',
        ],
      },
      {
        id: 'progress',
        tab: 'progress',
        icon: Route,
        title: 'Patient progress',
        summary: 'Where each patient is in the outreach journey, and what to do next.',
        bullets: true,
        steps: [
          'Each patient is shown at their current point in the outreach journey.',
          'The journey starts with a WhatsApp reminder. If the patient becomes overdue without replying, an AI voice call follows.',
          'Each patient shows the next step to take.',
        ],
      },
      {
        id: 'drawer',
        where: 'Click a patient’s name in any list, or find them with search (*Ctrl K*).',
        icon: PanelRight,
        title: 'Patient details panel',
        summary: 'A side panel with everything about one patient.',
        bullets: true,
        steps: [
          'The top shows the patient’s risk level, care gap and status. A red banner shows if a red flag is waiting for the doctor.',
          '*Send WhatsApp* and *Trigger AI call* start outreach. AI calls are for overdue patients only.',
          '*AI risk score* is out of 100. The list under it shows what raises or lowers the score.',
          'Change the *Clinical risk level* or *Assigned doctor* with the two dropdowns. Changes are saved at once.',
          'The tabs show the *Timeline*, *WhatsApp* messages, the *AI call* with its transcript, and *Notes*. Add your own note under Notes.',
        ],
      },
      {
        id: 'doctor',
        where: 'Switch to *Doctor* in the top bar, or press *2*.',
        icon: Stethoscope,
        title: 'Doctor dashboard',
        summary: 'The doctor’s view: red flags, lab reports, today’s schedule and the week’s appointments.',
        steps: [
          'Choose the doctor from the dropdown at the top of the page.',
          'Three lists show urgent red flags from AI calls, pending lab reports and high-risk overdue follow-ups. Click a patient to open a quick brief.',
          'In the brief, click *Mark reviewed* to clear the item, or *Reschedule* to book a visit.',
          'Under *Today’s schedule*, click *Visit done* or *No-show* for each appointment.',
          'In *Weekly appointments*, click an appointment to change its date, time or status. Click a date in the small month calendar to jump to that week.',
        ],
      },
      {
        id: 'patient',
        where: 'Switch to *Patient* in the top bar, or press *3*.',
        icon: Smartphone,
        title: 'Patient view',
        summary: 'What a patient sees on their phone: reminders, appointments and messages.',
        bullets: true,
        steps: [
          'Choose a patient under *Viewing as patient*.',
          'An overdue visit shows as a red card. The patient can *Confirm visit*, or *Reschedule* to a new day and time.',
          'A pending lab test shows *Upload lab report*. The report goes to the doctor for review.',
          '*Messages from your clinic* shows the latest WhatsApp reminder and the last check-in call.',
          'Anything done here updates the care team and doctor views straight away.',
        ],
      },
    ],
  },
  {
    id: 'insights',
    title: 'Insights',
    icon: BarChart3,
    guides: [
      {
        id: 'analytics',
        tab: 'analytics',
        icon: LineChart,
        title: 'Call analytics',
        summary: 'Charts that show how overdue patients are reached and brought back.',
        bullets: true,
        steps: [
          'Four charts track overdue patients, overdue patients called, patients back in care within 15 days, and missed visits.',
          'Each chart shows this month’s figure and the change from last month. This month updates as calls are completed.',
          '*Outreach pipeline* shows how many patients were reminded on WhatsApp, replied, were reached by an AI call and are back in care.',
          '*By doctor* compares overdue patients, red flags, AI calls and patients back in care for each doctor.',
          '*Drop-off reasons from AI calls* shows why patients stopped coming.',
        ],
      },
      {
        id: 'reports',
        tab: 'reports',
        icon: FileBarChart,
        title: 'Reports',
        summary: 'How many patients came back into care, with CSV export.',
        bullets: true,
        steps: [
          'Reports show how many patients came back into care.',
          'Compare the results by care gap, doctor, drop-off reason and risk.',
          'A patient counts as back in care once their status is Confirmed, Rescheduled, Returned or Resolved.',
          'Export the figures as a CSV file to open in a spreadsheet.',
        ],
      },
      {
        id: 'activity',
        tab: 'activity',
        icon: History,
        title: 'Activity log',
        summary: 'A record of every reminder, call, reply and review, newest first.',
        bullets: true,
        steps: [
          'Each entry shows what happened, who did it and when.',
          'Use the tabs to see entries from the care team, the AI agent, patients, doctors or the system.',
          'Click *Open patient* on an entry to see that patient’s details.',
        ],
      },
      {
        id: 'notifications',
        tab: 'notifications',
        icon: Bell,
        title: 'Notifications',
        summary: 'Every AI insight and red flag in one place, read and unread.',
        bullets: true,
        steps: [
          'Every AI insight and red flag is listed here, marked as read or unread.',
          'The bell in the top bar shows how many are unread. Click it for a quick list.',
          'In the bell list, click *Open patient* to see the patient, *Mark read* for one item or *Mark all read* for everything.',
          'Dismissing an item on the Overview also marks it as read. So does a doctor marking the patient as reviewed.',
        ],
      },
    ],
  },
  {
    id: 'setup',
    title: 'Setup and shortcuts',
    icon: Wrench,
    guides: [
      {
        id: 'register',
        tab: 'register',
        icon: UserPlus,
        title: 'Register patient',
        summary: 'Add a new patient and the care gap to track.',
        steps: [
          'Under *Patient details*, enter the name, date of birth or age, and the WhatsApp number (10 digits after +91).',
          'Under *Clinical & care gap*, choose the doctor, enter the condition, and pick the risk level and care gap type.',
          'Set the due date. A past date means the patient starts as overdue. For a lab test, name the pending test.',
          'The address is optional. A pin code, if you enter one, must be 6 digits.',
          'Click *Register patient*. The patient is added straight away and the patient list opens.',
        ],
      },
      {
        id: 'settings',
        tab: 'settings',
        icon: SettingsIcon,
        title: 'Settings',
        summary: 'Clinic details and the rules that outreach follows.',
        bullets: true,
        steps: [
          'Edit the clinic name and the care coordinator’s name.',
          'Choose the default reminder language. *Reminder preview* shows how the message will read.',
          'Set how many days a patient can be overdue with no reply before the AI calls. *Auto-call* in the outreach simulator uses this number.',
          'Click *Save settings* to keep your changes, or *Discard changes* to undo them.',
          '*Reset demo data* puts back the starting data. This removes everything you have added.',
        ],
      },
      {
        id: 'shortcuts',
        where: 'Press *Ctrl K*, or click the search box in the top bar.',
        icon: Keyboard,
        title: 'Search and keyboard shortcuts',
        summary: 'Find any patient or page quickly, and move around from the keyboard.',
        bullets: true,
        steps: [
          'Press *Ctrl K* or */* to open search. Type a patient’s name, condition, city, doctor or phone number, or the name of a page.',
          'Use the up and down arrow keys to move through the results. Press *Enter* to open one and *Esc* to close.',
          'Press *1* for the care team, *2* for the doctor dashboard and *3* for the patient view.',
          'Press *N* to register a patient and *T* to open tasks.',
          'Press *?* to see the full list. Single-key shortcuts are off while you are typing or a dialog is open.',
        ],
      },
    ],
  },
];

const ALL_GUIDES = CATEGORIES.flatMap((c) => c.guides);
const ALL_IDS = ALL_GUIDES.map((g) => g.id);

// Lower-case text of each guide (title and body, without the bold markers) for search
const SEARCH_TEXT = Object.fromEntries(
  ALL_GUIDES.map((g) => [g.id, [g.title, g.summary, ...g.steps, g.where || ''].join(' ').replace(/\*/g, '').toLowerCase()]),
);

const guideCount = (n) => `${n} guide${n === 1 ? '' : 's'}`;

// Turns "Click *Add task*" into text with the starred part in bold
function Rich({ text }) {
  return text.split('*').map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));
}

export default function Guides() {
  const care = useCare();
  const inputRef = useRef(null);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(() => new Set()); // guides opened by hand
  const [closed, setClosed] = useState(() => new Set()); // search matches closed by hand

  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const searching = words.length > 0;

  const shown = CATEGORIES.map((c) => ({
    ...c,
    matches: searching ? c.guides.filter((g) => words.every((w) => SEARCH_TEXT[g.id].includes(w))) : c.guides,
  })).filter((c) => c.matches.length > 0);
  const visible = shown.flatMap((c) => c.matches);

  // While searching every match starts expanded; otherwise only what was opened by hand
  const isOpen = (id) => (searching ? !closed.has(id) : open.has(id));
  const openCount = visible.filter((g) => isOpen(g.id)).length;

  const search = (value) => {
    setQ(value);
    setClosed(new Set());
  };
  const clearSearch = () => {
    search('');
    inputRef.current?.focus();
  };
  const toggle = (id) => {
    const flip = (prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    };
    if (searching) setClosed(flip);
    else setOpen(flip);
  };
  const expandAll = () => (searching ? setClosed(new Set()) : setOpen(new Set(ALL_IDS)));
  const collapseAll = () => (searching ? setClosed(new Set(ALL_IDS)) : setOpen(new Set()));

  return (
    <div className="page page-narrow">
      <PageHeader title="All guides" description={`How each page works. ${guideCount(ALL_GUIDES.length)} in ${CATEGORIES.length} categories.`} />

      <div className="gde-toolbar">
        <label className="search gde-search">
          <Search size={16} />
          <input ref={inputRef} value={q} onChange={(e) => search(e.target.value)} placeholder="Search guides, for example WhatsApp or CSV" aria-label="Search guides" />
          {q && (
            <button type="button" className="gde-clear" aria-label="Clear search" title="Clear search" onClick={clearSearch}>
              <X size={14} />
            </button>
          )}
        </label>
        <span className="gde-count" role="status">
          {searching ? `Showing ${visible.length} of ${guideCount(ALL_GUIDES.length)}` : ''}
        </span>
        <div className="gde-tools">
          <Btn variant="ghost" disabled={visible.length === 0 || openCount === visible.length} onClick={expandAll}>
            <ChevronsUpDown size={15} /> Expand all
          </Btn>
          <Btn variant="ghost" disabled={openCount === 0} onClick={collapseAll}>
            <ChevronsDownUp size={15} /> Collapse all
          </Btn>
        </div>
      </div>

      {shown.length === 0 && (
        <SectionCard flush>
          <EmptyState
            className="gde-empty"
            icon={SearchX}
            title={`No guides match “${q.trim()}”`}
            description="Try a page name such as Tasks, or a word like WhatsApp or CSV."
            action={
              <Btn variant="ghost" onClick={clearSearch}>
                <X size={15} /> Clear search
              </Btn>
            }
          />
        </SectionCard>
      )}

      {shown.map((c) => (
        <SectionCard
          key={c.id}
          title={c.title}
          description={searching ? `${c.matches.length} of ${guideCount(c.guides.length)}` : guideCount(c.guides.length)}
          icon={<SectionIcon icon={c.icon} />}
          flush
        >
          <ul className="gde-list">
            {c.matches.map((g) => (
              <GuideRow key={g.id} guide={g} open={isOpen(g.id)} onToggle={() => toggle(g.id)} onOpenPage={() => care.goTo(g.tab)} />
            ))}
          </ul>
        </SectionCard>
      ))}
    </div>
  );
}

function GuideRow({ guide: g, open, onToggle, onOpenPage }) {
  const Steps = g.bullets ? 'ul' : 'ol';
  const panelId = `gde-panel-${g.id}`;
  return (
    <li className={`gde-item ${open ? 'gde-open' : ''}`}>
      <h3 className="gde-head">
        <button type="button" className="gde-toggle" aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
          <span className="gde-tile" aria-hidden="true">
            <g.icon size={16} />
          </span>
          <span className="gde-text">
            <span className="gde-title">{g.title}</span>
            <span className="gde-summary">{g.summary}</span>
          </span>
          <ChevronDown size={16} className="gde-chev" aria-hidden="true" />
        </button>
      </h3>
      <div className="gde-panel" id={panelId} hidden={!open}>
        <Steps className={`gde-steps ${g.bullets ? 'gde-bullets' : ''}`}>
          {g.steps.map((s, i) => (
            <li key={i}>
              <Rich text={s} />
            </li>
          ))}
        </Steps>
        <div className="gde-foot">
          {g.tab ? (
            <Btn variant="primary" size="sm" aria-label={`Open page: ${g.title}`} onClick={onOpenPage}>
              <ArrowUpRight size={14} /> Open page
            </Btn>
          ) : (
            <p className="gde-where">
              <CornerDownRight size={14} aria-hidden="true" />
              <span>
                <b>How to get there:</b> <Rich text={g.where} />
              </span>
            </p>
          )}
        </div>
      </div>
    </li>
  );
}
