import { useMemo, useState } from 'react';
import { Search, MessageCircle, PhoneCall, Eye, UserPlus, Download, ArrowUp, ArrowDown, ChevronsUpDown, Check, X } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { useCare } from './CareTeam';
import { Avatar, RiskBadge, GapTag, WhatsAppPill, CallPill, StatusPill, Empty, Btn, Select } from '../components/ui';
import { allDoctors } from '../lib/doctors';
import { riskScore } from '../lib/risk';
import { fullName, daysOverdue, fmtDate, todayISO } from '../lib/utils';

const FILTERS = {
  All: () => true,
  Overdue: (p) => p.status === 'Overdue',
  'Missed Appointments': (p) => p.gapType === 'Missed Appointment',
  'Pending Labs': (p) => p.gapType === 'Pending Lab',
  'Overdue Follow-ups': (p) => p.gapType === 'Overdue Follow-up',
  'High Risk': (p) => p.risk === 'High',
  'Red-Flag Alerts': (p) => p.call?.redFlag,
};

const CLOSED = ['Confirmed', 'Returned', 'Resolved'];

const SORTS = {
  name: (a, b) => fullName(a).localeCompare(fullName(b)),
  risk: (a, b) => a.score - b.score,
  due: (a, b) => daysOverdue(a) - daysOverdue(b),
};

// Spreadsheet-safe CSV: quotes escaped, and cells that would run as a formula are neutralised
function csvCell(v) {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // Excel would treat these as formulas
  return `"${s.replace(/"/g, '""')}"`;
}

