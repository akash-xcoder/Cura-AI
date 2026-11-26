import * as React from "react"

import { cn } from "@/utils/cn"

// Pieces of the mebius charts kit that the Total Revenue chart needs and the shared chart-ui / lib files do not have:
// the info icon (kit chart-icons.tsx), the dark tooltip's two lines (kit chart-tooltip-lines.tsx) and three helpers
// of the kit's lib/chart-series.ts (barTicks, starPath, trianglePath). Colours are the `.mc-tr-*` rules of
// total-revenue-chart.css.

type IconProps = React.ComponentPropsWithoutRef<"svg">

/** Untitled UI "info-circle" (Figma 16px, 1.33px stroke). */
function InfoCircleLineIcon(props: IconProps) {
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
      <path d="M7.99967 10.6667V8.00004M7.99967 5.33337H8.00634M14.6663 8.00004C14.6663 11.6819 11.6816 14.6667 7.99967 14.6667C4.31778 14.6667 1.33301 11.6819 1.33301 8.00004C1.33301 4.31814 4.31778 1.33337 7.99967 1.33337C11.6816 1.33337 14.6663 4.31814 14.6663 8.00004Z" />
    </svg>
  )
}

type ChartTooltipLinesProps = {
  /** The first line: what the tooltip reads (a date, a name). */
  label: React.ReactNode
  /** The second line: the value. */
  value: React.ReactNode
  /** The value's span, to count it with useCountUp in the visible tooltip. */
  valueRef?: React.Ref<HTMLSpanElement>
}

/**
 * The two lines of the kit's dark tooltip: the label (Label/02 Regular, light grey) over the value (Label/03 Medium,
 * white). Lines only, with no box: put them in the tooltip's column.
 */
function ChartTooltipLines({ label, value, valueRef }: ChartTooltipLinesProps) {
  return (
    <>
      <span data-slot="chart-tooltip-label" className={cn("mc-typo-label-02-regular mc-hug-w mc-tr-tip-label")}>
        {label}
      </span>
      <span ref={valueRef} data-slot="chart-tooltip-value" className={cn("mc-typo-label-03-medium mc-hug-w mc-tr-tip-value")}>
        {value}
      </span>
    </>
  )
}

const BAR_TICK_STEPS = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]

/**
 * `count` round ticks from 0 for a bar chart whose highest bar is `max`: the smallest step of 1, 1.2, 1.5, 2, 2.5, 3,
 * 4, 5, 6, 8 or 10 × a power of ten that reaches `max` in `count - 1` steps. 0 to `count - 1` when there is no data.
 */
function barTicks(max: number, count = 6) {
  const intervals = Math.max(1, count - 1)
  if (!(max > 0)) return Array.from({ length: intervals + 1 }, (_, i) => i)
  const raw = max / intervals
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = (BAR_TICK_STEPS.find((s) => s * power >= raw * (1 - 1e-9)) ?? 10) * power
  return Array.from({ length: intervals + 1 }, (_, i) => Number((i * step).toPrecision(12)))
}

const round = (n: number) => Math.round(n * 1000) / 1000

/** A Figma four-point star filling the box `rx` and `ry` either side of (x, y). */
function starPath({ x, y, rx, ry }: { x: number; y: number; rx: number; ry: number }) {
  const ix = rx * 0.3 * Math.SQRT1_2
  const iy = ry * 0.3 * Math.SQRT1_2
  return `M${x} ${y - ry}L${x + ix} ${y - iy}L${x + rx} ${y}L${x + ix} ${y + iy}L${x} ${y + ry}L${x - ix} ${y + iy}L${x - rx} ${y}L${x - ix} ${y - iy}Z`
}

/** A Figma triangle turned upside down (its point at the bottom), filling the box `rx` and `ry` either side of (x, y). */
function trianglePath({ x, y, rx, ry }: { x: number; y: number; rx: number; ry: number }) {
  return `M${round(x - rx)} ${round(y - ry)}L${round(x + rx)} ${round(y - ry)}L${x} ${round(y + ry)}Z`
}

export { barTicks, ChartTooltipLines, InfoCircleLineIcon, starPath, trianglePath, type ChartTooltipLinesProps }
