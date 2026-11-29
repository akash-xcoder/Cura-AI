import { useRef, useState } from 'react';
import { Pill, Plus, Trash2, Smartphone } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { Modal, Avatar, Btn, Select } from '../components/ui';
import { fullName, patientLine } from '../lib/utils';
import { patientMeds, COMMON_MEDICINES, DOSE_TIMES } from '../lib/medicines';
import './medicines.css';

// Doctor assigns or removes a patient's medicines. Every change is dispatched to the shared store (synced to
// Supabase) and shows up in the "Your medicines" panel of the patient app.
export default function MedicinesEditor({ id, onClose }) {
  const { state, dispatch, notify } = useApp();
  const p = state.patients.find((x) => x.id === id);
  const [name, setName] = useState('');
  const [strength, setStrength] = useState('');
  const [time, setTime] = useState(DOSE_TIMES[0]);
  const listRef = useRef(null);
  if (!p) return null;

  const prescribed = Array.isArray(p.medicines);
  const meds = patientMeds(p); // until the doctor saves a list, this is the typical list for the condition
  const save = (list, note) => dispatch({ type: 'SET_MEDICINES', id: p.id, medicines: list, note });

  const add = (e) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    if (meds.some((m) => m.name.toLowerCase() === n.toLowerCase())) {
      notify(`${n} is already on the list`, 'red');
      return;
    }
    const dose = [strength.trim(), time.toLowerCase()].filter(Boolean).join(', ');
    save([...meds, { name: n, dose }], `${p.doctor} prescribed ${n}`);
    notify(`${n} added for ${p.firstName}`);
    setName('');
    setStrength('');
    // bring the new medicine into view at the bottom of the list
    requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }));
  };

  const remove = (m) => {
    save(meds.filter((x) => x !== m), `${p.doctor} stopped ${m.name}`);
    notify(`${m.name} removed`, 'blue');
  };

  return (
    <Modal open onClose={onClose} title="Medicines" width={560}>
      <div className="brief-head">
        <Avatar p={p} size={44} />
        <div>
          <b>{fullName(p)}</b>
          <small className="muted block">
            {patientLine(p, { gender: false })}
          </small>
        </div>
      </div>

      <p className="med-sync small muted">
        <Smartphone size={14} /> Changes show up straight away in {p.firstName}’s patient app.
      </p>

      {!prescribed && meds.length > 0 && (
        <p className="med-sync small muted">
          Not prescribed yet. Below is the typical list for {p.condition}; adding or removing a medicine saves it as {p.firstName}’s prescription.{' '}
          <Btn
            variant="ghost"
            size="sm"
            onClick={() => {
              save(meds, `${p.doctor} confirmed the medicines`);
              notify(`Medicines confirmed for ${p.firstName}`);
            }}
          >
            Confirm this list
          </Btn>
        </p>
      )}

      <ul className="med-list" ref={listRef}>
        {meds.length === 0 && <li className="med-empty">No medicines assigned yet. Add the first one below.</li>}
        {meds.map((m, i) => (
          <li key={`${m.name}-${i}`}>
            <span className="med-ico">
              <Pill size={16} />
            </span>
            <span className="med-text">
              <b>{m.name}</b>
              <small>{m.dose || 'No dose given'}</small>
            </span>
            <button className="med-remove" onClick={() => remove(m)} aria-label={`Remove ${m.name}`} title="Remove">
              <Trash2 size={15} />
            </button>
          </li>
        ))}
      </ul>

      <form className="med-form" onSubmit={add}>
        <label className="field med-name">
          <span>Medicine</span>
          <input list="med-suggestions" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Aspirin" autoComplete="off" />
          <datalist id="med-suggestions">
            {COMMON_MEDICINES.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </label>
        <label className="field med-strength">
          <span>Strength</span>
          <input value={strength} onChange={(e) => setStrength(e.target.value)} placeholder="e.g. 75 mg" autoComplete="off" />
        </label>
        <label className="field med-time">
          <span>When</span>
          <Select value={time} onChange={(e) => setTime(e.target.value)} aria-label="When to take it">
            {DOSE_TIMES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
        </label>
        <Btn variant="primary" type="submit" disabled={!name.trim()} className="med-add">
          <Plus size={16} /> Add
        </Btn>
      </form>
    </Modal>
  );
}