function downloadCsv(rows) {
  const head = ['Name', 'Age', 'Gender', 'Condition', 'Doctor', 'Care gap', 'Risk', 'Risk score', 'Status', 'Due date', 'Days overdue', 'WhatsApp', 'AI call outcome', 'Drop-off reason', 'Phone', 'City'];
  const lines = rows.map((p) =>
    [fullName(p), p.age, p.gender, p.condition, p.doctor, p.gapType, p.risk, p.score, p.status, p.dueDate, Math.max(daysOverdue(p), 0), p.whatsapp.status, p.call?.outcome || 'Not called', p.call?.reason || '', p.phone, p.city]
      .map(csvCell)
      .join(','),
  );
  const blob = new Blob([[head.map(csvCell).join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `cura-patients-${todayISO()}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default function Directory() {
  const { state, dispatch, notify } = useApp();
  const care = useCare();
  const [q, setQ] = useState('');
  const [doctor, setDoctor] = useState('');
  const [sort, setSort] = useState({ key: 'due', dir: 'desc' });
  const [picked, setPicked] = useState(() => new Set());
  const filter = care.dirFilter in FILTERS ? care.dirFilter : 'All';

  const scored = useMemo(() => state.patients.map((p) => ({ ...p, score: riskScore(p).score })), [state.patients]);

  const term = q.trim().toLowerCase();
  const rows = scored
    .filter(FILTERS[filter])
    .filter((p) => !doctor || p.doctor === doctor)
    .filter((p) => !term || `${fullName(p)} ${p.condition} ${p.doctor} ${p.phone} ${p.city}`.toLowerCase().includes(term))
    .sort((a, b) => {
      // On the default view, patients already back in care sink to the bottom
      if (sort.key === 'due') {
        const closed = Number(CLOSED.includes(a.status)) - Number(CLOSED.includes(b.status));
        if (closed) return closed;
      }
      return SORTS[sort.key](a, b) * (sort.dir === 'asc' ? 1 : -1);
    });

  const selected = rows.filter((p) => picked.has(p.id));
  const allPicked = rows.length > 0 && selected.length === rows.length;

  const toggle = (id) =>
    setPicked((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  const toggleAll = () => setPicked(allPicked ? new Set() : new Set(rows.map((p) => p.id)));

  const sortBy = (key) => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'name' ? 'asc' : 'desc' }));

  const bulkSend = () => {
    const targets = selected.filter((p) => !CLOSED.includes(p.status));
    targets.forEach((p) => dispatch({ type: 'SEND_WHATSAPP', id: p.id }));
    const skipped = selected.length - targets.length;
    notify(`${targets.length} WhatsApp reminder${targets.length === 1 ? '' : 's'} sent${skipped ? `, ${skipped} already back in care skipped` : ''}`);
    setPicked(new Set());
  };

  const SortHead = ({ id, children }) => {
    const on = sort.key === id;
    const Icon = !on ? ChevronsUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown;
    return (
      <th aria-sort={on ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
        <button className={`th-sort ${on ? 'on' : ''}`} onClick={() => sortBy(id)}>
          {children} <Icon size={13} />
        </button>
      </th>
    );
  };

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
        <div className="tabs" role="tablist">
          {Object.keys(FILTERS).map((f) => {
            const n = state.patients.filter(FILTERS[f]).length;
            return (
              <button key={f} role="tab" aria-selected={filter === f} className={filter === f ? 'active' : ''} onClick={() => care.setDirFilter(f)}>
                {f} <span>{n}</span>
              </button>
            );
          })}
        </div>

        {selected.length === 0 ? (
          <div className="toolbar toolbar-row">
            <label className="search">
              <Search size={16} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, condition, doctor, city" aria-label="Search patients" />
            </label>
            <Select className="w-[190px]" value={doctor} onChange={(e) => setDoctor(e.target.value)} aria-label="Filter by doctor">
              <option value="">All doctors</option>
              {allDoctors(state).map((d) => (
                <option key={d.name}>{d.name}</option>
              ))}
            </Select>
            <span className="toolbar-gap" />
            <Btn variant="ghost" disabled={rows.length === 0} onClick={() => downloadCsv(rows)}>
              <Download size={15} /> Export CSV
            </Btn>
          </div>
        ) : (
          <div className="toolbar toolbar-row bulk-bar">
            <b>
              {selected.length} selected
            </b>
            <Btn variant="wa" onClick={bulkSend}>
              <MessageCircle size={15} /> Send WhatsApp reminders
            </Btn>
            <Btn variant="ghost" onClick={() => downloadCsv(selected)}>
              <Download size={15} /> Export selected
            </Btn>
            <span className="toolbar-gap" />
            <Btn variant="ghost" onClick={() => setPicked(new Set())}>
              <X size={15} /> Clear
            </Btn>
          </div>
        )}

        <div className="table-scroll">
          <table className="ptable">
            <thead>
              <tr>
                <th className="th-check">
                  <button className={`task-check ${allPicked ? 'on' : ''}`} role="checkbox" aria-checked={allPicked} aria-label="Select all patients in this list" onClick={toggleAll}>
                    {allPicked && <Check size={13} strokeWidth={3} />}
                  </button>
                </th>
                <SortHead id="name">Patient</SortHead>
                <th>Care gap</th>
                <SortHead id="risk">Risk</SortHead>
                <SortHead id="due">Due / overdue</SortHead>
                <th>WhatsApp</th>
                <th>AI call</th>
                <th>Drop-off reason</th>
                <th className="th-actions">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const d = daysOverdue(p);
                const closed = CLOSED.includes(p.status);
                const on = picked.has(p.id);
                return (
                  <tr
                    key={p.id}
                    data-open-patient={p.id}
                    className={`row-open ${p.call?.redFlag && !p.reviewed ? 'row-flag' : ''} ${on ? 'row-picked' : ''}`}
                    // Clicking anywhere on the row opens the patient, except on its own buttons and checkbox
                    onClick={(e) => {
                      if (e.target.closest('button, a, input, select, textarea, label')) return;
                      care.openDetail(p.id);
                    }}
                  >
                    <td className="th-check">
                      <button className={`task-check ${on ? 'on' : ''}`} role="checkbox" aria-checked={on} aria-label={`Select ${fullName(p)}`} onClick={() => toggle(p.id)}>
                        {on && <Check size={13} strokeWidth={3} />}
                      </button>
                    </td>
                    <td>
                      <button className="who" onClick={() => care.openDetail(p.id)}>
                        <Avatar p={p} size={28} />
                        <span>
                          <b>{fullName(p)}</b>
                          <small className="muted">
                            {[p.condition, `${p.age || ''}${p.gender?.[0] || ''}`].filter(Boolean).join(', ')}
                          </small>
                        </span>
                      </button>
                    </td>
                    <td>
                      <GapTag gap={p.gapType} />
                      {p.pendingLab && <small className="muted block">{p.pendingLab}</small>}
                    </td>
                    <td>
                      <span className="risk-cell">
                        <RiskBadge risk={p.risk} />
                        <span className="risk-score" title="AI risk score out of 100">
                          {p.score}
                        </span>
                      </span>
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
                      <WhatsAppPill status={p.whatsapp.status} plain />
                    </td>
                    <td>
                      <CallPill call={p.call} plain />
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

        <footer className="table-foot">
          <span>
            Showing {rows.length} of {state.patients.length} patients
          </span>
          <span>Risk score is out of 100. Open a patient to see what drives it.</span>
        </footer>
      </div>
    </div>
  );
}
