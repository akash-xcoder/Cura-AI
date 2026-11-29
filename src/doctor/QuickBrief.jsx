import { useState } from 'react';
import { CheckCircle2, CalendarClock, Siren, Pill } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { Modal, Avatar, RiskBadge, GapTag, CallPill, Btn, Select } from '../components/ui';
import { fullName, fmtLongDate, fmtHour, addDays, todayISO, TIME_SLOTS, fmtDate } from '../lib/utils';
import ScheduleCall from './ScheduleCall';
import CallRecording from '../components/CallRecording';
import { useVisitCalls } from '../lib/visitCalls';

export default function QuickBrief({ id, onClose, onMedicines }) {
  const { state, dispatch, notify } = useApp();
  const { callForVisit } = useVisitCalls();
  const p = state.patients.find((x) => x.id === id);
  const [resched, setResched] = useState(false);
  const [date, setDate] = useState(addDays(todayISO(), 1));
  const [slot, setSlot] = useState(10);
  if (!p) return null;

  return (
    <Modal open onClose={onClose} title="Quick patient brief" width={480}>
      <div className="brief-head">
        <Avatar p={p} size={44} />
        <div>
          <b>{fullName(p)}</b>
          <small className="muted block">
            {p.age} yrs, {p.gender}, {p.condition}
          </small>
          <div className="pill-row">
            <RiskBadge risk={p.risk} />
            <GapTag gap={p.gapType} />
          </div>
        </div>
      </div>

      {p.call?.redFlag && !p.reviewed && (
        <div className="banner banner-red">
          <Siren size={16} /> {p.call.summary}
        </div>
      )}

      <dl className="facts">
        <div>
          <dt>Last AI call</dt>
          <dd>{p.call ? <CallPill call={p.call} /> : 'Not called yet'}</dd>
        </div>
        <div>
          <dt>Drop-off reason</dt>
          <dd>{p.call?.reason || '—'}</dd>
        </div>
        {p.call?.summary && (
          <div className="wide">
            <dt>Call summary</dt>
            <dd>{p.call.summary}</dd>
          </div>
        )}
        {p.pendingLab && (
          <div className="wide">
            <dt>Investigation</dt>
            <dd>
              {p.pendingLab}: {p.labUploaded ? `report uploaded (${p.labFile})` : 'not received'}
            </dd>
          </div>
        )}
        <div>
          <dt>Due</dt>
          <dd>{fmtLongDate(p.dueDate)}</dd>
        </div>
        <div>
          <dt>Phone</dt>
          <dd>{p.phone}</dd>
        </div>
      </dl>

      {p.call && (p.call.recordingUrl || p.call.transcript?.length > 0) && <CallRecording call={p.call} patientName={p.firstName} collapsible />}

      {!resched && <ScheduleCall p={p} />}

      {resched ? (
        <div className="resched">
          <label>
            New date
            <input type="date" value={date} min={todayISO()} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label>
            Time slot
            <Select value={slot} onChange={(e) => setSlot(Number(e.target.value))}>
              {TIME_SLOTS.map((s) => (
                <option key={s} value={s}>
                  {fmtHour(s)}
                </option>
              ))}
            </Select>
          </label>
          <div className="resched-actions">
            <Btn variant="ghost" onClick={() => setResched(false)}>
              Back
            </Btn>
            <Btn
              variant="primary"
              onClick={() => {
                dispatch({ type: 'RESCHEDULE', id, date, start: slot, source: p.doctor });
                dispatch({ type: 'MARK_REVIEWED', id });
                notify(`${p.firstName} booked for ${fmtDate(date)}, ${fmtHour(slot)}`, 'blue');
                callForVisit(id, date, slot);
                onClose();
              }}
            >
              Book visit
            </Btn>
          </div>
        </div>
      ) : (
        <div className="brief-actions">
          <Btn
            variant="outline-green"
            onClick={() => {
              dispatch({ type: 'MARK_REVIEWED', id });
              notify(`${p.firstName} marked reviewed`);
              onClose();
            }}
          >
            <CheckCircle2 size={16} /> Mark reviewed
          </Btn>
          {onMedicines && (
            <Btn variant="ghost" onClick={() => onMedicines(id)}>
              <Pill size={16} /> Medicines
            </Btn>
          )}
          <Btn variant="primary" onClick={() => setResched(true)}>
            <CalendarClock size={16} /> Reschedule
          </Btn>
        </div>
      )}
    </Modal>
  );
}
