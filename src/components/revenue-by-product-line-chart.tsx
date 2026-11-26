// "Revenue by Product Line Chart" of the mebius charts kit (src/components/revenue-by-product-line-chart.tsx), ported to
// this app the way average-sales-chart.tsx was: React 18, Tailwind v3 with the kit's tokens and utilities as plain CSS
// (revenue-by-product-line-chart.css, on top of the shared average-sales-chart.css), the app's purple, ink scale and
// Inter. Generalised for the clinic: any two series with CSS colours (red and green by default), any 2–6 groups, a
// `formatValue` for every number, a 0–`max` axis, an optional footer line, and no data source in the header.

import { animate, stagger, utils } from "animejs"
import * as React from "react"

import { ChartButton } from "@/components/chart-ui/chart-button"
import { ChartCard } from "@/components/chart-ui/chart-card"
import { DotsHorizontalIcon } from "@/components/chart-ui/chart-icons"
import { ArrowUpRightIcon, ChartLegendDot, ChartSwatch, LineChartUpIcon } from "@/components/chart-ui/revenue-by-product-line-parts"
import { releaseStyles, useChartEntrance, useCountUp, useIsomorphicLayoutEffect, useReducedMotion } from "@/hooks/use-chart-motion"
import { useChartSize } from "@/hooks/use-chart-size"
import { useControllableState } from "@/hooks/use-controllable-state"
import { fittedDash } from "@/lib/chart-series"
import { cn } from "@/utils/cn"

import "./revenue-by-product-line-chart.css"

/** One bar of every group: what it measures and how it looks. */
type RevenueByProductLineSeries = {
  /** The key of its value in each group's `values`. */
  key: string
  /** The legend's and the tooltip's label ("Overdue %"). */
  label: string
  /** Any CSS colour ("var(--red)", "#12aa4c"). Default: var(--red) for the first series, var(--green) for the second. */
  color?: string
  /**
   * "solid" (the colour's gradient, a semibold value) or "soft" (a pale tint of it, a medium value): the kit's
   * light/dark pairing. The first series is solid, the others soft by default.
   */
  tone?: "solid" | "soft"
}

/** A group of bars: its label under the axis ("Priya Sharma") and a value per series key (a missing one is 0). */
type RevenueByProductLineDatum = {
  label: string
  values: Record<string, number>
}

type RevenueByProductLineChartProps = Omit<React.ComponentPropsWithoutRef<"div">, "children" | "title"> & {
  title?: string
  /** The soft line under the title. */
  caption?: string
  /** The small label over the plot, left of the legend ("Churn rate %" in the kit). None by default with your data. */
  axisLabel?: string
  /** The bars of each group, left to right (two in the kit). Default: the kit's with no data, else the first two keys of `data[0].values`. */
  series?: RevenueByProductLineSeries[]
  /** The groups, left to right (2–6 fit best). Without it the kit's sample is drawn. */
  data?: RevenueByProductLineDatum[]
  /**
   * Formats the values over the bars, the axis and the tooltip. Default: a whole percent ("42%"). It is also called
   * with the in-between fractions while the values count up, so round in it.
   */
  formatValue?: (value: number) => string
  /** The top of the axis (default 100; 50 for the kit's sample). Higher values are drawn at the top. */
  max?: number
  /** Height of the plot in px (default 360, the kit's). */
  plotHeight?: number
  /** The insight line under the chart, beside the chart icon. Hidden when not given (the sample has the kit's). */
  footer?: React.ReactNode
  /** The text next to the arrow button at the footer's end. */
  actionLabel?: string
  /** Called by the arrow button, which is only drawn when this is given. */
  onActionClick?: () => void
  /** Called by the ⋯ button in the header, which is only drawn when this is given. */
  onMoreClick?: () => void
  /** Keys of the series turned off in the legend. */
  hiddenSeries?: string[]
  defaultHiddenSeries?: string[]
  onHiddenSeriesChange?: (hidden: string[]) => void
  /** The selected group (an index into `data`), or null for none. */
  index?: number | null
  defaultIndex?: number | null
  onIndexChange?: (index: number | null, datum: RevenueByProductLineDatum | null) => void
}

