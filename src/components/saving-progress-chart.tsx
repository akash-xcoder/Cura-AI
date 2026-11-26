// "Saving Progress Chart" of the mebius charts kit (src/components/saving-progress-chart.tsx), ported to this app the
// way average-sales-chart.tsx is: React 18, Tailwind v3 with the kit's tokens and utilities as plain CSS
// (saving-progress-chart.css on top of average-sales-chart.css), the app's purple, ink scale and Inter. The data is
// generalised: the kit's goal / saved / forecast become a `value` (0–100) and up to four free `stats`, the money
// formatting becomes `formatValue` / `formatChange` / a per-stat `format`, and the ⋯ button only renders with
// `onMoreClick`.

import { animate, stagger, utils, type Timeline } from "animejs"
import * as React from "react"

import { ChartButton } from "@/components/chart-ui/chart-button"
import { ChartCard } from "@/components/chart-ui/chart-card"
import { ChartChangeBadge } from "@/components/chart-ui/chart-change-badge"
import { DotsHorizontalIcon } from "@/components/chart-ui/chart-icons"
import { ChartSwatch, ChartTooltipLines, PiggyBankIcon, type ChartSwatchTone } from "@/components/chart-ui/saving-progress-parts"
import { releaseStyles, useChartEntrance, useCountUp, useIsomorphicLayoutEffect, useReducedMotion } from "@/hooks/use-chart-motion"
import { useChartSize } from "@/hooks/use-chart-size"
import { formatCurrency, formatNumber, formatPercent } from "@/lib/chart-format"
import { cn } from "@/utils/cn"

import "./saving-progress-chart.css"

type SavingProgressStat = {
  /** The text beside the swatch ("Agreed to visit"). */
  label: string
  /**
   * The figure under it. A number counts up (and counts to a new value) through `format`; anything else (a word, an
   * element) is shown as is.
   */
  value: React.ReactNode
  /** The swatch colour: the app's brand, green, red, amber or blue. Without it the swatch is the kit's neutral grey. */
  tone?: ChartSwatchTone
  /** Formats a numeric `value`, also the in-between values while it counts. Default: a rounded number ("1,234"). */
  format?: (value: number) => string
}

type SavingProgressChartProps = Omit<React.ComponentPropsWithoutRef<"div">, "children" | "title"> & {
  title?: string
  /** The glyph in the brand tile before the title (12px, white). `null` hides the tile. The sample has the kit's piggy bank. */
  icon?: React.ReactNode
  /** The line under the title ("8 of 12 past-due patients reached by the AI agent"). It wraps on a narrow card. */
  subtitle?: React.ReactNode
  /** The share done, 0–100: the big figure, and how many of the bars are filled. Without it the kit's sample is drawn. */
  value?: number
  /** Formats the big figure and the tooltip's shares (also the in-between values while they count). Default: "26%". */
  formatValue?: (value: number) => string
  /** The change since the last period, in points. Undefined (or null) hides the badge. Below zero the badge is red. */
  change?: number | null
  /** Formats the change in the badge; it gets the absolute value (the arrow shows the direction). Default: "2.64%" / "8%". */
  formatChange?: (value: number) => string
  /** Text after the change badge. */
  changeLabel?: string
  /** A line under the big figure ("Of monthly saving goals" in the sample). Hidden when not given. */
  caption?: string
  /** The figures under the bars, up to four. On a card too narrow for them on one line they wrap into two columns. */
  stats?: SavingProgressStat[]
  /** How many bars the meter has; each stands for an equal share and fills once the value reaches it. */
  bars?: number
  /** Height of the bars in px (default 60, the kit's). */
  plotHeight?: number
  /** Called by the ⋯ button, which is only drawn when this is given. */
  onMoreClick?: () => void
  /** Locale of the default number formats. */
  locale?: string
}

