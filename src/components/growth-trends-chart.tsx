// "Growth Trends Chart" of the mebius charts kit (src/components/growth-trends-chart.tsx), ported to this app:
// React 18, Tailwind v3 (the chart's own rules are plain CSS in growth-trends-chart.css, on top of the shared
// average-sales-chart.css), the app's green / red / purple, ink scale and Inter. The data is generalised: instead of
// monthly money amounts the card takes rows, each with its own figure (already computed), caption, badge text and a
// short series for the bars, coloured by whether the latest change is good, bad or flat.

import { animate, stagger, type JSAnimation } from "animejs"
import * as React from "react"

import { ChartButton } from "@/components/chart-ui/chart-button"
import { ChartCard } from "@/components/chart-ui/chart-card"
import { ArrowCircleDownIcon, ArrowCircleUpIcon, DotsHorizontalIcon } from "@/components/chart-ui/chart-icons"
import { ArrowUpRightIcon } from "@/components/chart-ui/growth-trends-parts"
import { releaseStyles, useChartEntrance, useCountUp, useIsomorphicLayoutEffect, useReducedMotion } from "@/hooks/use-chart-motion"
import { useChartSize } from "@/hooks/use-chart-size"
import { formatNumber, formatPercent } from "@/lib/chart-format"
import { cn } from "@/utils/cn"

import "./growth-trends-chart.css"

/** One row (the kit's panel): a heading, a big figure with its caption, a badge, and the trend in bars. */
type GrowthTrendsRow = {
  /** The row's heading ("Missed visits"). */
  title: string
  /** The big figure, shown through `formatValue` (it counts up to it, so the formatter gets in-between values too). */
  value: number
  /** Formats `value`. Default: the chart's `formatValue`, else `v => Math.round(v) + "%"`. */
  formatValue?: (value: number) => string
  /** The line under the figure ("Vs last month"). */
  caption?: string
  /** The small pill's text ("+4 pts"). Its arrow follows the series' latest change; no badge without it. */
  badge?: string
  /** Soft text after the badge (the kit's "This month"). */
  badgeNote?: string
  /** The bars, oldest first (6 points in the clinic card; any count works). Each row scales to its own maximum. */
  series: number[]
  /** A fall is good (missed visits, overdue patients): flips the green and red. */
  lowerIsBetter?: boolean
  /** Called by the row's ↗ button, which is only drawn when this is given. */
  onOpen?: () => void
}

type GrowthTrendsChartProps = Omit<React.ComponentPropsWithoutRef<"div">, "children" | "title"> & {
  /** The card's heading. Without it (and without `onMoreClick`) there is no header row. */
  title?: string
  /** One row each, top to bottom. Without it the kit's sample (revenue, profit, expenses) is drawn. */
  rows?: GrowthTrendsRow[]
  /** The figure's formatter for rows without their own. Default `v => Math.round(v) + "%"`. */
  formatValue?: (value: number) => string
  /** Height of each row's bars in px (default 120, the kit's). */
  plotHeight?: number
  /** Called by the ⋯ button in the header, which is only drawn when this is given. */
  onMoreClick?: () => void
}

type Tone = "good" | "bad" | "neutral"
type Direction = "up" | "down" | "flat"

// Figma geometry ("Growth Trends Chart" 1473:84113)
const PLOT_WIDTH = 240 // the width bars are drawn at before the plot is measured
const PLOT_HEIGHT = 120 // the tallest bar of a row reaches the top
const BAR_GAP = 8 // Figma's gap; narrow plots shrink it (down to 3px) so the bars keep some width
const CAP = 2 // the solid line on top of each bar
const PANEL_STAGGER = 110
const BARS_AT = 250
const BAR_STAGGER = 45
const GROW = 900
const MORPH = 700

const BAR = '[data-slot="growth-trends-chart-bar"]'

const round = (n: number) => Math.round(n * 1000) / 1000
const finite = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? n : 0)
const defaultFormat = (value: number) => `${Math.round(value)}%`

/**
 * The formatter for a counting figure: the in-between values are rounded to the target's decimals (at most 2), so a
 * formatter that does not round still never shows 5.8491…
 */
function countFormat(format: (value: number) => string, target: number) {
  let decimals = 0
  if (Number.isFinite(target) && !Number.isInteger(target)) {
    const text = String(Math.abs(target))
    decimals = text.includes("e") ? 2 : Math.min(2, text.split(".")[1]?.length ?? 0)
  }
  const factor = 10 ** decimals
  return (value: number) => format(Math.round(value * factor) / factor || 0)
}

