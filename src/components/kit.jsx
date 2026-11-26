// Shared building blocks, ported from the attendance app's design kit so both
// products look the same: card surfaces, stat tiles, status pills, page headers,
// empty states and the AlignUI select.
import { Children, isValidElement } from 'react';
import { Inbox } from 'lucide-react';
import * as ASelect from '@/components/align/select';
import { cn } from '@/utils/cn';

export const cardSurface = 'kit-card rounded-lg bg-bg-white-0';

/** Plain surface: white, hairline ring, 8px radius. No padding. */
export function Card({ className, ...props }) {
  return <div className={cn(cardSurface, className)} {...props} />;
}

/**
 * Card with a header row (icon, title, description, actions) and a body.
 * `flush`: the body has no padding (tables, lists).
 */
export function SectionCard({ title, description, actions, icon, flush = false, className, bodyClassName, children }) {
  const hasHeader = Boolean(title || description || actions);
  return (
    <section className={cn(cardSurface, className)}>
      {hasHeader && (
        <div className="flex min-h-16 flex-wrap items-center gap-x-4 gap-y-3 border-b border-stroke-soft-200 px-4 py-3.5">
          <div className="flex min-w-0 flex-[1_1_180px] items-center gap-3">
            {icon && <div className="shrink-0">{icon}</div>}
            <div className="min-w-0">
              {title && <h2 className="text-[15px] font-semibold leading-6 tracking-[-0.01em] text-text-strong-950">{title}</h2>}
              {description && <div className="mt-0.5 text-paragraph-xs text-text-soft-400">{description}</div>}
            </div>
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children !== undefined && children !== null && <div className={cn(!flush && 'p-4 sm:p-5', bodyClassName)}>{children}</div>}
    </section>
  );
}

/** 36px lavender tile with a purple icon, for SectionCard's `icon` slot. */
export function SectionIcon({ icon: Icon, tone }) {
  return (
    <span aria-hidden="true" className={cn('kit-icon grid size-9 place-items-center rounded-lg', tone === 'red' && 'kit-icon-red')}>
      <Icon size={18} />
    </span>
  );
}

const chipTones = {
  neutral: 'bg-bg-weak-50 text-text-strong-950 ring-stroke-soft-200',
  success: 'bg-success-lighter text-green-700 ring-transparent',
  warning: 'bg-warning-lighter text-orange-700 ring-transparent',
  error: 'bg-error-lighter text-red-700 ring-transparent',
};

/** KPI tile: label + icon top-right, 26px value, sub-line with an optional chip. */
export function StatCard({ label, value, icon: Icon, tone = 'neutral', description, delta, onClick, className }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      onClick={onClick}
      className={cn(cardSurface, 'block w-full px-4 py-3.5 text-left sm:px-5 sm:py-4', onClick && 'kit-card-link', className)}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 text-[12.5px] font-medium leading-4 text-text-sub-600 sm:truncate">{label}</div>
        {Icon && <Icon aria-hidden="true" size={16} className="shrink-0 text-primary-base" />}
      </div>
      <div className="mt-2 text-[26px] font-semibold leading-8 tracking-[-0.02em] text-text-strong-950 tabular-nums">{value}</div>
      {(description || delta !== undefined) && (
        <div className="mt-1.5 flex min-w-0 items-center gap-1.5 text-[12px] leading-4 text-text-soft-400">
          {delta !== undefined && (
            <span className={cn('inline-flex h-[18px] shrink-0 items-center rounded px-1.5 text-[11px] font-medium tabular-nums ring-1 ring-inset', chipTones[tone])}>
              {delta}
            </span>
          )}
          {description && <span className="min-w-0 sm:truncate">{description}</span>}
        </div>
      )}
    </Tag>
  );
}

const toneClass = {
  success: 'bg-success-lighter text-green-700',
  warning: 'bg-warning-lighter text-orange-700',
  error: 'bg-error-lighter text-red-700',
  information: 'bg-information-lighter text-blue-700',
  brand: 'kit-tone-brand',
  neutral: 'bg-bg-weak-50 text-text-sub-600 ring-1 ring-inset ring-stroke-soft-200',
};

/** Status pill: "● Label". */
export function ToneBadge({ tone = 'neutral', children, className, dot = true }) {
  return (
    <span
      className={cn(
        'inline-flex h-[22px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[5px] px-2 text-[12px] font-medium leading-none',
        toneClass[tone] || toneClass.neutral,
        className,
      )}
    >
      {dot && <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />}
      {children}
    </span>
  );
}

/** Page title block: title + optional chip, description, actions on the right. */
export function PageHeader({ title, description, actions, badge, className }) {
  return (
    <header className={cn('flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between', className)}>
      <div className="min-w-0">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
          <h1 className="kit-title">{title}</h1>
          {badge}
        </div>
        {description && <div className="mt-1 text-paragraph-sm text-text-sub-600">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2 sm:shrink-0">{actions}</div>}
    </header>
  );
}

/** Friendly placeholder for empty lists. */
export function EmptyState({ icon: Icon = Inbox, title, description, action, className }) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-10 text-center', className)}>
      <span aria-hidden="true" className="grid size-10 place-items-center rounded-lg bg-bg-weak-50 text-text-soft-400 ring-1 ring-inset ring-stroke-soft-200">
        <Icon size={20} />
      </span>
      <p className="mt-4 text-[15px] font-semibold leading-6 text-text-strong-950">{title}</p>
      {description && <div className="mt-1 max-w-sm text-paragraph-sm text-text-sub-600">{description}</div>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

const NONE = '__none__'; // Radix Select cannot hold an empty-string value

/**
 * AlignUI select that keeps the native <select> contract, so it drops into
 * existing forms: pass <option> children and read `e.target.value` in onChange.
 */
export function Select({ value, onChange, children, className, disabled, size = 'xsmall', 'aria-label': ariaLabel }) {
  const options = Children.toArray(children)
    .filter(isValidElement)
    .map((o) => ({ value: String(o.props.value ?? Children.toArray(o.props.children).join('')), label: o.props.children }));
  const toRadix = (v) => (String(v) === '' ? NONE : String(v));
  return (
    <ASelect.Root value={toRadix(value)} onValueChange={(v) => onChange({ target: { value: v === NONE ? '' : v } })} size={size} disabled={disabled}>
      <ASelect.Trigger className={className} aria-label={ariaLabel}>
        <ASelect.Value />
      </ASelect.Trigger>
      <ASelect.Content>
        {options.map((o) => (
          <ASelect.Item key={o.value} value={toRadix(o.value)}>
            {o.label}
          </ASelect.Item>
        ))}
      </ASelect.Content>
    </ASelect.Root>
  );
}