// Figma geometry ("Saving Progress Chart" 1473:77146)
const METER_WIDTH = 556
const METER_HEIGHT = 60
const BAR_WIDTH = 12 // 42 bars, 12 × 60, spread across the meter (13.27px apart at 556px)…
const BAR_RADIUS = 2
const MIN_GAP = 1 // …at least 1px apart: on a narrow card they narrow instead
const TIP_GAP = 8 // the tooltip ends 8px above the meter
const TIP_PADDING_X = 24 // its 12px side padding, twice
const TIP_PADDING_Y = 16 // and its 8px top and bottom padding
const BARS_AT = 450
const BAR_STAGGER = 55

const round = (n: number) => Math.round(n * 1000) / 1000
const defaultFormatValue = (value: number) => `${Math.round(value)}%`

// The kit's sample: $5,238.10 of a $20,000 goal saved, 2.64% up on last month, the goal reached 3 days early.
const SAMPLE_GOAL = 20000
const SAMPLE_SAVED = 5238.1
const sampleSavingProgressStats: SavingProgressStat[] = [
  { label: "Monthly goals", value: SAMPLE_GOAL, format: (v) => formatCurrency(v, { maximumFractionDigits: 0 }) },
  { label: "Saved so far", value: SAMPLE_SAVED, tone: "brand", format: (v) => formatCurrency(v) },
  { label: "Est completion", value: <span className="mc-sp-accent">3 days early</span>, tone: "blue" },
]
const sampleSubtitle = (
  <>
    You’re on track to reach your saving target <span className="mc-sp-accent">3 days early</span>
  </>
)
const NO_STATS: SavingProgressStat[] = []

/** The bars' left edges: spread from edge to edge, 12px wide while there is room for 1px between them. */
function layoutBars(width: number, count: number) {
  const n = Math.max(1, Math.round(Number.isFinite(count) ? count : 1))
  const barWidth = round(Math.max(1, Math.min(BAR_WIDTH, (width - (n - 1) * MIN_GAP) / n)))
  const pitch = n > 1 ? (width - barWidth) / (n - 1) : 0
  const xs = Array.from({ length: n }, (_, i) => round(n > 1 ? i * pitch : (width - barWidth) / 2))
  return { n, barWidth, pitch, xs }
}

/** How many bars are filled: each one once the value reaches its share. */
function filledBars(value: number, n: number) {
  if (!(value > 0)) return 0
  return Math.min(n, Math.floor((value / 100) * n + 1e-9))
}

/** A stat's figure; a number counts to a new value from the one before. */
function StatValue({ value, format, index }: { value: React.ReactNode; format: (value: number) => string; index?: number }) {
  const ref = React.useRef<HTMLParagraphElement>(null)
  const numeric = typeof value === "number" && Number.isFinite(value)
  useCountUp(ref, numeric ? (value as number) : 0, format, { enabled: numeric, duration: 900 })
  return (
    <p
      ref={index === undefined ? undefined : ref}
      data-slot={index === undefined ? undefined : "saving-progress-chart-stat-value"}
      data-index={index}
      className="mc-typo-heading-01-semibold mc-hug-w mc-fg-loud mc-sp-stat-value"
    >
      {numeric ? format(value as number) : typeof value === "number" ? "–" : value}
    </p>
  )
}

/** The stats with their dividers; `measure` draws the invisible one-line copy that is measured to choose the layout. */
function StatRow({ stats, formatFor, measure }: { stats: SavingProgressStat[]; formatFor: (stat: SavingProgressStat) => (value: number) => string; measure?: boolean }) {
  return (
    <>
      {stats.map((stat, i) => (
        <React.Fragment key={`${stat.label}#${i}`}>
          {i > 0 && <span aria-hidden data-slot={measure ? undefined : "saving-progress-chart-stat-divider"} className="mc-sp-stat-divider" />}
          <div data-slot={measure ? undefined : "saving-progress-chart-stat"} className="flex min-w-0 flex-col gap-3">
            <div className="flex items-start gap-2">
              <ChartSwatch tone={stat.tone} className="mc-sp-stat-swatch" />
              <span className="mc-typo-label-03-medium mc-hug-w mc-fg-normal mc-sp-stat-label min-w-0">{stat.label}</span>
            </div>
            <StatValue value={stat.value} format={formatFor(stat)} index={measure ? undefined : i} />
          </div>
        </React.Fragment>
      ))}
    </>
  )
}

