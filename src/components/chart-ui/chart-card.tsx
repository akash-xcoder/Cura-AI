import * as React from "react"

import { cn } from "@/utils/cn"

/**
 * The white card a chart sits in (kit: 24 radius, 20 padding, 24 gap, clips its content). It carries the
 * `mebius-chart` class, which scopes the chart tokens of average-sales-chart.css to the card, so they cannot leak
 * into the app and the app's theme reaches them only through the variables that file reads (--brand, --ink, …).
 *
 * React 18: forwardRef (the kit passes `ref` as a plain prop, which only works in React 19).
 */
const ChartCard = React.forwardRef<HTMLDivElement, React.ComponentPropsWithoutRef<"div">>(function ChartCard({ className, ...props }, ref) {
  return (
    <div
      ref={ref}
      data-slot="chart-card"
      className={cn("mebius-chart mc-card relative flex flex-col gap-6 overflow-hidden rounded-3xl p-5 antialiased", className)}
      {...props}
    />
  )
})

export { ChartCard }
