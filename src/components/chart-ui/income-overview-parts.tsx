import * as React from "react"

// Pieces of the mebius charts kit that the Income Overview chart needs and the shared chart-ui / lib files do not
// have: the "arrow-up-right" icon of its "See insight" button (src/components/ui/chart-icons.tsx) and the bar axis'
// round ticks (barTicks of src/lib/chart-series.ts).

type IconProps = React.ComponentPropsWithoutRef<"svg">

/** Untitled UI "arrow-up-right" (Figma 16px, 1.33px stroke). */
function ArrowUpRightIcon(props: IconProps) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.33333}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      data-slot="icon"
      {...props}
    >
      <path d="M4.66699 11.3334L11.3337 4.66675M11.3337 11.3334V4.66675H4.66699" />
    </svg>
  )
}

const BAR_TICK_STEPS = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]

/**
 * `count` evenly spaced round ticks from 0 that reach at least `max` (the kit's barTicks): 100000 → 0, 20K … 100K,
 * 120 → 0, 25 … 125. With `whole`, the step is never below 1, so a count axis up to 3 reads 0, 1, 2, 3 instead of
 * 0, 0.6, 1.2 ….
 */
function barTicks(max: number, count = 6, whole = false) {
  const intervals = Math.max(1, count - 1)
  if (!(max > 0)) return Array.from({ length: intervals + 1 }, (_, i) => i)
  const raw = max / intervals
  const power = 10 ** Math.floor(Math.log10(raw))
  let step = (BAR_TICK_STEPS.find((s) => s * power >= raw * (1 - 1e-9)) ?? 10) * power
  if (whole && step < 1) {
    const last = Math.ceil(max)
    return Array.from({ length: last + 1 }, (_, i) => i)
  }
  step = Number(step.toPrecision(12))
  return Array.from({ length: intervals + 1 }, (_, i) => Number((i * step).toPrecision(12)))
}

export { ArrowUpRightIcon, barTicks }