/**
 * The kit's "Saving Progress Chart": a title in a brand tile over a status line, the share done in big figures with its
 * change since last period, a meter of 42 bars that fill in the brand colour up to the share, and up to four stats.
 * Hover, drag or arrow along the meter: each bar shows the share it stands for and how far there is still to go to
 * it. Animated with anime.js: the tile pops, the divider draws, the numbers count up, the bars rise and fill one after
 * another, the stats come in; new figures fill or empty the bars while the numbers count. With prefers-reduced-motion
 * nothing animates.
 */
function SavingProgressChart({
  title = "Saving progress",
  icon: iconProp,
  subtitle: subtitleProp,
  value: valueProp,
  formatValue = defaultFormatValue,
  change: changeProp,
  formatChange: formatChangeProp,
  changeLabel = "Vs last month",
  caption: captionProp,
  stats: statsProp,
  bars = 42,
  plotHeight = METER_HEIGHT,
  onMoreClick,
  locale = "en-US",
  className,
  ...props
}: SavingProgressChartProps) {
  // the kit's sample, recoloured, when no value is given
  const sample = valueProp === undefined
  const icon = iconProp === undefined ? (sample ? <PiggyBankIcon /> : null) : iconProp
  const subtitle = subtitleProp ?? (sample ? sampleSubtitle : null)
  const caption = captionProp ?? (sample ? "Of monthly saving goals" : undefined)
  const stats = statsProp ?? (sample ? sampleSavingProgressStats : NO_STATS)
  const rawValue = sample ? (SAMPLE_SAVED / SAMPLE_GOAL) * 100 : valueProp
  const value = Number.isFinite(rawValue) ? Math.max(0, rawValue as number) : 0
  const rawChange = sample && changeProp === undefined ? 2.64 : changeProp
  const change = typeof rawChange === "number" && Number.isFinite(rawChange) ? rawChange : null

  const [meterRef, meter] = useChartSize<HTMLDivElement>({ width: METER_WIDTH, height: plotHeight })
  const width = meter.width || METER_WIDTH
  const { n, barWidth, pitch, xs } = React.useMemo(() => layoutBars(width, bars), [width, bars])
  const filled = filledBars(value, n)

  const wholeChange = change === null || Number.isInteger(change)
  const changeText = React.useCallback(
    (v: number) => {
      const abs = Math.abs(v)
      if (formatChangeProp) return formatChangeProp(abs)
      const digits = wholeChange ? 0 : 2
      return formatPercent(abs, { locale, maximumFractionDigits: digits, minimumFractionDigits: digits })
    },
    [formatChangeProp, wholeChange, locale],
  )
  const defaultStatFormat = React.useCallback((v: number) => formatNumber(v, { locale }), [locale])
  const formatFor = (stat: SavingProgressStat) => stat.format ?? defaultStatFormat

  // The bar under the pointer (or picked with the keys) and what it stands for. The last one is kept after the pointer
  // leaves, so the tooltip can fade out with its text.
  const [inspect, setInspect] = React.useState({ bar: -1, on: false })
  const setInspected = (bar: number | null) => setInspect((current) => (bar === null ? { ...current, on: false } : { bar, on: true }))
  const k = inspect.bar >= 0 ? Math.min(inspect.bar, n - 1) : null
  const active = inspect.on ? k : null
  const shareAt = (i: number) => ((i + 1) / n) * 100
  const toGoAt = (i: number) => Math.max(0, shareAt(i) - value)
  const tooltip = k !== null ? { label: formatValue(shareAt(k)), value: toGoAt(k) > 0.005 ? `${formatValue(toGoAt(k))} to go` : "Reached" } : null
  const [sizerRef, sizer] = useChartSize<HTMLSpanElement>({ width: 120, height: 38 })
  const tipWidth = sizer.width + TIP_PADDING_X
  const tipHeight = sizer.height + TIP_PADDING_Y
  const tipLeft = k !== null ? Math.round(Math.min(Math.max(xs[k] + barWidth / 2 - tipWidth / 2, 0), Math.max(0, width - tipWidth))) : 0

  // The stats spread on one line while they fit (an invisible one-line copy is measured), else two columns.
  const [statsRef, statsBox] = useChartSize<HTMLDivElement>({ width: METER_WIDTH, height: 0 })
  const [statsSizerRef, statsNatural] = useChartSize<HTMLDivElement>({ width: 0, height: 0 })
  const statsLayout = statsNatural.width <= statsBox.width + 0.5 ? "row" : "grid"

  const reduced = useReducedMotion()
  const root = React.useRef<HTMLDivElement>(null)
  const progressRef = React.useRef<HTMLParagraphElement>(null)
  const changeRef = React.useRef<HTMLSpanElement>(null)
  const tipRef = React.useRef<HTMLDivElement>(null)
  const texts = { progress: formatValue(value), change: change !== null ? changeText(change) : "" }
  // what the entrance's counters need when they run (new figures may come in before it is done)
  const latest = React.useRef({ value, change: change ?? 0, texts, formatValue, changeText, stats, formatFor })
  useIsomorphicLayoutEffect(() => {
    latest.current = { value, change: change ?? 0, texts, formatValue, changeText, stats, formatFor }
  })
  const all = (selector: string) => Array.from(root.current?.querySelectorAll<HTMLElement | SVGElement>(selector) ?? [])

  // New figures count from the previous ones.
  useCountUp(progressRef, value, formatValue, { duration: 800 })
  useCountUp(changeRef, change ?? 0, changeText, { duration: 800 })

  // Entrance, once the card is in view: the tile pops and the title steps in, the divider draws across, the badge pops
  // and its change counts, the bars rise from left to right, then the filled ones fill one after another while the
  // percentage counts along with them; the stats come in under the bars and their numbers count up.
  useChartEntrance(root, (timeline: Timeline) => {
    const els = { progress: progressRef.current, change: changeRef.current }
    const statEls = all('[data-slot="saving-progress-chart-stat-value"]') as HTMLElement[]
    const counter = { fill: 0, change: 0, stats: 0 }
    const count = () => {
      const now = latest.current
      if (els.progress) els.progress.textContent = now.formatValue(now.value * counter.fill)
      if (els.change) els.change.textContent = now.changeText(now.change * counter.change)
      statEls.forEach((el) => {
        const stat = now.stats[Number(el.dataset.index)]
        if (stat && typeof stat.value === "number" && Number.isFinite(stat.value)) el.textContent = now.formatFor(stat)(stat.value * counter.stats)
      })
    }
    count()
    const add = (selector: string, params: Parameters<typeof animate>[1], at: number) => {
      const targets = all(selector)
      if (targets.length) timeline.add(targets, params, at)
    }
    const fillSpan = Math.max(600, (filled - 1) * BAR_STAGGER + 450)
    add('[data-slot="saving-progress-chart-icon"]', { scale: { from: 0.6 }, opacity: { from: 0 }, duration: 700, ease: "outBack(1.8)" }, 0)
    add('[data-slot="saving-progress-chart-heading"]', { opacity: { from: 0 }, translateY: { from: 6 }, duration: 600, ease: "outQuad", delay: stagger(90) }, 60)
    add('[data-slot="saving-progress-chart-divider"]', { scaleX: { from: 0 }, duration: 900, ease: "outExpo" }, 150)
    timeline.add(counter, { fill: [0, 1], duration: fillSpan, ease: "outQuad", onUpdate: count }, BARS_AT)
    timeline.add(counter, { change: [0, 1], duration: 1100, ease: "outExpo", onUpdate: count }, 300)
    add('[data-slot="chart-change-badge"]', { opacity: { from: 0 }, scale: { from: 0.8 }, duration: 550, ease: "outBack(1.8)" }, 300)
    add('[data-slot="chart-change-badge"] svg', { translateY: { from: 3 }, rotate: { from: -90 }, duration: 700, ease: "outBack(1.6)" }, 350)
    add('[data-slot="saving-progress-chart-note"]', { opacity: { from: 0 }, translateY: { from: 4 }, duration: 500, ease: "outQuad", delay: stagger(80) }, 380)
    add('[data-slot="saving-progress-chart-track"]', { opacity: { from: 0 }, scaleY: { from: 0.3 }, duration: 500, ease: "outQuad", delay: stagger(8) }, 280)
    add('[data-slot="saving-progress-chart-bar"][data-filled]', { scaleY: { from: 0 }, duration: 650, ease: "outExpo", delay: stagger(BAR_STAGGER) }, BARS_AT)
    add('[data-slot="saving-progress-chart-stat"]', { opacity: { from: 0 }, translateY: { from: 6 }, duration: 600, ease: "outQuad", delay: stagger(110) }, 600)
    add('[data-slot="saving-progress-chart-stat-divider"]', { scaleY: { from: 0 }, duration: 600, ease: "outExpo", delay: stagger(110) }, 700)
    timeline.add(counter, { stats: [0, 1], duration: 1300, ease: "outExpo", onUpdate: count }, 650)
    return () => {
      const now = latest.current
      if (els.progress) els.progress.textContent = now.texts.progress
      if (els.change) els.change.textContent = now.texts.change
      counter.stats = 1
      statEls.forEach((el) => {
        const stat = now.stats[Number(el.dataset.index)]
        if (stat && typeof stat.value === "number" && Number.isFinite(stat.value)) el.textContent = now.formatFor(stat)(stat.value)
      })
    }
  })

  // New figures fill the bars that are now reached one after another, or empty the ones that no longer are, from the
  // end back. A new number of bars is laid out again without a sweep.
  const lastFilled = React.useRef({ filled, n })
  useIsomorphicLayoutEffect(() => {
    const before = lastFilled.current
    lastFilled.current = { filled, n }
    if (reduced || before.n !== n || before.filled === filled) return
    const shapes = all('[data-slot="saving-progress-chart-bar"]')
    if (filled > before.filled) {
      animate(shapes.slice(before.filled, filled), { scaleY: [0, 1], duration: 550, ease: "outExpo", delay: stagger(35), onComplete: releaseStyles("transform") })
      return
    }
    const emptied = shapes.slice(filled, before.filled).reverse()
    if (!emptied.length) return
    // they are already hidden by React: keep them up while they drain
    utils.set(emptied, { opacity: 1 })
    animate(emptied, { scaleY: [1, 0], duration: 420, ease: "inQuad", delay: stagger(35), onComplete: releaseStyles("opacity", "transform") })
  }, [filled, n, reduced])

  // The tooltip fades in over the inspected bar and slides along when another bar is inspected.
  const lastTip = React.useRef({ shown: active !== null, left: tipLeft, width })
  useIsomorphicLayoutEffect(() => {
    const before = lastTip.current
    const shown = active !== null
    lastTip.current = { shown, left: tipLeft, width }
    const tip = tipRef.current
    if (!tip || reduced) return
    if (before.shown !== shown) {
      const from = tip.style.opacity === "" ? (shown ? 0 : 1) : Number(tip.style.opacity)
      animate(tip, {
        opacity: [from, shown ? 1 : 0],
        scale: shown ? [0.94, 1] : [1, 0.97],
        translateY: shown ? [4, 0] : [0, 2],
        duration: shown ? 320 : 180,
        ease: shown ? "outBack(1.6)" : "outQuad",
        onComplete: releaseStyles("opacity", "transform"),
      })
      return
    }
    if (shown && before.left !== tipLeft && before.width === width)
      animate(tip, { translateX: [before.left - tipLeft + utils.get(tip, "translateX", false), 0], duration: 380, ease: "outExpo", onComplete: releaseStyles("transform") })
  }, [active, tipLeft, width, reduced])

  // The meter is a slider over the bars: the pointer or the arrow keys pick one, and its tooltip says what it stands for.
  const barAt = (event: React.PointerEvent<HTMLElement>) => {
    const target = event.currentTarget
    const box = target.getBoundingClientRect()
    // CSS zoom scales the box but not the layout
    const zoom = box.width / (target.offsetWidth || box.width || 1) || 1
    const x = (event.clientX - box.left) / zoom
    return n > 1 && pitch > 0 ? Math.min(n - 1, Math.max(0, Math.round((x - barWidth / 2) / pitch))) : 0
  }
  const resting = Math.max(0, filled - 1)
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const at = active ?? resting
    const page = Math.max(1, Math.round(n / 10))
    const next = { ArrowRight: at + 1, ArrowUp: at + 1, ArrowLeft: at - 1, ArrowDown: at - 1, PageUp: at + page, PageDown: at - page, Home: 0, End: n - 1 }[event.key]
    if (event.key === "Escape") {
      setInspected(null)
      return
    }
    if (next === undefined) return
    event.preventDefault()
    setInspected(Math.min(n - 1, Math.max(0, next)))
  }
  const valueAt = (i: number) => `${formatValue(shareAt(i))}: ${toGoAt(i) > 0.005 ? `${formatValue(toGoAt(i))} to go` : "reached"}`

  return (
    <ChartCard ref={root} role="group" aria-label={title} className={cn("w-full", className)} {...props}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col justify-center gap-2">
          <div className="flex min-w-0 items-start gap-2">
            {icon !== null && icon !== false && (
              // Figma: the accent with a white sheen from the top, a 1px accent → darker inside stroke, an inner shadow at
              // the bottom and two drop shadows
              <span data-slot="saving-progress-chart-icon" className="mc-sp-tile relative flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-md">
                <span aria-hidden className="mc-sp-tile-sheen absolute inset-x-0" />
                <span className="relative flex">{icon}</span>
                <span aria-hidden className="mc-sp-tile-shade pointer-events-none absolute inset-0" />
                <span aria-hidden className="mc-sp-tile-stroke pointer-events-none absolute inset-0" />
              </span>
            )}
            {/* the padding keeps the descenders out of truncate's clip (the text styles have a line height of 1) */}
            <p data-slot="saving-progress-chart-heading" className="mc-typo-heading-01-semibold mc-fg-loud -my-0.5 min-w-0 truncate py-0.5">
              {title}
            </p>
          </div>
          {subtitle !== null && subtitle !== undefined && subtitle !== false && (
            <p data-slot="saving-progress-chart-heading" className="mc-typo-label-02-medium mc-fg-soft mc-sp-subtitle">
              {subtitle}
            </p>
          )}
        </div>
        {onMoreClick && (
          <ChartButton corner="rounded" size="icon" aria-label="More options" onClick={onMoreClick}>
            <DotsHorizontalIcon />
          </ChartButton>
        )}
      </div>

      {/* Figma "Divider": 1px Border/Soft across the card */}
      <span aria-hidden data-slot="saving-progress-chart-divider" className="mc-sp-divider" />

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
          <p ref={progressRef} className="mc-sp-figure mc-hug-w mc-fg-loud whitespace-nowrap">
            {texts.progress}
          </p>
          {change !== null && (
            <div className="flex items-end gap-2">
              <ChartChangeBadge value={change} format={changeText} valueRef={changeRef} valueClassName="whitespace-nowrap" />
              {changeLabel && (
                <p data-slot="saving-progress-chart-note" className="mc-typo-label-02-medium mc-hug-w mc-fg-soft whitespace-nowrap">
                  {changeLabel}
                </p>
              )}
            </div>
          )}
        </div>
        {caption && (
          <p data-slot="saving-progress-chart-note" className="mc-typo-label-02-medium mc-hug-w mc-fg-soft">
            {caption}
          </p>
        )}
      </div>

      <div
        ref={meterRef}
        role="slider"
        tabIndex={0}
        aria-label={`${title}: ${texts.progress}`}
        aria-orientation="horizontal"
        aria-valuemin={1}
        aria-valuemax={n}
        aria-valuenow={(active ?? resting) + 1}
        aria-valuetext={valueAt(active ?? resting)}
        data-slot="saving-progress-chart-meter"
        onPointerMove={(event) => setInspected(barAt(event))}
        onPointerLeave={() => setInspected(null)}
        onPointerDown={(event) => setInspected(barAt(event))}
        onFocus={(event) => {
          if (event.currentTarget.matches(":focus-visible")) setInspected(resting)
        }}
        onBlur={() => setInspected(null)}
        onKeyDown={onKeyDown}
        className="mc-sp-meter relative shrink-0 cursor-pointer touch-pan-y"
        style={{ height: plotHeight }}
      >
        <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
          {xs.map((x, i) => {
            // inspecting a bar past the filled ones lights the bars on the way to it; one among them dims the filled
            // bars after it
            const onTheWay = active !== null && i >= filled && i <= active
            const after = active !== null && i < filled && i > active
            return (
              <g key={i}>
                {/* Figma "Bar": 12 × 60, 2px corners, Background/Disable */}
                <rect
                  data-slot="saving-progress-chart-track"
                  data-way={onTheWay || undefined}
                  x={x}
                  y={0}
                  width={barWidth}
                  height={plotHeight}
                  rx={BAR_RADIUS}
                  className="mc-sp-track"
                />
                {/* …and the accent once reached */}
                <rect
                  data-slot="saving-progress-chart-bar"
                  data-filled={i < filled || undefined}
                  data-after={after || undefined}
                  x={x}
                  y={0}
                  width={barWidth}
                  height={plotHeight}
                  rx={BAR_RADIUS}
                  className="mc-sp-bar"
                />
              </g>
            )
          })}
        </svg>

        {tooltip && (
          <div
            ref={tipRef}
            aria-hidden
            data-slot="saving-progress-chart-tooltip"
            data-hidden={active === null || undefined}
            className="mc-sp-tip pointer-events-none absolute z-10 flex flex-col items-start gap-2 overflow-hidden whitespace-nowrap rounded-[10px] px-3 py-2"
            style={{ left: tipLeft, top: -tipHeight - TIP_GAP }}
          >
            <ChartTooltipLines label={tooltip.label} value={tooltip.value} />
          </div>
        )}
        {/* the same lines, measured to place the tooltip */}
        {tooltip && (
          <span ref={sizerRef} aria-hidden className="pointer-events-none invisible absolute left-0 top-0 flex flex-col items-start gap-2 whitespace-nowrap">
            <ChartTooltipLines label={tooltip.label} value={tooltip.value} />
          </span>
        )}
      </div>

      {/* Figma: the stats spread across the card with 1 × 40 dividers between them; when they do not fit on one line
          they make two columns, without the dividers */}
      {stats.length > 0 && (
        <div className="relative">
          <div ref={statsRef} data-layout={statsLayout} className="mc-sp-stats">
            <StatRow stats={stats} formatFor={formatFor} />
          </div>
          <div ref={statsSizerRef} aria-hidden className="mc-sp-stats mc-sp-stats-sizer">
            <StatRow stats={stats} formatFor={formatFor} measure />
          </div>
        </div>
      )}
    </ChartCard>
  )
}

export { SavingProgressChart, sampleSavingProgressStats, type SavingProgressChartProps, type SavingProgressStat }
