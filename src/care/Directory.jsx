import { useState } from 'react';
import { Search, MessageCircle, PhoneCall, Eye, UserPlus } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { useCare } from './CareTeam';
import { Avatar, RiskBadge, GapTag, WhatsAppPill, CallPill, StatusPill, Empty, Btn } from '../components/ui';
import { fullName, daysOverdue, fmtDate } from '../lib/utils';

const FILTERS = {
  All: () => true,
  'Missed Appointments': (p) => p.gapType === 'Missed Appointment',
  'Pending Labs': (p) => p.gapType === 'Pending Lab',
  'Overdue Follow-ups': (p) => p.gapType === 'Overdue Follow-up',
  'High Risk': (p) => p.risk === 'High',
  'Red-Flag Alerts': (p) => p.call?.redFlag,
};

const CLOSED = ['Confirmed', 'Returned', 'Resolved'];

export default function Directory() {
  const { state } = useApp();
  const care = useCare();
  const [q, setQ] = useState('');
  const filter = care.dirFilter in FILTERS ? care.dirFilter : 'All';

  const term = q.trim().toLowerCase();
  const rows = state.patients
    .filter(FILTERS[filter])
    .filter((p) => !term || `${fullName(p)} ${p.condition} ${p.doctor} ${p.phone} ${p.city}`.toLowerCase().includes(term))
    .sort((a, b) => Number(CLOSED.includes(a.status)) - Number(CLOSED.includes(b.status)) || daysOverdue(b) - daysOverdue(a));

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Patients & care gaps</h1>
          <p className="muted">Every patient with a missed appointment, pending investigation or overdue follow-up.</p>
        </div>
        <Btn variant="primary" onClick={() => care.goTo('register')}>
          <UserPlus size={16} /> Register patient
        </Btn>
      </header>

      <div className="card table-card">
        <div className="toolbar">
          <label className="search">
            <Search size={16} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, condition, doctor, city" aria-label="Search patients" />
          </label>
          <div className="filter-tabs" role="tablist">
            {Object.keys(FILTERS).map((f) => {
              const n = state.patients.filter(FILTERS[f]).length;
              return (
                <button key={f} role="tab" aria-selected={filter === f} className={filter === f ? 'active' : ''} onClick={() => care.setDirFilter(f)}>
                  {f} <span>{n}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="table-scroll">
          <table className="ptable">
            <thead>
              <tr>
                <th>Patient & condition</th>
                <th>Care gap</th>
                <th>Risk</th>
                <th>Due / overdue</th>
                <th>WhatsApp</th>
                <th>AI call</th>
                <th>Drop-off reason</th>
                <th className="th-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const d = daysOverdue(p);
                const closed = CLOSED.includes(p.status);
                return (
                  <tr key={p.id} className={p.call?.redFlag && !p.reviewed ? 'row-flag' : ''}>
                    <td>
                      <button className="who" onClick={() => care.openDetail(p.id)}>
                        <Avatar p={p} size={34} />
                        <span>
                          <b>{fullName(p)}</b>
                          <small className="muted">
                            {p.condition}, {p.age}
                            {p.gender[0]}
                          </small>
                        </span>
                      </button>
                    </td>
                    <td>
                      <GapTag gap={p.gapType} />
                      {p.pendingLab && <small className="muted block">{p.pendingLab}</small>}
                    </td>
                    <td>
                      <RiskBadge risk={p.risk} />
                    </td>
                    <td>
                      {closed || p.status === 'Rescheduled' ? (
                        <>
                          <StatusPill status={p.status} />
                          <small className="muted block">{fmtDate(p.dueDate)}</small>
                        </>
                      ) : d > 0 ? (
                        <>
                          <b className="text-red">{d} days overdue</b>
                          <small className="muted block">Due {fmtDate(p.dueDate)}</small>
                        </>
                      ) : (
                        <>
                          <b>{d === 0 ? 'Due today' : `Due in ${-d} day${d === -1 ? '' : 's'}`}</b>
                          <small className="muted block">{fmtDate(p.dueDate)}</small>
                        </>
                      )}
                    </td>
                    <td>
                      <WhatsAppPill status={p.whatsapp.status} />
                    </td>
                    <td>
                      <CallPill call={p.call} />
                    </td>
                    <td>{p.call ? <span className={p.call.redFlag ? 'text-red strong' : ''}>{p.call.reason}</span> : <span className="muted">—</span>}</td>
                    <td>
                      <div className="row-actions">
                        <button className="icon-btn icon-wa" title="Send WhatsApp" aria-label={`Send WhatsApp to ${fullName(p)}`} onClick={() => care.openWhatsApp(p.id)}>
                          <MessageCircle size={16} />
                        </button>
                        <button
                          className="icon-btn icon-call"
                          title={p.status === 'Overdue' ? 'Trigger AI call' : 'AI calls are for overdue patients'}
                          aria-label={`Trigger AI call to ${fullName(p)}`}
                          disabled={p.status !== 'Overdue'}
                          onClick={() => care.openCall(p.id)}
                        >
                          <PhoneCall size={16} />
                        </button>
                        <button className="icon-btn" title="View details" aria-label={`View ${fullName(p)}`} onClick={() => care.openDetail(p.id)}>
                          <Eye size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {rows.length === 0 && <Empty>No patients match. Try a different filter or clear the search.</Empty>}
        </div>
      </div>
    </div>
  );
}