/** The latest change of a series: its direction, and whether that is good news. */
function trendOf(series: number[], lowerIsBetter = false): { direction: Direction; tone: Tone } {
  const n = series.length
  const delta = n >= 2 ? series[n - 1] - series[n - 2] : 0
  const direction: Direction = delta > 0 ? "up" : delta < 0 ? "down" : "flat"
  const tone: Tone = direction === "flat" ? "neutral" : (direction === "up") !== lowerIsBetter ? "good" : "bad"
  return { direction, tone }
}

/** Where a row's bars sit at a plot width: side by side, as tall as their share of the row's largest value. */
function layoutBars(values: number[], width: number, height: number) {
  const n = values.length
  const gap = n > 1 ? Math.min(BAR_GAP, Math.max(3, (width / n) * 0.18)) : 0
  const barWidth = n ? Math.max(1, (width - (n - 1) * gap) / n) : 0
  const max = Math.max(0, ...values)
  const bars = values.map((value, i) => ({
    x: round(i * (barWidth + gap)),
    height: max > 0 ? round((Math.max(0, value) / max) * height) : 0,
  }))
  return { barWidth: round(barWidth), bars }
}

/** Draws a bar `height` px tall in a plot `plotHeight` tall: the 2px cap on top, the fading body under it. */
function drawBar(bar: Element, height: number, plotHeight: number) {
  const [cap, body] = Array.from(bar.children)
  const h = Math.max(0, height)
  const top = plotHeight - h
  cap?.setAttribute("y", String(round(top)))
  cap?.setAttribute("height", String(round(Math.min(CAP, h))))
  body?.setAttribute("y", String(round(top + Math.min(CAP, h))))
  body?.setAttribute("height", String(round(Math.max(0, h - CAP))))
}

// The kit's card: each panel's last ten amounts as tall as Figma draws them (the bars scale to the row's largest),
// the headline the change against the average of the six months before, the badge October's change on September.
const signedPercent = (value: number) => formatPercent(value, { signDisplay: "exceptZero", minimumFractionDigits: 2, maximumFractionDigits: 2 })
const sampleGrowthTrendsRows: GrowthTrendsRow[] = [
  {
    title: "Revenue growth",
    value: 48.45,
    formatValue: signedPercent,
    caption: "Vs last 6 months",
    badge: "$163,747",
    badgeNote: "This month",
    series: [17, 28, 37, 52, 67, 76, 86, 97, 107, 120],
  },
  {
    title: "Profit trend",
    value: -13.55,
    formatValue: signedPercent,
    caption: "Vs last 6 months",
    badge: "$48,975",
    badgeNote: "This month",
    series: [17, 86, 52, 97, 28, 37, 76, 107, 120, 67],
  },
  {
    title: "Expense efficiency",
    value: -14.29,
    formatValue: signedPercent,
    caption: "Vs last 6 months",
    badge: "$863",
    badgeNote: "This month",
    series: [107, 97, 67, 17, 28, 120, 86, 37, 76, 52],
  },
]

type PanelProps = {
  row: GrowthTrendsRow
  index: number
  format: (value: number) => string
  plotHeight: number
}

