import { useState } from 'react';
import { Siren, FlaskConical, Clock3, ChevronRight } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { DOCTORS } from '../data/seed';
import { Avatar, Empty, Select } from '../components/ui';
import { fullName, daysOverdue, todayISO, fmtLongDate } from '../lib/utils';
import WeekCalendar from './WeekCalendar';
import QuickBrief from './QuickBrief';

export default function DoctorDashboard() {
  const { state } = useApp();
  const [doctor, setDoctor] = useState(DOCTORS[0].name);
  const [brief, setBrief] = useState(null);
  const doc = DOCTORS.find((d) => d.name === doctor);
  const mine = state.patients.filter((p) => p.doctor === doctor);

  const redFlags = mine.filter((p) => p.call?.redFlag && !p.reviewed);
  const labs = mine.filter((p) => p.gapType === 'Pending Lab' && !p.reviewed);
  const highRisk = mine.filter((p) => p.risk === 'High' && p.status === 'Overdue' && !p.reviewed && !p.call?.redFlag);
  const todays = state.appts.filter((a) => a.date === todayISO() && mine.some((p) => p.id === a.patientId)).length;

  return (
    <div className="page doctor-page">
      <header className="page-head">
        <div>
          <h1>{doctor}</h1>
          <p className="muted">
            {doc.specialty}, {fmtLongDate(todayISO())}. {todays} appointment{todays === 1 ? '' : 's'} today.
          </p>
        </div>
        <label className="doc-select">
          <span className="muted small">Signed in as</span>
          <Select value={doctor} onChange={(e) => setDoctor(e.target.value)}>
            {DOCTORS.map((d) => (
              <option key={d.name}>{d.name}</option>
            ))}
          </Select>
        </label>
      </header>

      <div className="remind-grid">
        <ReminderCol
          tone="red"
          icon={Siren}
          title="Urgent AI call red flags"
          items={redFlags}
          empty="No urgent escalations."
          line={(p) => p.call.summary}
          onOpen={setBrief}
        />
        <ReminderCol
          tone="amber"
          icon={FlaskConical}
          title="Pending lab reports to review"
          items={labs}
          empty="No lab reports waiting."
          line={(p) => (p.labUploaded ? `${p.pendingLab}: report uploaded, ready to review` : `${p.pendingLab}: awaiting report, ${Math.max(daysOverdue(p), 0)} days`)}
          onOpen={setBrief}
        />
        <ReminderCol
          tone="slate"
          icon={Clock3}
          title="High-risk overdue follow-ups"
          items={highRisk}
          empty="No high-risk patients are overdue."
          line={(p) => `${daysOverdue(p)} days overdue${p.call ? `, ${p.call.reason.toLowerCase()}` : ', not yet called'}`}
          onOpen={setBrief}
        />
      </div>

      <WeekCalendar doctor={doctor} />
      {brief && <QuickBrief id={brief} onClose={() => setBrief(null)} />}
    </div>
  );
}

function ReminderCol({ tone, icon: Icon, title, items, empty, line, onOpen }) {
  return (
    <article className={`card remind remind-${tone}`}>
      <header className="card-head">
        <h2>
          <Icon size={16} /> {title}
        </h2>
        <b className="count-badge">{items.length}</b>
      </header>
      {items.length === 0 && <Empty>{empty}</Empty>}
      <ul>
        {items.map((p) => (
          <li key={p.id}>
            <button onClick={() => onOpen(p.id)}>
              <Avatar p={p} size={32} />
              <span>
                <b>{fullName(p)}</b>
                <small>{line(p)}</small>
              </span>
              <ChevronRight size={16} className="muted" />
            </button>
          </li>
        ))}
      </ul>
    </article>
  );
}
