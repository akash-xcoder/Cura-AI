import { useState } from 'react';
import { Users, Bot, Smartphone, Stethoscope, Cog } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { useCare } from './CareTeam';
import { Empty } from '../components/ui';

const ACTORS = {
  'Care team': { icon: Users, cls: 'act-care' },
  'AI agent': { icon: Bot, cls: 'act-ai' },
  Patient: { icon: Smartphone, cls: 'act-patient' },
  Doctor: { icon: Stethoscope, cls: 'act-doctor' },
  System: { icon: Cog, cls: 'act-system' },
};
const FILTERS = ['All', 'Care team', 'AI agent', 'Patient', 'Doctor', 'System'];

export default function Activity() {
  const { state } = useApp();
  const care = useCare();
  const [who, setWho] = useState('All');
  const known = new Set(state.patients.map((p) => p.id));
  const rows = state.activity.filter((a) => who === 'All' || a.actor === who);
  const count = (f) => (f === 'All' ? state.activity.length : state.activity.filter((a) => a.actor === f).length);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Activity log</h1>
          <p className="muted">Every reminder, call, reply and review across the three views, newest first.</p>
        </div>
      </header>

      <article className="card table-card">
        <div className="tabs" role="tablist">
          {FILTERS.map((f) => (
            <button key={f} role="tab" aria-selected={who === f} className={who === f ? 'active' : ''} onClick={() => setWho(f)}>
              {f} <span>{count(f)}</span>
            </button>
          ))}
        </div>

        {rows.length === 0 && <Empty>No activity from {who.toLowerCase()} yet.</Empty>}
        <ol className="activity">
          {rows.map((a) => {
            const actor = ACTORS[a.actor] || ACTORS.System;
            return (
              <li key={a.id}>
                <span className={`act-icon ${actor.cls}`}>
                  <actor.icon size={14} />
                </span>
                <div>
                  <p>{a.text}</p>
                  <small className="muted">
                    {a.actor}, {a.at}
                  </small>
                </div>
                {a.patientId && known.has(a.patientId) && (
                  <button className="link-btn" onClick={() => care.openDetail(a.patientId)}>
                    Open patient
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      </article>
    </div>
  );
}
