import { forwardRef, useRef } from 'react';
import { X, CheckCircle2, AlertTriangle, Info } from 'lucide-react';
import * as AButton from '@/components/align/button';
import * as AModal from '@/components/align/modal';
import * as ADrawer from '@/components/align/drawer';
import { cn } from '@/utils/cn';
import { ToneBadge } from './kit';
import { useApp } from '../store/AppContext';
import { initials } from '../lib/utils';

export { Select } from './kit';

/* ---- AlignUI-backed primitives ---- */
// App tone -> design-kit tone
const TONE = { red: 'error', amber: 'warning', blue: 'information', green: 'success', slate: 'neutral', purple: 'brand' };
// Status pill ("● Label"). Pass dot={false} for counts and other non-status chips.
export function Pill({ tone = 'slate', dot = true, children }) {
  return (
    <ToneBadge tone={TONE[tone] || 'neutral'} dot={dot}>
      {children}
    </ToneBadge>
  );
}

// Status wording used across tables: neutral states stay plain text so the
// coloured ones stand out. `plain` drops the tint and keeps only a dot.
function Status({ tone, plain, children }) {
  if (!tone || tone === 'slate') return <span className="pill-muted">{children}</span>;
  if (plain) return <span className={`dot-text dot-${tone}`}>{children}</span>;
  return <Pill tone={tone}>{children}</Pill>;
}

// Legacy .btn variants -> AlignUI Button variant/mode
const BTN = {
  primary: ['primary', 'filled'],
  dark: ['neutral', 'filled'],
  ghost: ['neutral', 'stroke'],
  'outline-green': ['neutral', 'stroke', 'text-success-base'],
  'outline-blue': ['primary', 'stroke'],
  'outline-amber': ['neutral', 'stroke', 'text-warning-base'],
  'outline-red': ['error', 'stroke'],
  wa: ['neutral', 'stroke', 'text-[#128c4a]'],
  amber: ['primary', 'filled', '!bg-warning-base hover:!bg-warning-dark'],
};
export const Btn = forwardRef(function Btn({ variant = 'ghost', size = 'medium', block, className, ...rest }, ref) {
  const [v, m, extra] = BTN[variant] || BTN.ghost;
  return (
    <AButton.Root
      ref={ref}
      variant={v}
      mode={m}
      size={size === 'sm' ? 'xxsmall' : 'xsmall'}
      className={cn('rounded-md', block && 'mt-3 w-full', extra, className)}
      {...rest}
    />
  );
});

const RISK_TONE = { High: 'red', Moderate: 'amber', Low: 'green' };
export function RiskBadge({ risk }) {
  return <Status tone={RISK_TONE[risk]}>{risk} risk</Status>;
}

const STATUS_TONE = {
  Overdue: 'red',
  Due: 'amber',
  Confirmed: 'green',
  Rescheduled: 'blue',
  Returned: 'green',
  Resolved: 'green',
  Scheduled: 'blue',
  Completed: 'green',
  Missed: 'red',
  Cancelled: 'slate',
};
export function StatusPill({ status }) {
  return <Status tone={STATUS_TONE[status]}>{status === 'Returned' ? 'Returned to care' : status}</Status>;
}

const WA_TONE = { 'Not sent': 'slate', Sent: 'amber', 'No reply': 'red', Confirmed: 'green', 'Reschedule requested': 'blue', 'Report received': 'green' };
export function WhatsAppPill({ status, plain }) {
  return (
    <Status tone={WA_TONE[status]} plain={plain}>
      {status}
    </Status>
  );
}

const OUTCOME_TONE = { 'Agreed to visit': 'green', 'Remind to call': 'blue', 'Drop-off reason logged': 'amber', 'Red flag escalated': 'red' };
export function CallPill({ call, plain }) {
  if (!call) return <Status>Not called</Status>;
  return (
    <Status tone={OUTCOME_TONE[call.outcome]} plain={plain}>
      {call.outcome}
    </Status>
  );
}
export function OutcomePill({ outcome, count }) {
  return (
    <Pill tone={OUTCOME_TONE[outcome]}>
      {outcome}
      {count != null && <b className="ml-0.5 font-semibold">{count}</b>}
    </Pill>
  );
}

const GAP_ICON = { 'Missed Appointment': 'gap-appt', 'Pending Lab': 'gap-lab', 'Overdue Follow-up': 'gap-fu' };
export function GapTag({ gap }) {
  return <span className={`gap-tag ${GAP_ICON[gap]}`}>{gap}</span>;
}

export function Avatar({ p, size = 36 }) {
  const hue = (p.id.charCodeAt(p.id.length - 1) * 47) % 360;
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.38, background: `hsl(${hue} 45% 92%)`, color: `hsl(${hue} 45% 30%)` }}>
      {initials(p)}
    </span>
  );
}

export function Modal({ open, onClose, title, children, width = 560, footer }) {
  return (
    <AModal.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <AModal.Content style={{ maxWidth: width }} className="flex max-h-[calc(100vh-40px)] flex-col" aria-describedby={undefined}>
        <AModal.Header title={title} />
        <AModal.Body className="overflow-auto">{children}</AModal.Body>
        {footer && <AModal.Footer>{footer}</AModal.Footer>}
      </AModal.Content>
    </AModal.Root>
  );
}

// onSwitch(id): a click on the page behind the drawer that lands on an element marked
// data-open-patient switches the drawer to that patient in one click instead of just closing it.
export function Drawer({ open, onClose, children, title, onSwitch }) {
  const switching = useRef(false);
  const onPointerDownOutside = (e) => {
    switching.current = false;
    if (!onSwitch) return;
    const { clientX: x, clientY: y } = e.detail.originalEvent;
    // Hit-test by position: the open dialog sets pointer-events: none on the page, so elementsFromPoint skips it
    const hit = [...document.querySelectorAll('[data-open-patient]')].find((el) => {
      const r = el.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    });
    if (!hit) return;
    e.preventDefault();
    switching.current = true;
    onSwitch(hit.dataset.openPatient);
  };
  return (
    <ADrawer.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <ADrawer.Content className="max-w-[560px]" aria-describedby={undefined} onPointerDownOutside={onPointerDownOutside}
        onOverlayClick={() => {
          // clicking another patient's row switches to them; any other click outside closes the drawer
          if (switching.current) switching.current = false;
          else onClose();
        }}
      >
        <ADrawer.Title className="sr-only">{title}</ADrawer.Title>
        <ADrawer.Close className="absolute right-4 top-4 z-10" asChild>
          <button className="icon-btn" aria-label="Close"><X size={16} /></button>
        </ADrawer.Close>
        <div className="drawer-inner">{children}</div>
      </ADrawer.Content>
    </ADrawer.Root>
  );
}

export function Toasts() {
  const { toasts } = useApp();
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.tone}`}>
          {t.tone === 'red' ? <AlertTriangle size={16} /> : t.tone === 'blue' ? <Info size={16} /> : <CheckCircle2 size={16} />}
          {t.text}
        </div>
      ))}
    </div>
  );
}

export function Empty({ children }) {
  return <div className="empty">{children}</div>;
}
