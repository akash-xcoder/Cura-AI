import * as React from "react"

import { ArrowCircleDownIcon, ArrowCircleUpIcon } from "@/components/chart-ui/chart-icons"
import { cn } from "@/utils/cn"

type ChartChangeBadgeProps = Omit<React.ComponentPropsWithoutRef<"span">, "children"> & {
  /** The change. Zero or more is the accent colour with an arrow up, less than zero red with an arrow down. */
  value: number
  /** Formats the value for the badge ("2.4%", "12"). */
  format: (value: number) => string
  /** The value's span, to count it with useCountUp. */
  valueRef?: React.Ref<HTMLSpanElement>
  /** Classes for the value's span. */
  valueClassName?: string
}

/**
 * The kit's "Change Badge": a soft pill with an arrow-circle-up and the change in the accent colour (the kit's green,
 * the brand purple here), or a soft red pill with an arrow-circle-down for a fall; the colours cross-fade when the
 * sign flips. A screen reader hears "Up" or "Down" before the change. The colours are the `.mc-badge` rules of
 * average-sales-chart.css.
 */
function ChartChangeBadge({ value, format, valueRef, valueClassName, className, ...props }: ChartChangeBadgeProps) {
  const down = value < 0
  const Arrow = down ? ArrowCircleDownIcon : ArrowCircleUpIcon
  return (
    <span
      data-slot="chart-change-badge"
      data-direction={down ? "down" : "up"}
      className={cn("mc-badge flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5", className)}
      {...props}
    >
      <Arrow className="shrink-0" />
      <span className="sr-only">{down ? "Down" : "Up"}</span>
      <span ref={valueRef} className={cn("mc-typo-label-01-medium mc-hug-w", valueClassName)}>
        {format(value)}
      </span>
    </span>
  )
}

export { ChartChangeBadge, type ChartChangeBadgeProps }
