import { useEffect, useState } from 'react';
import { Phone, MapPin, Droplet, MessageCircle, PhoneCall, FlaskConical, Gauge, Pencil, Check, Plus } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { useCare } from './CareTeam';
import { Drawer, Avatar, RiskBadge, GapTag, StatusPill, WhatsAppPill, CallPill, Btn, Select } from '../components/ui';
import { allDoctors } from '../lib/doctors';
import CallRecording from '../components/CallRecording';
import PatientLoginFields, { LoginShareCard } from './PatientLoginFields';
import { createPatientLogin, EMAIL_RE } from '../lib/patientAccount';
import { riskScore } from '../lib/risk';
import { fullName, fmtDate, fmtLongDate, daysOverdue, todayISO, patientLine, addressLine } from '../lib/utils';

const TABS = ['Timeline', 'WhatsApp', 'AI call', 'Notes'];

export default function PatientDrawer({ id, onClose }) {
  const { state, dispatch, notify } = useApp();
  const care = useCare();
  const [tab, setTab] = useState('Timeline');
  const [note, setNote] = useState('');
  const [editing, setEditing] = useState(false);
  // Switching to another patient closes the editor and clears the half-typed note
  useEffect(() => {
    setEditing(false);
    setNote('');
  }, [id]);
  const p = state.patients.find((x) => x.id === id);
  if (!p) return null;
  const d = daysOverdue(p);
  const risk = riskScore(p);
  const notes = p.notes || [];

  const addNote = (e) => {
    e.preventDefault();
    if (!note.trim()) return;
    dispatch({ type: 'ADD_NOTE', id: p.id, text: note.trim(), author: state.settings.coordinator });
    notify('Note saved');
    setNote('');
  };

  return (
    <Drawer open={!!p} onClose={onClose} title={fullName(p)} onSwitch={care.openDetail}>
      <header className="drawer-head">
        <Avatar p={p} size={52} />
        <div>
          <h2>{fullName(p)}</h2>
          <p className="muted">
            {patientLine(p)}
          </p>
          <div className="pill-row">
            <RiskBadge risk={p.risk} />
            <GapTag gap={p.gapType} />
            <StatusPill status={p.status} />
          </div>
        </div>
      </header>

      {p.call?.redFlag && !p.reviewed && (
        <div className="banner banner-red">
          <b>Red flag escalated.</b> {p.call.summary} Waiting for {p.doctor} to review.
        </div>
      )}

      <div className="drawer-actions">
        <Btn variant="wa" onClick={() => care.openWhatsApp(p.id)}>
          <MessageCircle size={16} /> Send WhatsApp
        </Btn>
        <Btn variant="primary" disabled={p.status !== 'Overdue'} onClick={() => care.openCall(p.id)} title={p.status === 'Overdue' ? '' : 'AI calls are for overdue patients'}>
          <PhoneCall size={16} /> Trigger AI call
        </Btn>
        <Btn variant="ghost" onClick={() => setEditing((o) => !o)} aria-expanded={editing}>
          <Pencil size={16} /> {editing ? 'Close editor' : 'Edit details'}
        </Btn>
      </div>

      {editing && <EditDetails p={p} onDone={() => setEditing(false)} />}

      <PatientLogin p={p} />

      <section className="risk-panel" aria-label="AI risk score">
        <div className="risk-top">
          <span className="risk-title">
            <Gauge size={15} /> AI risk score
          </span>
          <b className={`risk-num risk-${risk.band}`}>
            {risk.score}
            <small>/100</small>
          </b>
        </div>
        <div className="risk-bar">
          <i className={`risk-${risk.band}`} style={{ width: `${risk.score}%` }} />
        </div>
        <ul className="risk-factors">
          {risk.factors.map((f) => (
            <li key={f.label}>
              {f.label}
              <b className={f.points < 0 ? 'text-green' : ''}>
                {f.points > 0 ? '+' : ''}
                {f.points}
              </b>
            </li>
          ))}
        </ul>
      </section>

      <div className="edit-row">
        <label className="field">
          <span>Clinical risk level</span>
          <Select
            value={p.risk}
            onChange={(e) => {
              dispatch({ type: 'UPDATE_PATIENT', id: p.id, patch: { risk: e.target.value } });
              notify(`Risk level set to ${e.target.value}`, 'blue');
            }}
          >
            {['High', 'Moderate', 'Low'].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </Select>
        </label>
        <label className="field">
          <span>Assigned doctor</span>
          <Select
            value={p.doctor}
            onChange={(e) => {
              dispatch({ type: 'UPDATE_PATIENT', id: p.id, patch: { doctor: e.target.value } });
              notify(`Reassigned to ${e.target.value}`, 'blue');
            }}
          >
            {allDoctors(state).map((doc) => (
              <option key={doc.name}>{doc.name}</option>
            ))}
          </Select>
        </label>
      </div>

      <dl className="facts">
        <div>
          <dt>Due date</dt>
          <dd>
            {fmtLongDate(p.dueDate)}
            {d > 0 && p.status === 'Overdue' && <span className="text-red"> ({d}d overdue)</span>}
          </dd>
        </div>
        <div>
          <dt>
            <Phone size={13} /> WhatsApp
          </dt>
          <dd>{p.phone}</dd>
        </div>
        <div>
          <dt>Emergency</dt>
          <dd>{p.emergency}</dd>
        </div>
        <div>
          <dt>
            <Droplet size={13} /> Blood group
          </dt>
          <dd>{p.bloodGroup || "Not given"}</dd>
        </div>
        <div>
          <dt>
            <MapPin size={13} /> Address
          </dt>
          <dd>
            {addressLine(p)}
          </dd>
        </div>
        <div>
          <dt>Last visit</dt>
          <dd>{fmtLongDate(p.lastVisit)}</dd>
        </div>
        {p.remarks && (
          <div>
            <dt>Remarks</dt>
            <dd>{p.remarks}</dd>
          </div>
        )}
      </dl>

      {p.pendingLab && (
        <div className={`lab-box ${p.labUploaded ? 'lab-done' : ''}`}>
          <FlaskConical size={18} />
          <div>
            <b>{p.pendingLab}</b>
            <small className="muted block">{p.labUploaded ? `Report uploaded (${p.labFile}) ${p.reviewed ? 'and reviewed' : '— awaiting doctor review'}` : `Pending since ${fmtDate(p.dueDate)}`}</small>
          </div>
        </div>
      )}

      <div className="seg" role="tablist">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
            {t}
            {t === 'Notes' && notes.length > 0 && ` (${notes.length})`}
          </button>
        ))}
      </div>

      {tab === 'Notes' && (
        <div>
          <form className="note-form" onSubmit={addNote}>
            <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note for the care team, e.g. prefers calls after 6 pm" aria-label="New note" />
            <Btn type="submit" variant="primary" disabled={!note.trim()}>
              Save note
            </Btn>
          </form>
          {notes.length === 0 ? (
            <p className="muted small">No notes yet.</p>
          ) : (
            <ul className="notes">
              {notes.map((n) => (
                <li key={n.id}>
                  <p>{n.text}</p>
                  <small className="muted">
                    {n.author}, {n.at}
                  </small>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === 'Timeline' && (
        <ol className="timeline">
          {[...p.timeline].reverse().map((e, i) => (
            <li key={i} className={`tl-${e.kind}`}>
              <span className="tl-dot" />
              <div>
                <b>{e.text}</b>
                <small className="muted block">{fmtLongDate(e.date)}</small>
              </div>
            </li>
          ))}
        </ol>
      )}

      {tab === 'WhatsApp' && (
        <div>
          <p className="small">
            Status: <WhatsAppPill status={p.whatsapp.status} />
          </p>
          {p.whatsapp.log.length === 0 ? (
            <p className="muted">No messages yet. Send a WhatsApp reminder to start the conversation.</p>
          ) : (
            <div className="wa-thread compact">
              {p.whatsapp.log.map((m, i) => (
                <div key={i} className={`wa-bubble ${m.from === 'clinic' ? 'out' : 'in'}`}>
                  <p>{m.text}</p>
                  <small>{m.time}</small>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'AI call' && (
        <div>
          {!p.call ? (
            <p className="muted">No AI call yet. Trigger one from here, or book a visit: the AI calls 2 minutes before it.</p>
          ) : (
            <>
              <div className="extract">
                <div>
                  <span>Call outcome</span>
                  <CallPill call={p.call} />
                </div>
                <div>
                  <span>Drop-off reason</span>
                  <b>{p.call.reason}</b>
                </div>
                <div>
                  <span>Red flag detected</span>
                  <b className={p.call.redFlag ? 'text-red' : 'text-green'}>{p.call.redFlag ? 'Yes' : 'No'}</b>
                </div>
                <div>
                  <span>Preferred reschedule date</span>
                  <b>{p.call.preferredDate ? fmtLongDate(p.call.preferredDate) : 'Not given'}</b>
                </div>
              </div>
              <p className="small muted">
                Called {fmtLongDate(p.call.at)}. {p.call.summary}
              </p>
              <CallRecording call={p.call} patientName={p.firstName} />
            </>
          )}
        </div>
      )}
    </Drawer>
  );
}

const GAPS = ['Missed Appointment', 'Pending Lab', 'Overdue Follow-up'];
const BLOOD = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
const FIELDS = ['firstName', 'lastName', 'gender', 'age', 'bloodGroup', 'phone', 'emergency', 'condition', 'gapType', 'dueDate', 'pendingLab', 'remarks', 'city', 'area', 'pin'];
const blank = (v) => (v === '—' || v == null ? '' : String(v)); // '—' is the "not given" placeholder

// Inline form for the patient's personal, clinical and address details
function EditDetails({ p, onDone }) {
  const { dispatch, notify } = useApp();
  const [f, setF] = useState(() => Object.fromEntries(FIELDS.map((k) => [k, blank(p[k])])));
  const [errors, setErrors] = useState({});
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const save = (e) => {
    e.preventDefault();
    const err = {};
    if (!f.firstName.trim()) err.firstName = 'Enter a first name';
    if (f.phone.trim() && f.phone.replace(/\D/g, '').length < 10) err.phone = 'Enter a valid phone number';
    if (!f.condition.trim()) err.condition = 'Enter the condition or diagnosis';
    if (!f.dueDate) err.dueDate = 'Pick a due date';
    if (f.gapType === 'Pending Lab' && !f.pendingLab.trim()) err.pendingLab = 'Name the pending test';
    if (f.pin.trim() && !/^\d{6}$/.test(f.pin.trim())) err.pin = 'Pin code is 6 digits';
    if (f.age !== '' && !(Number(f.age) >= 0 && Number(f.age) <= 120)) err.age = 'Age is 0 to 120';
    setErrors(err);
    if (Object.keys(err).length) return;
    const t = (k) => f[k].trim();
    dispatch({
      type: 'EDIT_PATIENT',
      id: p.id,
      patch: {
        firstName: t('firstName'),
        lastName: t('lastName'),
        gender: f.gender,
        age: f.age === '' ? '' : Number(f.age),
        bloodGroup: f.bloodGroup,
        phone: t('phone') || '—',
        emergency: t('emergency') || '—',
        condition: t('condition'),
        gapType: f.gapType,
        dueDate: f.dueDate,
        pendingLab: t('pendingLab'),
        remarks: t('remarks'),
        city: t('city') || '—',
        area: t('area') || '—',
        pin: t('pin'),
      },
    });
    notify(`Details saved for ${t('firstName')}`);
    onDone();
  };

  const field = (k, label, input, wide) => (
    <label className={`field ${wide ? 'wide' : ''}`}>
      <span>{label}</span>
      {input}
      {errors[k] && <small className="field-err">{errors[k]}</small>}
    </label>
  );

  return (
    <form className="edit-details" onSubmit={save} noValidate aria-label="Edit patient details">
      <div className="form-grid">
        {field('firstName', 'First name', <input value={f.firstName} onChange={set('firstName')} />)}
        {field('lastName', 'Last name', <input value={f.lastName} onChange={set('lastName')} />)}
        {field('gender', 'Gender', (
          <Select value={f.gender} onChange={set('gender')}>
            {!['Female', 'Male', 'Other'].includes(f.gender) && <option value="">Not given</option>}
            <option>Female</option>
            <option>Male</option>
            <option>Other</option>
          </Select>
        ))}
        {field('age', 'Age', <input type="number" min="0" max="120" value={f.age} onChange={set('age')} />)}
        {field('bloodGroup', 'Blood group', (
          <Select value={f.bloodGroup} onChange={set('bloodGroup')}>
            {!BLOOD.includes(f.bloodGroup) && <option value="">Not given</option>}
            {BLOOD.map((b) => <option key={b}>{b}</option>)}
          </Select>
        ))}
        {field('phone', 'WhatsApp number', <input type="tel" value={f.phone} onChange={set('phone')} placeholder="+91 98765 43210" />)}
        {field('emergency', 'Emergency number', <input type="tel" value={f.emergency} onChange={set('emergency')} />)}
        {field('condition', 'Condition / diagnosis', <input value={f.condition} onChange={set('condition')} />)}
        {field('gapType', 'Care gap', (
          <Select value={f.gapType} onChange={set('gapType')}>
            {GAPS.map((g) => <option key={g}>{g}</option>)}
          </Select>
        ))}
        {field('dueDate', 'Due date', (
          <>
            <input type="date" value={f.dueDate} onChange={set('dueDate')} />
            {f.dueDate && f.dueDate < todayISO() && (p.status === 'Due' || p.status === 'Overdue') && <small className="muted">Past date: the patient becomes overdue.</small>}
          </>
        ))}
        {field('pendingLab', `Pending lab${f.gapType === 'Pending Lab' ? '' : ' (optional)'}`, <input value={f.pendingLab} onChange={set('pendingLab')} placeholder="HbA1c" />)}
        {field('city', 'City', <input value={f.city} onChange={set('city')} />)}
        {field('area', 'Area', <input value={f.area} onChange={set('area')} />)}
        {field('pin', 'Pin code', <input inputMode="numeric" maxLength={6} value={f.pin} onChange={set('pin')} />)}
        {field('remarks', 'Remarks', <textarea rows={2} value={f.remarks} onChange={set('remarks')} />, true)}
      </div>
      <div className="form-actions">
        <Btn type="button" variant="ghost" onClick={onDone}>Cancel</Btn>
        <Btn type="submit" variant="primary">Save details</Btn>
      </div>
    </form>
  );
}

// The patient's own sign-in: shows the linked email, or lets the care team create one
function PatientLogin({ p }) {
  const { dispatch, notify } = useApp();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState(p.email || '');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [shared, setShared] = useState(null); // details to hand over, right after creating

  if (shared) return <LoginShareCard {...shared} onDone={() => setShared(null)} />;
  if (p.userId) {
    return (
      <p className="pl-linked">
        <Check size={15} /> Patient login: <b>{p.email || 'linked'}</b>. They can sign in and see their own dashboard.
      </p>
    );
  }
  if (!open) {
    return (
      <button type="button" className="pl-open" onClick={() => setOpen(true)}>
        <Plus size={15} /> Create a login for {p.firstName}
      </button>
    );
  }
  const create = async () => {
    const e = {};
    if (!EMAIL_RE.test(email.trim())) e.email = "Enter the patient's email";
    if (password.length < 8) e.password = 'At least 8 characters';
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const addr = email.trim().toLowerCase();
      const r = await createPatientLogin(p.id, addr, password);
      dispatch({ type: 'LINK_PATIENT_ACCOUNT', id: p.id, userId: r.userId, email: addr });
      notify(`Login created for ${p.firstName}`);
      setShared({ name: p.firstName, email: addr, password, phone: p.phone });
      setOpen(false);
    } catch (err) {
      setErrors({ email: err.message });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="pl-box">
      <b className="pl-title">Patient login</b>
      <PatientLoginFields email={email} password={password} onEmail={setEmail} onPassword={setPassword} errors={errors} />
      <div className="form-actions">
        <Btn type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Btn>
        <Btn type="button" variant="primary" disabled={busy} onClick={create}>{busy ? 'Creating…' : 'Create login'}</Btn>
      </div>
    </div>
  );
}
