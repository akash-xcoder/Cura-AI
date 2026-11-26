import * as React from "react"

import { cn } from "@/utils/cn"

// Pieces of the mebius charts kit that the Category Breakdown chart needs and the shared chart-ui files do not have:
// the kit's SettingsIcon, its wholePercents helper (src/lib/chart-format.ts), the dark tooltip's two lines
// (src/components/ui/chart-tooltip-lines.tsx) and a text pill for a badge that is a word, not a change.

type IconProps = React.ComponentPropsWithoutRef<"svg">

/** Untitled UI "settings-01" solid (Figma 16px): the kit's "Manage balance" glyph. Pass it as `action.icon`. */
function SettingsIcon(props: IconProps) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden data-slot="icon" {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M6.49499 14.3695L6.05998 13.4056C5.90499 13.0615 5.64323 12.7748 5.31236 12.5867C4.9813 12.3985 4.59832 12.3184 4.21822 12.3577L3.15385 12.4693C2.83704 12.5022 2.51737 12.4438 2.23351 12.3014C1.94965 12.1589 1.71377 11.9385 1.5544 11.6667C1.39498 11.395 1.31903 11.0835 1.33577 10.7701C1.3525 10.4567 1.4612 10.1548 1.64868 9.90104L2.27886 9.04793C2.5036 8.74343 2.62463 8.37658 2.62456 8.00008C2.62463 7.62358 2.5036 7.25674 2.27886 6.95223L1.64868 6.09912C1.4612 5.84537 1.3525 5.54347 1.33577 5.23004C1.31903 4.91662 1.39498 4.60514 1.5544 4.33341C1.71361 4.06152 1.94947 3.84097 2.23337 3.69851C2.51727 3.55606 2.83702 3.4978 3.15385 3.53082L4.22153 3.64245C4.60162 3.68178 4.98461 3.60164 5.31567 3.41349C5.64531 3.2248 5.90586 2.93814 6.05998 2.5946L6.49499 1.63067C6.62431 1.34374 6.83535 1.09994 7.10252 0.928841C7.36969 0.757742 7.68151 0.666697 8.00016 0.666748C8.31881 0.666697 8.63063 0.757742 8.8978 0.928841C9.16497 1.09994 9.37602 1.34374 9.50533 1.63067L9.94365 2.5946C10.0978 2.93814 10.3583 3.2248 10.688 3.41349C11.019 3.60164 11.402 3.68178 11.7821 3.64245L12.8465 3.53082C13.1633 3.4978 13.4831 3.55606 13.767 3.69851C14.0509 3.84097 14.2867 4.06152 14.4459 4.33341C14.6053 4.60514 14.6813 4.91662 14.6646 5.23004C14.6478 5.54347 14.5391 5.84537 14.3516 6.09912L13.7215 6.95223C13.4967 7.25674 13.3757 7.62358 13.3758 8.00008C13.3739 8.37761 13.4938 8.74598 13.7182 9.05201L14.3483 9.90512C14.5358 10.1589 14.6445 10.4608 14.6612 10.7742C14.678 11.0876 14.602 11.3991 14.4426 11.6708C14.2834 11.9427 14.0476 12.1633 13.7637 12.3057C13.4798 12.4482 13.16 12.5064 12.8432 12.4734L11.7788 12.3618C11.3987 12.3225 11.0157 12.4026 10.6847 12.5907C10.3557 12.7784 10.0952 13.0635 9.94034 13.4056L9.50533 14.3695C9.37602 14.6564 9.16497 14.9002 8.8978 15.0713C8.63063 15.2424 8.31881 15.3335 8.00016 15.3334C7.68151 15.3335 7.36969 15.2424 7.10252 15.0713C6.83535 14.9002 6.62431 14.6564 6.49499 14.3695ZM10.0002 8.00008C10.0002 9.10465 9.10473 10.0001 8.00016 10.0001C6.89559 10.0001 6.00016 9.10465 6.00016 8.00008C6.00016 6.89551 6.89559 6.00008 8.00016 6.00008C9.10473 6.00008 10.0002 6.89551 10.0002 8.00008Z"
      />
    </svg>
  )
}

/**
 * Whole percents that add up to 100 (largest remainder): [2, 1, 1] → [50, 25, 25], [1, 1, 1] → [34, 33, 33].
 * All zeros (or no positive sum) give zeros.
 */
function wholePercents(values: number[]) {
  const sum = values.reduce((total, value) => total + value, 0)
  if (!(sum > 0)) return values.map(() => 0)
  const exact = values.map((value) => (value / sum) * 100)
  const whole = exact.map(Math.floor)
  let left = 100 - whole.reduce((total, value) => total + value, 0)
  for (const { i } of exact.map((value, i) => ({ i, rest: value - whole[i] })).sort((a, b) => b.rest - a.rest)) {
    if (left-- <= 0) break
    whole[i]++
  }
  return whole
}

/**
 * The two lines of the kit's dark tooltip: a soft label (a name) over the white value. Lines only, no box; give the
 * value a ref to count it. Colours are the `.mc-cb-tip-*` rules of category-breakdown-chart.css.
 */
function ChartTooltipLines({ label, value, valueRef }: { label: React.ReactNode; value: React.ReactNode; valueRef?: React.Ref<HTMLSpanElement> }) {
  return (
    <>
      <span data-slot="chart-tooltip-label" className="mc-typo-label-02-regular mc-hug-w mc-cb-tip-label">
        {label}
      </span>
      <span ref={valueRef} data-slot="chart-tooltip-value" className="mc-typo-label-03-medium mc-hug-w mc-cb-tip-value">
        {value}
      </span>
    </>
  )
}

/** A badge that is text ("38% of calls"), not a change: the change badge's soft accent pill, without the arrow. */
function ChartTextBadge({ className, ...props }: React.ComponentPropsWithoutRef<"span">) {
  return (
    <span
      data-slot="chart-change-badge"
      data-direction="up"
      className={cn("mc-badge mc-typo-label-01-medium flex shrink-0 items-center rounded-full px-2.5 py-1.5", className)}
      {...props}
    />
  )
}

export { ChartTextBadge, ChartTooltipLines, SettingsIcon, wholePercents }