/** One row: the heading and ↗ button, the figure, caption and badge on the left, the bars on the right. */
function Panel({ row, index, format, plotHeight }: PanelProps) {
  const series = React.useMemo(() => (Array.isArray(row.series) ? row.series.map(finite) : []), [row.series])
  const { direction, tone } = trendOf(series, !!row.lowerIsBetter)
  const hasValue = Number.isFinite(row.value)
  const value = hasValue ? row.value : 0
  const valueText = hasValue ? format(value) : "–"
  const counting = React.useMemo(() => countFormat(format, value), [format, value])

  const [plotRef, plot] = useChartSize<HTMLDivElement>({ width: PLOT_WIDTH, height: plotHeight })
  const width = plot.width || PLOT_WIDTH
  const { barWidth, bars } = React.useMemo(() => layoutBars(series, width, plotHeight), [series, width, plotHeight])
  const heightsKey = `${plotHeight}|${bars.map((bar) => bar.height).join(";")}`

  const reduced = useReducedMotion()
  const panelRef = React.useRef<HTMLElement>(null)
  const valueRef = React.useRef<HTMLParagraphElement>(null)
  const iconRef = React.useRef<HTMLSpanElement>(null)
  const captionRef = React.useRef<HTMLParagraphElement>(null)
  const gradient = `growth-trends-${React.useId().replace(/[^\w-]/g, "")}`
  const all = (selector: string) => Array.from(panelRef.current?.querySelectorAll<SVGGElement>(selector) ?? [])

  // A new figure counts from the previous one.
  useCountUp(valueRef, value, counting, { enabled: hasValue, duration: 700 })

  // The arrow flips over when the change turns, and a new caption slides in.
  const lastDirection = React.useRef(direction)
  useIsomorphicLayoutEffect(() => {
    const before = lastDirection.current
    lastDirection.current = direction
    if (reduced || before === direction || !iconRef.current) return
    animate(iconRef.current, { rotate: [180, 0], scale: [0.6, 1], duration: 500, ease: "outBack(1.6)", onComplete: releaseStyles("transform") })
  }, [direction, reduced])
  const caption = row.caption ?? ""
  const lastCaption = React.useRef(caption)
  useIsomorphicLayoutEffect(() => {
    const before = lastCaption.current
    lastCaption.current = caption
    if (reduced || before === caption || !captionRef.current) return
    animate(captionRef.current, { opacity: [0, 1], translateY: [4, 0], duration: 350, ease: "outQuad", onComplete: releaseStyles("opacity", "transform") })
  }, [caption, reduced])

  // New data grows or shrinks every bar from the height it is drawn at (the entrance, while it runs, keeps drawing).
  // React has already written the new heights when this runs, so what is on screen is kept here, not read back from
  // the bars; a bar that was not there grows from the baseline.
  const drawn = React.useRef<number[]>(bars.map((bar) => bar.height))
  const morphs = React.useRef<JSAnimation[]>([])
  const lastHeights = React.useRef(heightsKey)
  useIsomorphicLayoutEffect(() => {
    const before = lastHeights.current
    lastHeights.current = heightsKey
    if (before === heightsKey) return
    morphs.current.forEach((morph) => morph.cancel())
    morphs.current = []
    const heights = drawn.current
    drawn.current = bars.map((bar, i) => (heights[i] === undefined ? 0 : Math.min(heights[i], plotHeight)))
    all(BAR).forEach((bar, i) => {
      const to = bars[i]?.height ?? 0
      const paint = (h: number) => {
        drawn.current[i] = h
        drawBar(bar, h, plotHeight)
      }
      const growing = bar.dataset.grow
      if (growing !== undefined) {
        drawn.current[i] = to
        drawBar(bar, to * Number(growing), plotHeight)
        return
      }
      const from = drawn.current[i] ?? 0
      if (reduced || from === to) {
        paint(to)
        return
      }
      const state = { h: from }
      paint(from)
      morphs.current.push(animate(state, { h: to, duration: MORPH, delay: i * 35, ease: "outExpo", onUpdate: () => paint(state.h) }))
    })
  }, [heightsKey, reduced])
  React.useEffect(
    () => () => {
      morphs.current.forEach((morph) => morph.cancel())
    },
    [],
  )

  const trendLabel = series.length
    ? `${row.title} trend, oldest to latest: ${series.map((v) => formatNumber(v, { maximumFractionDigits: 2 })).join(", ")}`
    : `${row.title}: no trend data`

  return (
    <section
      ref={panelRef}
      aria-label={row.title}
      data-slot="growth-trends-chart-panel"
      data-tone={tone}
      className="mc-gt-panel flex flex-col rounded-[20px] p-5"
    >
      <div className="flex items-center justify-between gap-3 pb-3">
        <p data-slot="growth-trends-chart-heading" className="mc-gt-heading mc-fg-loud min-w-0">
          {row.title}
        </p>
        {row.onOpen && (
          <ChartButton size="icon" corner="rounded" aria-label={`Open ${row.title}`} onClick={row.onOpen}>
            <ArrowUpRightIcon />
          </ChartButton>
        )}
      </div>

      {/* Figma "Value Row": the figures on the left, the bars in the rest; on a narrow panel the bars wrap under them */}
      <div className="mc-gt-body flex flex-wrap pb-1 pt-2">
        <div className="mc-gt-figures flex flex-col justify-between gap-3">
          <div className="flex flex-col items-start gap-2">
            <p
              ref={valueRef}
              data-slot="growth-trends-chart-headline"
              data-index={index}
              data-value={hasValue ? value : undefined}
              className="mc-typo-heading-04-semibold mc-hug-w mc-fg-loud whitespace-nowrap"
            >
              {valueText}
            </p>
            {caption && (
              <p ref={captionRef} data-slot="growth-trends-chart-note" className="mc-gt-caption mc-typo-label-02-medium mc-fg-soft">
                {caption}
              </p>
            )}
          </div>
          {row.badge && (
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              {/* Figma "Change Badge": the row's colour on its soft tint, the arrow following the latest change */}
              <span data-slot="growth-trends-chart-badge" data-direction={direction} className="mc-gt-badge flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5">
                {direction !== "flat" && (
                  <span ref={iconRef} data-slot="growth-trends-chart-badge-icon" className="flex">
                    {direction === "down" ? <ArrowCircleDownIcon className="shrink-0" /> : <ArrowCircleUpIcon className="shrink-0" />}
                  </span>
                )}
                {direction !== "flat" && <span className="sr-only">{direction === "down" ? "Down " : "Up "}</span>}
                <span className="mc-typo-label-01-medium mc-hug-w whitespace-nowrap">{row.badge}</span>
              </span>
              {row.badgeNote && (
                <p data-slot="growth-trends-chart-note" className="mc-gt-note mc-typo-label-02-medium mc-fg-soft min-w-0">
                  {row.badgeNote}
                </p>
              )}
            </div>
          )}
        </div>

        <div ref={plotRef} role="img" aria-label={trendLabel} data-slot="growth-trends-chart-plot" className="mc-gt-plot relative" style={{ height: plotHeight }}>
          <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
            <defs>
              {/* Figma: the colour at 40% under the cap, fading out to the bottom of each bar */}
              <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" className="mc-gt-stop" stopOpacity={0.4} />
                <stop offset="1" className="mc-gt-stop" stopOpacity={0} />
              </linearGradient>
            </defs>
            {bars.map((bar, i) => {
              const h = bar.height
              const top = plotHeight - h
              return (
                <g key={i} data-slot="growth-trends-chart-bar" data-h={h}>
                  <rect x={bar.x} y={round(top)} width={barWidth} height={round(Math.min(CAP, h))} className="mc-gt-cap" />
                  <rect x={bar.x} y={round(top + Math.min(CAP, h))} width={barWidth} height={round(Math.max(0, h - CAP))} fill={`url(#${gradient})`} />
                </g>
              )
            })}
          </svg>
        </div>
      </div>
    </section>
  )
}

