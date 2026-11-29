import { useState } from 'react';
import { Check, Plus, Trash2, Bot, Smartphone, PenLine } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { useCare } from './CareTeam';
import { Btn, Empty, Pill, Select } from '../components/ui';
import { fullName, todayISO, daysBetween, fmtDate } from '../lib/utils';

const SOURCE = {
  'AI call': { tone: 'purple', icon: Bot },
  'AI reminder call': { tone: 'purple', icon: Bot },
  'Patient request': { tone: 'blue', icon: Smartphone },
  Manual: { tone: 'slate', icon: PenLine },
};

function dueLabel(task) {
  const d = daysBetween(task.due, todayISO());
  if (d > 0) return { text: `Overdue by ${d} day${d === 1 ? '' : 's'}`, cls: 'text-red' };
  if (d === 0) return { text: 'Due today', cls: 'text-amber' };
  return { text: `Due ${fmtDate(task.due)}`, cls: 'muted' };
}

export default function Tasks() {
  const { state, dispatch, notify } = useApp();
  const care = useCare();
  const [view, setView] = useState('Open');
  const [text, setText] = useState('');
  const [patientId, setPatientId] = useState('');
  const [due, setDue] = useState(todayISO());

  const open = state.tasks.filter((t) => !t.done).sort((a, b) => Number(b.urgent) - Number(a.urgent) || a.due.localeCompare(b.due));
  const done = state.tasks.filter((t) => t.done);
  const shown = view === 'Open' ? open : view === 'Done' ? done : [...open, ...done];
  const byId = Object.fromEntries(state.patients.map((p) => [p.id, p]));

  const add = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    dispatch({ type: 'ADD_TASK', task: { text: text.trim(), due: due || todayISO(), patientId: patientId || null, source: 'Manual' } });
    notify('Task added');
    setText('');
    setPatientId('');
  };

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Tasks</h1>
          <p className="muted">Follow-up jobs for the care team. Every AI call adds the next step here automatically.</p>
        </div>
      </header>

      <form className="card task-add" onSubmit={add}>
        <label className="field task-text">
          <span>New task</span>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Call the lab about Anil's HbA1c report" />
        </label>
        <label className="field">
          <span>Patient (optional)</span>
          <Select value={patientId} onChange={(e) => setPatientId(e.target.value)}>
            <option value="">No patient</option>
            {state.patients.map((p) => (
              <option key={p.id} value={p.id}>
                {fullName(p)}
              </option>
            ))}
          </Select>
        </label>
        <label className="field">
          <span>Due</span>
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
        </label>
        <Btn type="submit" variant="primary" disabled={!text.trim()}>
          <Plus size={15} /> Add task
        </Btn>
      </form>

      <article className="card table-card">
        <div className="tabs" role="tablist">
          {[
            ['Open', open.length],
            ['Done', done.length],
            ['All', state.tasks.length],
          ].map(([v, n]) => (
            <button key={v} role="tab" aria-selected={view === v} className={view === v ? 'active' : ''} onClick={() => setView(v)}>
              {v} <span>{n}</span>
            </button>
          ))}
        </div>

        {shown.length === 0 && <Empty>{view === 'Done' ? 'Nothing completed yet.' : 'No open tasks. New ones appear after each AI call.'}</Empty>}
        <ul className="task-list">
          {shown.map((t) => {
            const p = t.patientId ? byId[t.patientId] : null;
            const due = dueLabel(t);
            const src = SOURCE[t.source] || SOURCE.Manual;
            return (
              <li key={t.id} className={t.done ? 'done' : ''}>
                <button
                  className={`task-check ${t.done ? 'on' : ''}`}
                  role="checkbox"
                  aria-checked={t.done}
                  aria-label={t.done ? `Reopen: ${t.text}` : `Complete: ${t.text}`}
                  onClick={() => {
                    dispatch({ type: 'TOGGLE_TASK', id: t.id });
                    if (!t.done) notify('Task completed');
                  }}
                >
                  {t.done && <Check size={13} strokeWidth={3} />}
                </button>
                <div className="task-body">
                  <b>{t.text}</b>
                  <small>
                    {t.done ? <span className="muted">Completed {t.doneAt}</span> : <span className={due.cls}>{due.text}</span>}
                    {p && (
                      <button className="link-btn" onClick={() => care.openDetail(p.id)}>
                        {fullName(p)}
                      </button>
                    )}
                  </small>
                </div>
                {t.urgent && !t.done && <Pill tone="red">Urgent</Pill>}
                <Pill tone={src.tone}>
                  <src.icon size={12} /> {t.source}
                </Pill>
                <button className="icon-btn quiet" aria-label={`Delete task: ${t.text}`} title="Delete task" onClick={() => dispatch({ type: 'DELETE_TASK', id: t.id })}>
                  <Trash2 size={15} />
                </button>
              </li>
            );
          })}
        </ul>
      </article>
    </div>
  );
}
