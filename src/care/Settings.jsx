import { useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { Btn } from '../components/ui';
import { LANGUAGES, whatsappMessage } from '../lib/callScript';

export default function Settings() {
  const { state, dispatch, notify } = useApp();
  const [f, setF] = useState(state.settings);
  const dirty = JSON.stringify(f) !== JSON.stringify(state.settings);
  const sample = state.patients[0];

  const save = (e) => {
    e.preventDefault();
    const days = Math.min(Math.max(Number(f.aiCallAfterDays) || 1, 1), 14);
    const patch = {
      clinicName: f.clinicName.trim() || state.settings.clinicName,
      coordinator: f.coordinator.trim() || state.settings.coordinator,
      language: f.language,
      aiCallAfterDays: days,
    };
    dispatch({ type: 'SET_SETTINGS', patch });
    setF(patch);
    notify('Settings saved');
  };

  return (
    <div className="page page-narrow">
      <header className="page-head">
        <div>
          <h1>Settings</h1>
          <p className="muted">Clinic details and the rules the outreach follows.</p>
        </div>
      </header>

      <form className="card form" onSubmit={save}>
        <fieldset>
          <legend>Clinic profile</legend>
          <div className="form-grid">
            <label className="field">
              <span>Clinic name</span>
              <input value={f.clinicName} onChange={(e) => setF({ ...f, clinicName: e.target.value })} />
            </label>
            <label className="field">
              <span>Care coordinator</span>
              <input value={f.coordinator} onChange={(e) => setF({ ...f, coordinator: e.target.value })} />
            </label>
          </div>
        </fieldset>

        <fieldset>
          <legend>Outreach rules</legend>
          <div className="form-grid">
            <div className="field" role="group" aria-label="Default reminder language">
              <span>Default reminder language</span>
              <div className="choice">
                {LANGUAGES.map((l) => (
                  <button type="button" key={l.id} className={`choice-btn ${f.language === l.id ? 'on' : ''}`} onClick={() => setF({ ...f, language: l.id })}>
                    {l.label}
                  </button>
                ))}
              </div>
            </div>
            <label className="field">
              <span>AI call after (days overdue with no reply)</span>
              <input type="number" min="1" max="14" value={f.aiCallAfterDays} onChange={(e) => setF({ ...f, aiCallAfterDays: e.target.value })} />
              <small className="muted">Used by “Auto-call” in the outreach simulator.</small>
            </label>
            {sample && (
              <div className="field wide">
                <span>Reminder preview</span>
                <p className="wa-preview">{whatsappMessage(sample, f.language)}</p>
              </div>
            )}
          </div>
        </fieldset>

        <div className="form-actions">
          <Btn type="button" variant="ghost" disabled={!dirty} onClick={() => setF(state.settings)}>
            Discard changes
          </Btn>
          <Btn type="submit" variant="primary" disabled={!dirty}>
            <Save size={15} /> Save settings
          </Btn>
        </div>
      </form>

      <article className="card settings-demo">
        <div>
          <h2>Demo data</h2>
          <p className="muted small">
            {state.patients.length} patients, {state.tasks.length} tasks and {state.activity.length} log entries are saved in this browser.
          </p>
        </div>
        <Btn
          variant="outline-red"
          onClick={() => {
            if (window.confirm('Reset the demo to its starting data?')) {
              dispatch({ type: 'RESET' });
              notify('Demo data reset', 'blue');
            }
          }}
        >
          <RotateCcw size={15} /> Reset demo data
        </Btn>
      </article>
    </div>
  );
}