/**
 * The kit's "Growth Trends Chart": rows on a grey card, each a white panel with its heading (and ↗ button when it has
 * `onOpen`), a big figure with its caption, a badge, and its series as bars that fade from a solid cap. A row is green
 * when its latest change is good, red when it is bad (`lowerIsBetter` flips which is which) and the brand purple when
 * it did not change. Animated with anime.js: the rows rise in one after another, the figures count up, the badges pop
 * and the bars grow from the baseline left to right; new data counts the figures over, flips a badge's arrow when the
 * change turns and grows or shrinks the bars. With prefers-reduced-motion nothing animates.
 *
 * Dropped from the kit: the shared month scrubber (hover / click / arrow keys picking a month in every panel) and its
 * tooltip, since a row's points carry no dates; the headline and badge are given, not computed from monthly amounts.
 */
function GrowthTrendsChart({ title, rows, formatValue, plotHeight = PLOT_HEIGHT, onMoreClick, className, ...props }: GrowthTrendsChartProps) {
  const list = rows ?? sampleGrowthTrendsRows
  const height = Math.max(24, finite(plotHeight) || PLOT_HEIGHT)
  const formats = list.map((row) => row.formatValue ?? formatValue ?? defaultFormat)

  // what the entrance's counter needs when it plays (the card may get new rows before it scrolls into view)
  const latest = React.useRef({ list, formats })
  useIsomorphicLayoutEffect(() => {
    latest.current = { list, formats }
  })

  const root = React.useRef<HTMLDivElement>(null)
  const all = (selector: string, within?: Element) => Array.from((within ?? root.current)?.querySelectorAll<HTMLElement>(selector) ?? [])

  // Entrance, once the card is in view: the rows rise in one after another; in each the heading and the button come
  // in, the figure counts up from zero, the captions fade in and the badge pops with its arrow turning, while the bars
  // grow from the baseline left to right, each cap riding up on its bar.
  useChartEntrance(root, (timeline) => {
    const header = all('[data-slot="growth-trends-chart-header"]')
    const panels = all('[data-slot="growth-trends-chart-panel"]')
    const counted = all('[data-slot="growth-trends-chart-headline"][data-value]')
    const counter = { t: 0 }
    const count = () =>
      counted.forEach((el) => {
        const i = Number(el.dataset.index)
        const row = latest.current.list[i]
        const format = latest.current.formats[i]
        if (!row || !format || !Number.isFinite(row.value)) return
        el.textContent = counter.t >= 1 ? format(row.value) : countFormat(format, row.value)(row.value * counter.t)
      })
    count()
    if (header.length) timeline.add(header, { opacity: { from: 0 }, translateY: { from: 8 }, duration: 700, ease: "outExpo" }, 0)
    if (panels.length) timeline.add(panels, { opacity: { from: 0 }, translateY: { from: 16 }, duration: 800, ease: "outExpo", delay: stagger(PANEL_STAGGER) }, 0)
    if (counted.length) timeline.add(counter, { t: [0, 1], duration: 1400, ease: "outExpo", onUpdate: count }, 200)
    const grown: HTMLElement[] = []
    panels.forEach((panel, p) => {
      const at = p * PANEL_STAGGER
      const steps: [string, Record<string, unknown>, number][] = [
        ['[data-slot="growth-trends-chart-heading"]', { opacity: { from: 0 }, translateX: { from: -6 }, duration: 600, ease: "outQuad" }, 120],
        ['[data-slot="chart-button"]', { opacity: { from: 0 }, scale: { from: 0.8 }, duration: 600, ease: "outBack(1.7)" }, 160],
        ['[data-slot="growth-trends-chart-note"]', { opacity: { from: 0 }, translateY: { from: 4 }, duration: 500, ease: "outQuad", delay: stagger(140) }, 260],
        ['[data-slot="growth-trends-chart-badge"]', { opacity: { from: 0 }, scale: { from: 0.85 }, duration: 600, ease: "outBack(1.7)" }, 320],
        ['[data-slot="growth-trends-chart-badge-icon"]', { rotate: { from: -90 }, duration: 700, ease: "outBack(1.6)" }, 360],
      ]
      for (const [selector, params, offset] of steps) {
        const targets = all(selector, panel)
        if (targets.length) timeline.add(targets, params, at + offset)
      }
      all(BAR, panel).forEach((bar, i) => {
        const state = { t: 0 }
        grown.push(bar)
        const draw = () => {
          bar.dataset.grow = String(state.t)
          drawBar(bar, Number(bar.dataset.h) * state.t, height)
        }
        draw()
        timeline.add(
          state,
          {
            t: [0, 1],
            duration: GROW,
            ease: "outExpo",
            onUpdate: draw,
            onComplete: () => {
              delete bar.dataset.grow
              drawBar(bar, Number(bar.dataset.h), height)
            },
          },
          at + BARS_AT + i * BAR_STAGGER,
        )
      })
    })
    return () => {
      grown.forEach((bar) => {
        delete bar.dataset.grow
        drawBar(bar, Number(bar.dataset.h), height)
      })
      counter.t = 1
      count()
    }
  })

  return (
    <ChartCard ref={root} role="group" aria-label={title ?? "Trends"} className={cn("mc-gt-card w-full gap-1.5", className)} {...props}>
      {(title || onMoreClick) && (
        <div data-slot="growth-trends-chart-header" className="mc-gt-header flex items-center justify-between gap-3">
          {/* the padding keeps the descenders out of truncate's clip (the text styles have a line height of 1) */}
          <p className="mc-typo-heading-01-semibold mc-fg-loud -my-0.5 min-w-0 flex-1 truncate py-0.5">{title}</p>
          {onMoreClick && (
            <ChartButton size="icon" corner="rounded" aria-label="More options" onClick={onMoreClick}>
              <DotsHorizontalIcon />
            </ChartButton>
          )}
        </div>
      )}
      {list.map((row, i) => (
        <Panel key={`${i}:${row.title}`} row={row} index={i} format={formats[i]} plotHeight={height} />
      ))}
    </ChartCard>
  )
}

export { GrowthTrendsChart, sampleGrowthTrendsRows, type GrowthTrendsChartProps, type GrowthTrendsRow }
