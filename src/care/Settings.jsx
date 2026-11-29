import { useEffect, useRef, useState } from 'react';
import { Building2, MessageCircle, PhoneCall, Radio, Stethoscope, Database, RotateCcw, Save, Download, Upload, Minus, Plus } from 'lucide-react';
import * as Switch from '@/components/align/switch';
import { useApp } from '../store/AppContext';
import { useCare } from './CareTeam';
import { Btn, Select } from '../components/ui';
import { fullName } from '../lib/utils';
import { PageHeader, SectionCard, SectionIcon, ToneBadge } from '../components/kit';
import { DEFAULT_SETTINGS } from '../data/seed';
import { allDoctors } from '../lib/doctors';
import { LANGUAGES, whatsappMessage, reminderSignature } from '../lib/callScript';
import { autoCallEligible } from '../lib/metrics';
import { todayISO } from '../lib/utils';

const MIN_DAYS = 1;
const MAX_DAYS = 14;

// One setting: what it is on the left, the control on the right
function Row({ label, hint, htmlFor, children }) {
  return (
    <div className="set-row">
      <div className="set-text">
        <label htmlFor={htmlFor}>{label}</label>
        {hint && <small>{hint}</small>}
      </div>
      <div className="set-control">{children}</div>
    </div>
  );
}