// Figma geometry ("Revenue by Product Line Chart" 1473:88633), at the kit's 600px plot; the insets and gaps shrink
// with narrower plots so a 340px card still has room for its bars
const PLOT_WIDTH = 600
const PLOT_HEIGHT = 360
const TICK_COUNT = 6
const BAR_WIDTH = 48 // at most; narrower when the groups don't fit
const BAR_GAP = 10 // between the bars of a group
const INSET_LEFT = 43 // Figma's bar row runs from 43px in to 46px short of the plot's right edge
const INSET_RIGHT = 46
const GROUP_GAP = 24 // the least space between two groups' bars
const VALUE_GAP = 8 // between a bar and its value
const VALUE_MIN_BAR = 36 // bars at least this wide carry their value at 16px…
const VALUE_MIN_BAR_SMALL = 24 // …at least this wide at 12px; narrower ones leave it to the tooltip
const LABEL_SMALL_PITCH = 80 // groups closer than this get 12px labels
const TIP_GAP = 8
const TIP_DROP = 6
const TIP_PADDING_X = 24
const TIP_PADDING_Y = 16
const BARS_AT = 250
const LINE_STAGGER = 90
const BAR_STAGGER = 60
const GROW = 1100
const MORPH = 650
const NONE: string[] = []
const DEFAULT_COLORS = ["var(--red)", "var(--green)"]

const defaultFormatValue = (value: number) => `${Math.round(Number.isFinite(value) ? value : 0)}%`
const finite = (value: number | undefined) => (typeof value === "number" && Number.isFinite(value) ? value : 0)

// The kit's sample: churn rates by product line, both series in its one hue (blue there, the brand purple here)
const sampleRevenueByProductLineSeries: RevenueByProductLineSeries[] = [
  { key: "industry", label: "Industry Avg. churn", color: "var(--brand)" },
  { key: "top", label: "Top Quartile churn", color: "var(--brand)" },
]
const sampleRevenueByProductLineData: RevenueByProductLineDatum[] = [
  { label: "Subscription", values: { industry: 31.1, top: 17.5 } },
  { label: "Expenses", values: { industry: 37.8, top: 23.2 } },
  { label: "Investment", values: { industry: 32.7, top: 31 } },
]
const SAMPLE_MAX = 50

const colorOf = (s: RevenueByProductLineSeries, i: number) => s.color ?? DEFAULT_COLORS[i] ?? DEFAULT_COLORS[0]
const toneOf = (s: RevenueByProductLineSeries, i: number) => s.tone ?? (i === 0 ? "solid" : "soft")

/** The largest drop from the first series to the second, in percent of the first (the sample's footer figure). */
function bestChange(data: RevenueByProductLineDatum[], series: RevenueByProductLineSeries[]) {
  const [benchmark, other] = series
  if (!benchmark || !other) return undefined
  const changes = data.flatMap((d) => {
    const base = finite(d.values[benchmark.key])
    return base > 0 ? [((base - finite(d.values[other.key])) / base) * 100] : []
  })
  return changes.length ? Math.max(...changes) : undefined
}

/**
 * Where everything sits at a plot width. The groups are spread between the insets, each a group of bars around its
 * centre: the shown series' bars side by side, and a hidden series' bar where it was, at no height. A value's bar stands
 * on the axis and reaches its level on the 0–max scale, its top on a whole pixel. The dividers sit midway between groups.
 */
function layoutChart(data: RevenueByProductLineDatum[], series: RevenueByProductLineSeries[], hidden: string[], max: number, width: number, plotHeight: number) {
  const n = data.length
  const k = Math.max(1, series.length)
  const scale = Math.min(1, width / PLOT_WIDTH)
  const insetLeft = INSET_LEFT * scale
  const insetRight = INSET_RIGHT * scale
  const groupGap = GROUP_GAP * scale
  const barGap = Math.max(4, BAR_GAP * scale)
  const room = Math.max(0, width - insetLeft - insetRight)
  const fit = ((n ? room / n : room) - groupGap * (n > 1 ? (n - 1) / n : 0) - (k - 1) * barGap) / k
  const barWidth = Math.max(4, Math.min(BAR_WIDTH, fit))
  const groupWidth = k * barWidth + (k - 1) * barGap
  const first = insetLeft + groupWidth / 2
  const last = width - insetRight - groupWidth / 2
  const centres = data.map((_, i) => (n > 1 ? first + (i * (last - first)) / (n - 1) : (first + last) / 2))
  const base = plotHeight - 1 // the bars stand on the axis (its 1px line is the plot's last row)…
  const span = Math.max(0, plotHeight - 8) // …and the top tick is 8px under the plot's top
  const shown = series.filter((s) => !hidden.includes(s.key))
  const shownWidth = shown.length * barWidth + Math.max(0, shown.length - 1) * barGap
  const groups = data.map((d, i) => {
    const bars = series.map((s, j) => {
      const off = hidden.includes(s.key)
      const slot = off ? j : shown.indexOf(s)
      const x = off ? centres[i] - groupWidth / 2 + slot * (barWidth + barGap) : centres[i] - shownWidth / 2 + slot * (barWidth + barGap)
      const value = finite(d.values[s.key])
      const height = off || !(max > 0) ? 0 : Math.max(0, Math.round((Math.min(Math.max(value, 0), max) / max) * span))
      return { key: s.key, x, value, height, off }
    })
    const visible = bars.filter((bar) => !bar.off)
    const top = base - Math.max(0, ...visible.map((bar) => bar.height))
    const left = visible.length ? Math.min(...visible.map((bar) => bar.x)) : centres[i]
    const right = visible.length ? Math.max(...visible.map((bar) => bar.x + barWidth)) : centres[i]
    return { centre: centres[i], top, left, right, bars }
  })
  const dividers = centres.slice(1).map((c, i) => Math.round((centres[i] + c) / 2))
  const columns = centres.map((c, i) => {
    const from = i > 0 ? (centres[i - 1] + c) / 2 : 0
    const to = i < n - 1 ? (c + centres[i + 1]) / 2 : width
    return { left: from, width: to - from }
  })
  const pitch = n > 1 ? centres[1] - centres[0] : width
  return { barWidth, groups, dividers, columns, pitch, level: (value: number) => (max > 0 ? base - (value / max) * span : base) }
}