export default function Settings() {
  const { state, dispatch, notify } = useApp();
  const care = useCare();
  const [f, setF] = useState(state.settings);
  const fileRef = useRef(null);
  const set = (patch) => setF((prev) => ({ ...prev, ...patch }));
  const live = { ...DEFAULT_SETTINGS.liveCalls, ...(f.liveCalls || {}) };
  const setLive = (patch) => setF((prev) => ({ ...prev, liveCalls: { ...DEFAULT_SETTINGS.liveCalls, ...(prev.liveCalls || {}), ...patch } }));
  // Settings are shared: when they change elsewhere (sign-in load, another browser),
  // refresh the form unless it holds unsaved edits
  const seen = useRef(state.settings);
  useEffect(() => {
    const prev = seen.current;
    seen.current = state.settings;
    setF((cur) => (JSON.stringify(cur) === JSON.stringify(prev) ? state.settings : cur));
  }, [state.settings]);
  const dirty = JSON.stringify(f) !== JSON.stringify(state.settings);
  // Verified numbers real calls may ring (older settings had a single "phone")
  const phones = Array.isArray(live.phones) ? live.phones : live.phone ? [live.phone] : [];
  const setPhones = (list) => setLive({ phones: list, phone: list[0] || '' });
  const [newPhone, setNewPhone] = useState('');
  const toE164 = (v) => {
    const d = String(v || '').replace(/[^\d+]/g, '');
    if (/^\+\d{8,15}$/.test(d)) return d;
    if (/^\d{10}$/.test(d)) return `+91${d}`;
    return null;
  };
  const addPhone = () => {
    const n = toE164(newPhone);
    if (!n || phones.includes(n)) return;
    setPhones([...phones, n]);
    setNewPhone('');
  };
  const livePhoneOk = !live.enabled || phones.length > 0;
  const valid = f.clinicName.trim() && f.coordinator.trim() && livePhoneOk;
  const sample = state.patients[0];
  // How many patients the rule would hand to the AI agent with the value being edited
  const matching = autoCallEligible({ ...state, settings: { ...state.settings, aiCallAfterDays: f.aiCallAfterDays } }).length;
  const savedKb = Math.max(1, Math.round(new Blob([JSON.stringify(state)]).size / 1024));

  const save = (e) => {
    e?.preventDefault();
    if (!valid) return;
    const patch = { ...f, clinicName: f.clinicName.trim(), coordinator: f.coordinator.trim(), clinicPhone: (f.clinicPhone || '').trim(), liveCalls: { ...live, phones, phone: phones[0] || '' } };
    dispatch({ type: 'SET_SETTINGS', patch });
    setF(patch);
    notify('Settings saved');
  };

  const stepDays = (by) => set({ aiCallAfterDays: Math.min(MAX_DAYS, Math.max(MIN_DAYS, f.aiCallAfterDays + by)) });

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `cura-backup-${todayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    notify('Backup downloaded', 'blue');
  };

  const importBackup = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || !Array.isArray(data.patients) || !Array.isArray(data.appts)) throw new Error('not a backup');
      if (!window.confirm(`Replace ALL clinic data in the shared database with this backup (${data.patients.length} patients)? Every user sees the change, and patients and visits not in the file are deleted. This can't be undone.`)) return;
      dispatch({ type: 'IMPORT_STATE', data });
      setF({ ...DEFAULT_SETTINGS, ...(data.settings || {}) });
      notify('Backup restored', 'blue');
    } catch (err) {
      notify('That file is not a Cura AI backup', 'red');
    }
  };

  const reset = () => {
    if (!window.confirm("Reset ALL clinic data in the shared database to the demo starting data? Every user sees the change, every patient who signed up and every booking is deleted, and it can't be undone.")) return;
    dispatch({ type: 'RESET' });
    setF({ ...DEFAULT_SETTINGS });
    notify('Demo data reset', 'blue');
  };

  return (
    <form className="page page-narrow" onSubmit={save}>
      <PageHeader
        title="Settings"
        description="Clinic details, how reminders are written, and the rules the outreach follows."
        badge={dirty ? <ToneBadge tone="warning">Unsaved changes</ToneBadge> : <ToneBadge tone="success">All changes saved</ToneBadge>}
        actions={
          <>
            <Btn type="button" variant="ghost" disabled={!dirty} onClick={() => setF(state.settings)}>
              Discard
            </Btn>
            <Btn type="submit" variant="primary" disabled={!dirty || !valid}>
              <Save size={15} /> Save settings
            </Btn>
          </>
        }
      />

      <SectionCard title="Clinic profile" description="Shown in the sidebar, the header and on reminders" icon={<SectionIcon icon={Building2} />} flush>
        <Row label="Clinic name" htmlFor="set-clinic">
          <input id="set-clinic" value={f.clinicName} onChange={(e) => set({ clinicName: e.target.value })} aria-invalid={!f.clinicName.trim()} />
        </Row>
        <Row label="Care coordinator" hint="The person greeted on the Overview page" htmlFor="set-coord">
          <input id="set-coord" value={f.coordinator} onChange={(e) => set({ coordinator: e.target.value })} aria-invalid={!f.coordinator.trim()} />
        </Row>
        <Row label="Front-desk phone" hint="Added to the reminder signature" htmlFor="set-phone">
          <input id="set-phone" type="tel" value={f.clinicPhone || ''} onChange={(e) => set({ clinicPhone: e.target.value })} placeholder="+91 11 4000 1234" />
        </Row>
      </SectionCard>

      <SectionCard title="WhatsApp reminders" description="Language and signature of the Stage 1 reminder" icon={<SectionIcon icon={MessageCircle} />} flush>
        <Row label="Default language" hint="Can still be changed for each reminder before sending">
          <div className="seg seg-inline" role="group" aria-label="Default reminder language">
            {LANGUAGES.map((l) => (
              <button type="button" key={l.id} className={f.language === l.id ? 'active' : ''} aria-pressed={f.language === l.id} onClick={() => set({ language: l.id })}>
                {l.label}
              </button>
            ))}
          </div>
        </Row>
        <Row label="Sign reminders" hint="End each message with the clinic name and phone" htmlFor="set-sign">
          <Switch.Root id="set-sign" checked={!!f.signReminders} onCheckedChange={(on) => set({ signReminders: on })} />
        </Row>
        {sample && (
          <div className="set-preview">
            <small>Preview for {sample.firstName}</small>
            <p className="wa-preview">{whatsappMessage(sample, f.language, reminderSignature(f))}</p>
          </div>
        )}
      </SectionCard>

      <SectionCard title="Escalation rules" description="When the AI voice agent steps in, and what happens after a call" icon={<SectionIcon icon={PhoneCall} />} flush>
        <Row label="AI call after" hint={`Days overdue with no WhatsApp reply. ${matching} patient${matching === 1 ? '' : 's'} match this rule right now.`}>
          <div className="stepper" role="group" aria-label="Days before an AI call">
            <button type="button" aria-label="One day fewer" disabled={f.aiCallAfterDays <= MIN_DAYS} onClick={() => stepDays(-1)}>
              <Minus size={14} />
            </button>
            <output>
              {f.aiCallAfterDays} day{f.aiCallAfterDays === 1 ? '' : 's'}
            </output>
            <button type="button" aria-label="One day more" disabled={f.aiCallAfterDays >= MAX_DAYS} onClick={() => stepDays(1)}>
              <Plus size={14} />
            </button>
          </div>
        </Row>
        <Row label="Create a follow-up task after every AI call" hint="The next step lands in Tasks, for example sending a lab upload link" htmlFor="set-tasks">
          <Switch.Root id="set-tasks" checked={f.autoTasks !== false} onCheckedChange={(on) => set({ autoTasks: on })} />
        </Row>
      </SectionCard>

      <SectionCard
        title="Live demo calls"
        description="When the doctor or care team books a visit, a real AI call goes out 2 minutes before it. Calls only ever ring the phone below, so the patient's number must match it."
        icon={<SectionIcon icon={Radio} />}
        flush
      >
        <Row label="Place real calls" hint="Off: no real calls are placed" htmlFor="set-live">
          <Switch.Root id="set-live" checked={!!live.enabled} onCheckedChange={(on) => setLive({ enabled: on })} />
        </Row>
        <Row label="Verified phone numbers" hint="Numbers verified in Bolna. Real AI calls only ever go to these; a patient's number must match one of them." htmlFor="set-live-phone">
          <div className="vp">
            {phones.length > 0 && (
              <ul className="vp-list">
                {phones.map((n) => (
                  <li key={n}>
                    <span>{n}</span>
                    <button type="button" onClick={() => setPhones(phones.filter((x) => x !== n))} aria-label={`Remove ${n}`} title="Remove">×</button>
                  </li>
                ))}
              </ul>
            )}
            <div className="vp-add">
              <input
                id="set-live-phone"
                type="tel"
                inputMode="tel"
                placeholder="+91 98765 43210"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value.replace(/[^\d+ ]/g, ''))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addPhone();
                  }
                }}
              />
              <Btn type="button" variant="ghost" size="sm" onClick={addPhone} disabled={!toE164(newPhone)}>Add</Btn>
            </div>
          </div>
        </Row>
        {live.enabled && phones.length === 0 && (
          <p className="small text-red" style={{ margin: '0 16px 12px' }}>
            Add at least one verified phone number before saving.
          </p>
        )}
      </SectionCard>

      <SectionCard
        title="Care team"
        description="Doctors and how many patients each one is following"
        icon={<SectionIcon icon={Stethoscope} />}
        actions={
          <Btn type="button" variant="ghost" size="sm" onClick={() => care.goTo('kpi')}>
            Doctor KPIs
          </Btn>
        }
        flush
      >
        <div className="table-scroll">
          <table className="ptable ptable-compact">
            <thead>
              <tr>
                <th>Doctor</th>
                <th>Specialty</th>
                <th className="num">Patients</th>
                <th className="num">Overdue</th>
              </tr>
            </thead>
            <tbody>
              {allDoctors(state).map((d) => {
                const mine = state.patients.filter((p) => p.doctor === d.name);
                const overdue = mine.filter((p) => p.status === 'Overdue').length;
                return (
                  <tr key={d.name}>
                    <td>
                      <b>{d.name}</b>
                    </td>
                    <td>{d.specialty}</td>
                    <td className="num">{mine.length}</td>
                    <td className={`num ${overdue ? 'text-red' : ''}`}>{overdue}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="set-note">To move a patient to another doctor, open the patient and change "Assigned doctor".</p>
      </SectionCard>

      <SectionCard title="Data and backup" description="Clinic data is stored in the shared Supabase database, used by every account" icon={<SectionIcon icon={Database} />} flush>
        <dl className="set-stats">
          {[
            ['Patients', state.patients.length],
            ['Appointments', state.appts.length],
            ['Tasks', state.tasks.length],
            ['Log entries', state.activity.length],
            ['Saved size', `${savedKb} KB`],
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <Row label="Download a backup" hint="A file with every patient, appointment, task and setting">
          <Btn type="button" variant="ghost" onClick={exportBackup}>
            <Download size={15} /> Export backup
          </Btn>
        </Row>
        <Row label="Restore from a backup" hint="Replaces all clinic data in the shared database with the file">
          <Btn type="button" variant="ghost" onClick={() => fileRef.current?.click()}>
            <Upload size={15} /> Choose file
          </Btn>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={importBackup} />
        </Row>
        <Row label="Reset demo data" hint="Replaces all clinic data for every user with the 15 demo patients. Can't be undone.">
          <Btn type="button" variant="outline-red" onClick={reset}>
            <RotateCcw size={15} /> Reset
          </Btn>
        </Row>
      </SectionCard>
    </form>
  );
}