/** A bar's value over it, counting from the previous one when it changes. */
function BarValue({ value, format, tone, className }: { value: number; format: (n: number) => string; tone: "solid" | "soft"; className: string }) {
  const ref = React.useRef<HTMLSpanElement>(null)
  useCountUp(ref, value, format, { duration: MORPH })
  return (
    <span ref={ref} data-slot="revenue-by-product-line-chart-value" data-value={value} data-tone={tone} className={cn("mc-hug-w whitespace-nowrap", className)}>
      {format(value)}
    </span>
  )
}

type TooltipRow = { key: string; label: string; value: number; color: string }
type TooltipText = { title: string; rows: TooltipRow[] }

/** A tooltip figure, counting from the previous one when it changes. */
function TooltipValue({ value, format, counting }: { value: number; format: (n: number) => string; counting: boolean }) {
  const ref = React.useRef<HTMLSpanElement>(null)
  useCountUp(ref, value, format, { enabled: counting, duration: 400 })
  return (
    <span ref={ref} className="mc-typo-label-03-medium mc-hug-w mc-fg-loud">
      {format(value)}
    </span>
  )
}

/** The tooltip's rows. Rendered twice: visible (its numbers count) and as an invisible copy that is measured. */
function TooltipRows({ text, format, counting = false }: { text: TooltipText; format: (n: number) => string; counting?: boolean }) {
  return (
    <>
      <span className="mc-typo-label-02-medium mc-fg-loud mc-rbl-tip-title">{text.title}</span>
      {text.rows.map((row) => (
        <span key={row.key} className="flex items-center gap-1.5">
          <ChartSwatch style={{ "--mc-rbl-swatch": row.color } as React.CSSProperties} />
          <TooltipValue value={row.value} format={format} counting={counting} />
          <span className="mc-typo-label-02-regular mc-hug-w mc-fg-soft">{row.label}</span>
        </span>
      ))}
    </>
  )
}

/** A series' legend dot and tooltip swatch: its colour (solid) or the soft tint's darkest step (the kit's 200). */
const markColor = (color: string, tone: "solid" | "soft") => (tone === "solid" ? color : `color-mix(in srgb, ${color} 46%, var(--mc-surface))`)

/** The CSS variables a series' bar, value and dot read: its colour and its mark colour. */
function seriesStyle(color: string, tone: "solid" | "soft") {
  return { "--mc-rbl-c": color, "--mc-rbl-dot": markColor(color, tone) } as React.CSSProperties
}

/**
 * The kit's "Revenue by Product Line Chart": two values side by side for each group (in the clinic, each doctor's
 * overdue and back-in-care rates), the first series solid and the second a soft tint, each value over its glossy bar,
 * and an optional insight line under the chart. Hover (or tap) a group to dim the others and see both values in a
 * tooltip; click or the arrow keys keep one selected. The legend turns a series off: its bars sink away and the others
 * close up. Animated with anime.js: the grid draws in, the bars grow from the axis one group after another with their
 * values counting up; new data regrows the bars from where they are. With prefers-reduced-motion nothing animates.
 */
function RevenueByProductLineChart({
  title = "Revenue by product line",
  caption: captionProp,
  axisLabel: axisLabelProp,
  series: seriesProp,
  data: dataProp,
  formatValue = defaultFormatValue,
  max: maxProp,
  plotHeight = PLOT_HEIGHT,
  footer: footerProp,
  actionLabel,
  onActionClick,
  onMoreClick,
  hiddenSeries: hiddenProp,
  defaultHiddenSeries,
  onHiddenSeriesChange,
  index: indexProp,
  defaultIndex,
  onIndexChange,
  className,
  ...props
}: RevenueByProductLineChartProps) {
  // the kit's sample (and its caption, label, axis and note) only when no data is given
  const sample = !dataProp
  const data = dataProp ?? sampleRevenueByProductLineData
  // without `series`, your data's first two value keys are the series, labelled by their keys
  const series = React.useMemo(
    () => seriesProp ?? (sample ? sampleRevenueByProductLineSeries : Object.keys(data[0]?.values ?? {}).slice(0, 2).map((key) => ({ key, label: key }))),
    [seriesProp, sample, data],
  )
  const caption = captionProp ?? (sample ? "Churn rate comparison across revenue streams" : undefined)
  const axisLabel = axisLabelProp ?? (sample ? "Churn rate %" : undefined)
  const max = maxProp !== undefined && maxProp > 0 ? maxProp : sample ? SAMPLE_MAX : 100
  const sampleChange = sample && footerProp === undefined ? bestChange(data, series) : undefined
  const n = data.length

  const [hidden, setHidden] = useControllableState({ value: hiddenProp, defaultValue: defaultHiddenSeries ?? NONE, onChange: onHiddenSeriesChange })
  const [indexValue, setIndex] = useControllableState<number | null>({
    value: indexProp,
    defaultValue: defaultIndex ?? null,
    onChange: (next) => onIndexChange?.(next, next !== null ? (data[next] ?? null) : null),
  })
  const ticks = React.useMemo(() => Array.from({ length: TICK_COUNT }, (_, i) => (max * i) / (TICK_COUNT - 1)), [max])
  const [plotRef, plot] = useChartSize<HTMLDivElement>({ width: PLOT_WIDTH, height: plotHeight })
  const width = plot.width || PLOT_WIDTH
  const chart = React.useMemo(() => layoutChart(data, series, hidden, max, width, plotHeight), [data, series, hidden, max, width, plotHeight])
  const { barWidth, groups, dividers, columns, pitch, level } = chart
  const valueSize = barWidth >= VALUE_MIN_BAR ? "large" : barWidth >= VALUE_MIN_BAR_SMALL ? "small" : "none"
  const smallLabels = pitch < LABEL_SMALL_PITCH

  const [hovered, setHovered] = React.useState<number | null>(null)
  const selected = indexValue !== null && n ? Math.min(Math.max(Math.round(indexValue), 0), n - 1) : null
  const active = hovered !== null && hovered < n ? hovered : selected
  const datum = active !== null ? data[active] : undefined
  const group = active !== null ? groups[active] : undefined
  const tooltip: TooltipText | undefined = datum
    ? {
        title: datum.label,
        rows: series.flatMap((s, j) => (hidden.includes(s.key) ? [] : [{ key: s.key, label: s.label, value: finite(datum.values[s.key]), color: markColor(colorOf(s, j), toneOf(s, j)) }])),
      }
    : undefined

  // The tooltip sits right of the group's bars, or left of them when it would run past the plot, its top 6px under the
  // taller bar's top. Its size is measured on an invisible copy that holds the final text.
  const [sizerRef, sizer] = useChartSize<HTMLSpanElement>({ width: 150, height: 74 })
  const tipWidth = sizer.width + TIP_PADDING_X
  const tipHeight = sizer.height + TIP_PADDING_Y
  const flipped = group ? Math.round(group.right + TIP_GAP) + tipWidth > width : false
  const tipLeft = group ? (flipped ? Math.max(0, Math.round(group.left - TIP_GAP - tipWidth)) : Math.round(group.right + TIP_GAP)) : 0
  const tipTop = group ? Math.round(Math.min(Math.max(group.top + TIP_DROP, 0), Math.max(0, plotHeight - tipHeight))) : 0
  // a long label wraps inside the plot instead of running out of the card
  const tipMaxWidth = Math.max(120, width - TIP_PADDING_X)

  const reduced = useReducedMotion()
  const root = React.useRef<HTMLDivElement>(null)
  const tipRef = React.useRef<HTMLDivElement>(null)
  const figureRef = React.useRef<HTMLSpanElement>(null)
  const all = (selector: string) => Array.from(root.current?.querySelectorAll<HTMLElement>(selector) ?? [])
  // what the entrance's callbacks need at play time
  const latest = React.useRef({ formatValue, sampleChange })
  useIsomorphicLayoutEffect(() => {
    latest.current = { formatValue, sampleChange }
  })

  // Entrance, once the card is in view: the legend's dots pop, the grid lines draw in and the axis and the dividers grow
  // up, the labels come in, the bars grow from the axis one group after another with their values riding up on them and
  // counting, and the note's icon pops (the sample's figure counts up).
  useChartEntrance(root, (timeline) => {
    const format = (value: number) => latest.current.formatValue(value)
    const bars = all('[data-slot="revenue-by-product-line-chart-bar"]')
    const figure = figureRef.current
    const dots = all('[data-slot="chart-legend-dot"]')
    if (dots.length) timeline.add(dots, { scale: { from: 0.4 }, opacity: { from: 0 }, duration: 600, ease: "outBack(2)", delay: stagger(90) }, 0)
    timeline
      .add(all('[data-slot="revenue-by-product-line-chart-grid-line"]'), { x2: { from: 0 }, duration: 900, ease: "outQuad", delay: stagger(45, { from: "last" }) }, 100)
      .add(all('[data-slot="revenue-by-product-line-chart-divider"]'), { y1: { from: plotHeight }, duration: 900, ease: "outExpo", delay: stagger(80) }, 100)
      .add(all('[data-slot="revenue-by-product-line-chart-tick"]'), { opacity: { from: 0 }, translateX: { from: -4 }, duration: 600, ease: "outQuad", delay: stagger(45, { from: "last" }) }, 200)
    const labels = all('[data-slot="revenue-by-product-line-chart-axis-label"] > span')
    if (labels.length) timeline.add(labels, { opacity: { from: 0 }, translateY: { from: 4 }, duration: 600, ease: "outQuad", delay: stagger(LINE_STAGGER) }, 300)
    for (const bar of bars) {
      const i = Number(bar.dataset.line)
      const j = Number(bar.dataset.position)
      const at = BARS_AT + i * LINE_STAGGER + j * BAR_STAGGER
      timeline.add(bar, { height: { from: 0 }, duration: GROW, ease: "outExpo" }, at)
      const value = bar.parentElement?.querySelector<HTMLElement>('[data-slot="revenue-by-product-line-chart-value"]')
      if (value) {
        const counter = { t: 0 }
        const count = () => (value.textContent = format(Number(value.dataset.value) * counter.t))
        count()
        timeline
          .add(value, { opacity: { from: 0 }, duration: 400, ease: "outQuad" }, at)
          .add(counter, { t: [0, 1], duration: GROW, ease: "outExpo", onUpdate: count, onComplete: () => (value.textContent = format(Number(value.dataset.value))) }, at)
      }
    }
    const notes = all('[data-slot="revenue-by-product-line-chart-note-icon"]')
    if (notes.length) timeline.add(notes, { scale: { from: 0.6 }, opacity: { from: 0 }, duration: 700, ease: "outBack(1.8)" }, 500)
    if (figure) {
      const counter = { t: 0 }
      const count = () => (figure.textContent = defaultFormatValue(Math.abs(latest.current.sampleChange ?? 0) * counter.t))
      count()
      timeline.add(counter, { t: [0, 1], duration: 1400, ease: "outExpo", onUpdate: count }, 600)
    }
    return () => {
      if (figure) figure.textContent = defaultFormatValue(Math.abs(latest.current.sampleChange ?? 0))
      for (const value of all('[data-slot="revenue-by-product-line-chart-value"]')) value.textContent = format(Number(value.dataset.value))
    }
  })

  // A new layout (a series turned off or on, a new axis or new data) slides every bar from where it was and grows or
  // shrinks it from its height on screen (React has already set the new one, so the heights on screen are kept here);
  // a resize just redraws.
  const placed = groups.map((g) => g.bars.map((bar) => ({ x: bar.x, height: bar.height })))
  const placedKey = placed.map((g) => g.map((bar) => `${bar.x},${bar.height}`).join(";")).join("|")
  const lastLayout = React.useRef({ placed, width })
  const onScreen = React.useRef(new Map<string, number>())
  useIsomorphicLayoutEffect(() => {
    const before = lastLayout.current
    lastLayout.current = { placed, width }
    const heights = onScreen.current
    for (const bar of all('[data-slot="revenue-by-product-line-chart-bar"]')) {
      const i = Number(bar.dataset.line)
      const j = Number(bar.dataset.position)
      const key = `${i}-${j}`
      const from = before.placed[i]?.[j]
      const to = placed[i]?.[j]
      if (!to) continue
      const start = heights.get(key) ?? from?.height ?? to.height
      heights.set(key, to.height)
      if (reduced || before.width !== width || !from) continue
      const column = bar.parentElement
      if (column && from.x !== to.x)
        animate(column, { translateX: [from.x - to.x + Number(utils.get(column, "translateX", false)), 0], duration: MORPH, ease: "outExpo", onComplete: releaseStyles("transform") })
      if (start !== to.height)
        animate(bar, {
          height: [start, to.height],
          duration: MORPH,
          ease: "outExpo",
          onUpdate: () => heights.set(key, parseFloat(bar.style.height) || 0),
          onComplete: () => heights.set(key, to.height),
        })
    }
  }, [placedKey, width, reduced])

  // The tooltip slides to the new group; when it changes sides it pops in again.
  const tipOn = !!tooltip
  const lastTip = React.useRef({ tipLeft, tipTop, flipped, width, on: tipOn })
  useIsomorphicLayoutEffect(() => {
    const before = lastTip.current
    lastTip.current = { tipLeft, tipTop, flipped, width, on: tipOn }
    const tip = tipRef.current
    if (!tip || reduced || before.width !== width) return
    if (!before.on || before.flipped !== flipped) {
      animate(tip, { opacity: [0, 1], scale: [0.94, 1], translateY: [4, 0], duration: 300, ease: "outQuad", onComplete: releaseStyles("opacity", "transform") })
      return
    }
    if (before.tipLeft === tipLeft && before.tipTop === tipTop) return
    animate(tip, {
      translateX: [before.tipLeft - tipLeft + Number(utils.get(tip, "translateX", false)), 0],
      translateY: [before.tipTop - tipTop + Number(utils.get(tip, "translateY", false)), 0],
      duration: 450,
      ease: "outExpo",
      onComplete: releaseStyles("transform"),
    })
  }, [tipLeft, tipTop, flipped, width, tipOn, reduced])

  // A new axis fades its labels in again.
  const ticksKey = ticks.join(";")
  const lastTicks = React.useRef(ticksKey)
  useIsomorphicLayoutEffect(() => {
    const before = lastTicks.current
    lastTicks.current = ticksKey
    if (before === ticksKey || reduced) return
    animate(all('[data-slot="revenue-by-product-line-chart-tick"]'), { opacity: [0, 1], translateX: [-4, 0], duration: 500, delay: stagger(35, { from: "last" }), ease: "outQuad", onComplete: releaseStyles("opacity", "transform") })
  }, [ticksKey, reduced])

  const toggle = (key: string) => setHidden(hidden.includes(key) ? hidden.filter((other) => other !== key) : [...hidden, key])
  const select = (next: number | null) => setIndex(next === null || !n ? null : Math.min(Math.max(next, 0), n - 1))
  const onGroupKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, i: number) => {
    if (event.key === "Escape") {
      setHovered(null)
      select(null)
      return
    }
    const next = ({ ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: n - 1 } as Record<string, number>)[event.key]
    if (next === undefined || !n) return
    event.preventDefault()
    const target = Math.min(Math.max(next, 0), n - 1)
    setHovered(null)
    select(target)
    root.current?.querySelectorAll<HTMLButtonElement>('[data-slot="revenue-by-product-line-chart-line"]')[target]?.focus()
  }
  const describe = (d: RevenueByProductLineDatum) => `${d.label}: ${series.map((s) => `${s.label} ${formatValue(finite(d.values[s.key]))}`).join(", ")}`

  const gridDash = fittedDash(width, 5, 5)
  const focusable = selected ?? 0
  const footer =
    footerProp !== undefined ? (
      footerProp
    ) : sampleChange !== undefined ? (
      <>
        Top quartile companies achieve up to{" "}
        <span ref={figureRef} className="mc-rbl-figure">
          {defaultFormatValue(Math.abs(sampleChange))}
        </span>{" "}
        {sampleChange < 0 ? "higher" : "lower"} churn than industry averages.
      </>
    ) : null
  const hasFooter = footer !== null && footer !== false && footer !== ""
  const hasAction = !!onActionClick

  return (
    <ChartCard ref={root} role="group" aria-label={title} className={cn("w-full gap-0 p-0", className)} {...props}>
      <div className="mc-rbl-header flex items-center gap-2 p-5 pb-[19px]">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {/* the padding keeps the descenders out of truncate's clip (the text styles have a line height of 1) */}
          <p className="mc-typo-heading-01-semibold mc-fg-loud -my-0.5 truncate py-0.5">{title}</p>
          {caption && <p className="mc-typo-label-02-medium mc-fg-soft -my-0.5 truncate py-0.5">{caption}</p>}
        </div>
        {onMoreClick && (
          <ChartButton size="icon" corner="rounded" aria-label="More options" onClick={onMoreClick}>
            <DotsHorizontalIcon />
          </ChartButton>
        )}
      </div>

      {(axisLabel || series.length > 0) && (
        <div className="flex flex-wrap items-start gap-x-4 gap-y-2 px-5 py-4">
          {axisLabel ? <p className="mc-typo-label-02-regular mc-fg-normal min-w-0 flex-1">{axisLabel}</p> : <span className="flex-1" />}
          {series.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {series.map((s, j) => {
                const off = hidden.includes(s.key)
                return (
                  <button
                    key={s.key}
                    type="button"
                    data-slot="revenue-by-product-line-chart-legend-item"
                    aria-pressed={!off}
                    onClick={() => toggle(s.key)}
                    className="mc-rbl-legend-item cursor-pointer"
                  >
                    <span data-off={off || undefined} className="mc-rbl-legend-inner flex items-center gap-2">
                      <ChartLegendDot style={seriesStyle(colorOf(s, j), toneOf(s, j))} />
                      <span className="mc-typo-label-02-medium mc-hug-w mc-fg-soft whitespace-nowrap">{s.label}</span>
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col gap-5 p-5">
        <div className="flex items-start gap-3">
          {/* Figma "Y Axis Labels": 28px wide (wider labels widen it), spread over the plot's height */}
          <div aria-hidden className="mc-rbl-ticks flex shrink-0 flex-col justify-between" style={{ height: plotHeight }}>
            {[...ticks].reverse().map((tick) => (
              <span key={tick} data-slot="revenue-by-product-line-chart-tick" className="mc-typo-label-02-regular mc-fg-soft whitespace-nowrap">
                {formatValue(tick)}
              </span>
            ))}
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <div ref={plotRef} data-slot="revenue-by-product-line-chart-plot" className="relative" style={{ height: plotHeight }} onPointerLeave={() => setHovered(null)}>
              <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
                {/* Figma "Grid Line": 1px at each tick's level, dashed 5/5; the axis solid */}
                {ticks.map((tick, i) => (
                  <line
                    key={i}
                    data-slot="revenue-by-product-line-chart-grid-line"
                    x1={0}
                    x2={width}
                    y1={level(tick) + 0.5}
                    y2={level(tick) + 0.5}
                    className={i === 0 ? "mc-rbl-axis-line" : "mc-rbl-grid-line"}
                    {...(i === 0 ? {} : gridDash)}
                  />
                ))}
                {/* the y axis, then the lines between the groups */}
                <line data-slot="revenue-by-product-line-chart-divider" x1={0.5} x2={0.5} y1={0} y2={plotHeight} className="mc-rbl-axis-line" />
                {dividers.map((x, i) => (
                  <line key={i} data-slot="revenue-by-product-line-chart-divider" x1={x + 0.5} x2={x + 0.5} y1={0} y2={plotHeight} className="mc-rbl-grid-line" />
                ))}
              </svg>

              <div aria-hidden className="pointer-events-none absolute inset-0">
                {groups.map((g, i) =>
                  g.bars.map((bar, j) => {
                    const s = series[j]
                    const tone = toneOf(s, j)
                    const left = Math.floor(bar.x)
                    const fraction = Math.round((bar.x - left) * 1000) / 1000
                    const dim = active !== null && active !== i
                    return (
                      <div
                        key={`${i}-${s.key}`}
                        data-slot="revenue-by-product-line-chart-column"
                        className={cn("mc-rbl-column absolute flex flex-col items-center", bar.off && "opacity-0")}
                        // a whole-pixel left plus the fraction as a translate: the edges anti-alias like Figma's
                        style={{ ...seriesStyle(colorOf(s, j), tone), left, bottom: 1, width: barWidth, gap: VALUE_GAP, translate: fraction ? `${fraction}px 0` : undefined }}
                      >
                        <BarValue
                          value={bar.value}
                          format={formatValue}
                          tone={tone}
                          className={cn("mc-rbl-value", valueSize === "small" && "mc-rbl-value-sm", valueSize === "none" && "invisible", dim && "mc-rbl-dim")}
                        />
                        <span
                          data-slot="revenue-by-product-line-chart-bar"
                          data-line={i}
                          data-position={j}
                          data-tone={tone}
                          className={cn("mc-rbl-bar relative w-full shrink-0", dim && "mc-rbl-dim")}
                          style={{ height: bar.height }}
                        >
                          {/* Figma's white inner glow, then its 1px inside stroke fading out downward */}
                          <span className="mc-rbl-bar-glow absolute inset-0" />
                          <span className="mc-rbl-bar-stroke absolute inset-0" />
                        </span>
                      </div>
                    )
                  }),
                )}
              </div>

              <div role="group" aria-label={axisLabel ? `${axisLabel} by group` : `${title} values`}>
                {columns.map((column, i) => (
                  <button
                    key={i}
                    type="button"
                    data-slot="revenue-by-product-line-chart-line"
                    aria-label={describe(data[i])}
                    aria-pressed={i === selected}
                    tabIndex={i === focusable ? 0 : -1}
                    onPointerEnter={() => setHovered(i)}
                    onClick={() => select(i === selected ? null : i)}
                    onKeyDown={(event) => onGroupKeyDown(event, i)}
                    className="mc-rbl-hit absolute inset-y-0 cursor-pointer"
                    style={{ left: column.left, width: column.width }}
                  >
                    {/* keyboard focus rings the group's bars */}
                    <span
                      aria-hidden
                      className="mc-rbl-focus pointer-events-none absolute"
                      style={{ left: groups[i].left - column.left - 8, width: groups[i].right - groups[i].left + 16, top: Math.max(0, groups[i].top - 32), bottom: -4 }}
                    />
                  </button>
                ))}
              </div>

              {tooltip && (
                <div
                  ref={tipRef}
                  aria-hidden
                  data-slot="revenue-by-product-line-chart-tooltip"
                  className="mc-rbl-tip pointer-events-none absolute z-10 flex flex-col items-start gap-2 overflow-hidden px-3 py-2 whitespace-nowrap"
                  style={{ left: tipLeft, top: tipTop, maxWidth: tipMaxWidth + TIP_PADDING_X }}
                >
                  <TooltipRows text={tooltip} format={formatValue} counting />
                </div>
              )}
              {/* the same rows with their final text, measured to place the tooltip (the visible ones change width while they count) */}
              {tooltip && (
                <span
                  ref={sizerRef}
                  aria-hidden
                  className="pointer-events-none invisible absolute left-0 top-0 flex flex-col items-start gap-2 whitespace-nowrap"
                  style={{ maxWidth: tipMaxWidth }}
                >
                  <TooltipRows text={tooltip} format={formatValue} />
                </span>
              )}
            </div>

            {/* each group's label centred under its bars, up to two lines, the full text in its title */}
            <div className="mc-rbl-axis">
              {groups.map((g, i) => {
                const labelWidth = Math.max(24, Math.min(pitch - 6, 2 * Math.min(g.centre, width - g.centre) + 24))
                return (
                  <span key={`${i}-${data[i].label}`} data-slot="revenue-by-product-line-chart-axis-label" className="mc-rbl-axis-label" style={{ left: g.centre }}>
                    <span
                      title={data[i].label}
                      data-active={active === i || undefined}
                      className={cn("mc-typo-label-02-regular mc-rbl-axis-text", smallLabels && "mc-rbl-axis-text-sm")}
                      style={{ width: labelWidth }}
                    >
                      {data[i].label}
                    </span>
                  </span>
                )
              })}
            </div>
          </div>
        </div>

        {(hasFooter || hasAction) && (
          <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
            {hasFooter && (
              <div className="mc-rbl-note flex flex-1 items-start gap-3">
                <span data-slot="revenue-by-product-line-chart-note-icon" className="mc-rbl-note-icon flex shrink-0 items-center justify-center rounded-full">
                  <LineChartUpIcon />
                </span>
                <p className="mc-typo-description-02-medium mc-rbl-note-text mc-fg-normal min-w-0 flex-1">{footer}</p>
              </div>
            )}
            {hasFooter && hasAction && <span aria-hidden className="mc-rbl-divider shrink-0" />}
            {hasAction && (
              <div className="mc-rbl-action flex shrink-0 items-start gap-3">
                {actionLabel && <p className="mc-typo-description-02-medium mc-rbl-note-text mc-fg-normal min-w-0 flex-1">{actionLabel}</p>}
                <ChartButton size="icon" corner="rounded" aria-label={actionLabel || "Open"} onClick={onActionClick} className="mc-rbl-arrow">
                  <ArrowUpRightIcon />
                </ChartButton>
              </div>
            )}
          </div>
        )}
      </div>
    </ChartCard>
  )
}

export {
  RevenueByProductLineChart,
  sampleRevenueByProductLineData,
  sampleRevenueByProductLineSeries,
  type RevenueByProductLineChartProps,
  type RevenueByProductLineDatum,
  type RevenueByProductLineSeries,
}
