// "Income Overview Chart" of the mebius charts kit (src/components/income-overview-chart.tsx), ported to this app the
// way average-sales-chart.tsx was: React 18, Tailwind v3 (the kit's tokens and utilities are plain CSS in
// income-overview-chart.css on top of average-sales-chart.css), the app's purple, ink scale and Inter. The data is
// generalised: each bar is a `{ label, value, max }` read against its own max, the formatters are props, the long
// labels of a clinic funnel go above their bars, every bar can show its count and share, and the ⋯ and "See insight"
// buttons are only drawn when they do something.

import { animate, stagger, utils, type JSAnimation } from "animejs"
import * as React from "react"

import { ChartButton } from "@/components/chart-ui/chart-button"
import { ChartCard } from "@/components/chart-ui/chart-card"
import { ChartChangeBadge } from "@/components/chart-ui/chart-change-badge"
import { DotsHorizontalIcon } from "@/components/chart-ui/chart-icons"
import { ArrowUpRightIcon, barTicks } from "@/components/chart-ui/income-overview-parts"
import { releaseStyles, useChartEntrance, useCountUp, useIsomorphicLayoutEffect, useReducedMotion } from "@/hooks/use-chart-motion"
import { useChartSize } from "@/hooks/use-chart-size"
import { useControllableState } from "@/hooks/use-controllable-state"
import { formatCompactCurrency, formatCurrency, formatNumber, formatPercent } from "@/lib/chart-format"
import { cn } from "@/utils/cn"

import "./income-overview-chart.css"

type IncomeOverviewBar = {
  /** The bar's text ("Q1", "Reminded on WhatsApp"). */
  label: string
  /** The count (or amount) the bar shows. Below zero draws an empty bar. */
  value: number
  /** What the value is read against: the bar's share is value / max. */
  max: number
  /** A stable key when labels repeat or the bars are reordered. */
  id?: string
}

type IncomeOverviewChartProps = Omit<React.ComponentPropsWithoutRef<"div">, "children"> & {
  title?: string
  /** The headline. A number counts up and is formatted with `formatHeadline`; a string is shown as is ("40%"). */
  value?: number | string
  /** The line over the headline ("Back in care"). */
  valueLabel?: string
  /** The badge under the headline: up in the accent, down in red; null or undefined hides it. */
  change?: number | null
  /** The text after the badge ("vs last month"). */
  changeLabel?: string
  /** The bars' heading and the line under it. */
  sectionTitle?: string
  sectionCaption?: string
  /** One bar per entry, top to bottom (up to six fit the card well). Without it the kit's sample is drawn. */
  bars?: IncomeOverviewBar[]
  /**
   * Formats the counts (the bar values, the tag, screen-reader text). Also called with in-between fractions while the
   * tag counts, so round inside it. Default: whole numbers ("1,240"); the sample's whole dollars.
   */
  formatValue?: (value: number) => string
  /** Formats a number `value` (also mid-count). Default: `formatValue`; the sample's "$189,000.00". */
  formatHeadline?: (value: number) => string
  /** Formats the badge's change (its absolute value). Default: `formatValue`. */
  formatChange?: (value: number) => string
  /** Formats the axis values. Default: compact numbers ("20K"), or percentages when the bars have different maxes. */
  formatAxis?: (value: number) => string
  /**
   * Where the labels go: "side" (the kit's, left of the bars), "top" (above each bar, for long labels) or "auto"
   * (side when every label is 6 characters or fewer).
   */
  labelPosition?: "auto" | "side" | "top"
  /**
   * Draws every bar's count and share on its row (above it with top labels, at the track's end with side labels).
   * Default: true with your bars; the sample shows them in the kit's hover tag instead.
   */
  showValues?: boolean
  /** The axis under the bars: 0 → the bars' common max, or 0% → 100% when their maxes differ. Default true. */
  showAxis?: boolean
  /** Height of each bar's track in px (the kit's 42 with side labels, 36 with top labels). */
  barHeight?: number
  /** The kept bar (an index into `bars`), or null. Hover and focus preview one. */
  index?: number | null
  defaultIndex?: number | null
  onIndexChange?: (index: number | null, bar: IncomeOverviewBar | undefined) => void
  /** The button under the chart, only drawn when `onInsight` is given. */
  insightLabel?: string
  onInsight?: () => void
  /** Called by the ⋯ button, which is only drawn when this is given. */
  onMoreClick?: () => void
  locale?: string
  /** The sample's currency (only the sample formats money). */
  currency?: string
}

// Figma geometry ("Income Overview Chart" 1473:81523)
const TRACK_HEIGHT = 42 // the "Header Cell" each bar runs in…
const TOP_TRACK_HEIGHT = 36 // …a little lower when its label sits above it
const ROW_GAP = 12 // the space between the rows
const LABEL_GAP = 8 // side labels: the tracks start 8px after the widest label
const HEAD_HEIGHT = 16 // top labels: the label line…
const HEAD_GAP = 6 // …and the space under it
const SIDE_LABEL_CHARS = 6 // "auto" keeps labels this short beside the bars
const ROOM = 1.07 // the track runs 7% past the axis' last value (Figma: 100K sits 23px before the end of 351px)
const TICK_COUNT = 6
const LABEL_INSET = 4 // a label at the axis' start is left-aligned, 4px in
const TAG_GAP = 8 // the value tag sits 8px after the bar's end, or inside it when there is no room
const BARS_AT = 450
const BAR_STAGGER = 90
const GROW = 1100
const MORPH = 700
const SHEEN = 64 // the light band that sweeps across a bar…
const PARK = SHEEN + 8 // …parked this far left of it (its slant reaches 5px further)

// The Figma card: four quarters against a $100K target, adding up to the $189,000.00 total.
const SAMPLE_TARGET = 100000
const sampleIncomeOverviewBars: IncomeOverviewBar[] = [
  { label: "Q1", value: 76700, max: SAMPLE_TARGET },
  { label: "Q2", value: 39550, max: SAMPLE_TARGET },
  { label: "Q3", value: 32550, max: SAMPLE_TARGET },
  { label: "Q4", value: 40200, max: SAMPLE_TARGET },
]
const SAMPLE_CHANGE = 163747

const round = (n: number) => Math.round(n * 1000) / 1000
const finite = (n: number) => (Number.isFinite(n) ? n : 0)

/** The count and share, in the tag or on a row. Rendered twice in the tag: visible (its count counts) and measured. */
function ValueParts({ amount, share, amountRef }: { amount: string; share: string; amountRef?: React.Ref<HTMLSpanElement> }) {
  return (
    <>
      <span ref={amountRef} className="mc-io-label-02-semibold mc-hug-w mc-fg-loud">
        {amount}
      </span>
      <span className="mc-typo-label-02-medium mc-hug-w mc-fg-soft">{share}</span>
    </>
  )
}

/**
 * The kit's "Income Overview Chart": a headline number with a change badge, then a section of glossy bars, each in
 * its own track and read against its max, with an axis under them and an optional "See insight" button. Hover or
 * focus a bar to bring it forward (the others dim) and click to keep it. Unless the values are drawn on the rows, a
 * tag on the active bar shows its count and share. Animated with anime.js: the headline counts up and the badge pops
 * in, the divider opens, the bars grow one after another with a light band sweeping across each and the axis comes
 * in; new data grows or shrinks the bars from where they are. With prefers-reduced-motion nothing animates.
 */
function IncomeOverviewChart({
  title = "Income Overview",
  value: valueProp,
  valueLabel: valueLabelProp,
  change: changeProp,
  changeLabel: changeLabelProp,
  sectionTitle: sectionTitleProp,
  sectionCaption: sectionCaptionProp,
  bars: barsProp,
  formatValue,
  formatHeadline,
  formatChange,
  formatAxis,
  labelPosition = "auto",
  showValues: showValuesProp,
  showAxis = true,
  barHeight: barHeightProp,
  index: indexProp,
  defaultIndex = null,
  onIndexChange,
  insightLabel = "See insight",
  onInsight,
  onMoreClick,
  locale = "en-US",
  currency = "USD",
  className,
  ...props
}: IncomeOverviewChartProps) {
  // the kit's texts, badge and money belong to its sample; your bars get only what you pass
  const sample = barsProp === undefined
  const bars = barsProp ?? sampleIncomeOverviewBars
  const n = bars.length
  const valueLabel = valueLabelProp ?? (sample ? "Total Revenue" : undefined)
  const change = changeProp !== undefined ? changeProp : sample ? SAMPLE_CHANGE : null
  const hasChange = change !== null && Number.isFinite(change)
  const changeLabel = changeLabelProp ?? (sample ? "vs last year" : undefined)
  const sectionTitle = sectionTitleProp ?? (sample ? "Income Breakdown" : undefined)
  const sectionCaption = sectionCaptionProp ?? (sample ? `Tracking progress toward ${formatCompactCurrency(SAMPLE_TARGET, { locale, currency })} quarterly targets` : undefined)
  const showValues = showValuesProp ?? !sample
  const side = labelPosition === "side" || (labelPosition === "auto" && bars.every((bar) => bar.label.length <= SIDE_LABEL_CHARS))
  const barHeight = Math.max(8, barHeightProp ?? (side ? TRACK_HEIGHT : TOP_TRACK_HEIGHT))
  // the kit's total is the sum of its periods; pass `value` for anything else
  const headline = valueProp ?? bars.reduce((sum, bar) => sum + finite(bar.value), 0)
  const headlineNumber = typeof headline === "number" ? finite(headline) : null

  const [indexValue, setIndex] = useControllableState<number | null>({
    value: indexProp,
    defaultValue: defaultIndex,
    onChange: (next) => onIndexChange?.(next, next === null ? undefined : bars[next]),
  })
  const selected = indexValue !== null && indexValue >= 0 && indexValue < n ? Math.round(indexValue) : null
  const [hovered, setHovered] = React.useState<number | null>(null)
  const [focused, setFocused] = React.useState<number | null>(null)
  const preview = hovered ?? focused
  const active = preview !== null && preview < n ? preview : selected
  // The value tag keeps the last bar it showed while it fades out.
  const [tagIndex, setTagIndex] = React.useState(active)
  if (active !== null && active !== tagIndex) setTagIndex(active)
  const tagAt = !showValues && tagIndex !== null && tagIndex < n ? tagIndex : null
  const tagBar = tagAt !== null ? bars[tagAt] : undefined

  // Formatters: whole numbers for your bars, the kit's dollars for its sample.
  const count = React.useCallback(
    (v: number) => (formatValue ? formatValue(v) : sample ? formatCurrency(v, { locale, currency, maximumFractionDigits: 0 }) : formatNumber(Math.round(v), { locale })),
    [formatValue, sample, locale, currency],
  )
  const headlineFormat = React.useCallback(
    (v: number) => (formatHeadline ? formatHeadline(v) : formatValue || !sample ? count(v) : formatCurrency(v, { locale, currency })),
    [formatHeadline, formatValue, sample, count, locale, currency],
  )
  const changeFormat = React.useCallback((v: number) => (formatChange ? formatChange(v) : count(v)), [formatChange, count])
  const share = React.useCallback((v: number) => formatPercent(Math.round(finite(v)), { locale, maximumFractionDigits: 0 }), [locale])
  const shareOf = (bar: IncomeOverviewBar) => (bar.max > 0 ? (Math.max(0, finite(bar.value)) / bar.max) * 100 : 0)

  // The axis: 0 → the bars' common max (or past it when a bar is), in counts; 0% → 100% (or past) when the maxes differ.
  const commonMax = n > 0 && bars[0].max > 0 && bars.every((bar) => bar.max === bars[0].max) ? bars[0].max : null
  const percentAxis = commonMax === null
  const scaled = bars.map((bar) => (percentAxis ? shareOf(bar) : Math.max(0, finite(bar.value))))
  const axisMax = Math.max(percentAxis ? 100 : (commonMax ?? 0), ...scaled)
  const wholeCounts = !percentAxis && bars.every((bar) => Number.isInteger(bar.value) && Number.isInteger(bar.max))
  const ticks = React.useMemo(() => barTicks(axisMax, TICK_COUNT, wholeCounts), [axisMax, wholeCounts])
  const lastTick = ticks[ticks.length - 1] || 1
  const domain = lastTick * ROOM
  const widths = scaled.map((s) => round(Math.min(Math.max(s / domain, 0), 1) * 100))
  const axisText = (tick: number) => (formatAxis ? formatAxis(tick) : percentAxis ? share(tick) : formatNumber(tick, { locale, notation: "compact" }))
  // Content keys: parents may pass new arrays on every render, so changes are detected by value.
  const widthsKey = widths.join(";")
  const ticksKey = ticks.join(";")
  const keys = bars.map((bar, i) => bar.id ?? `${bar.label}#${i}`)

  // The value tag sits 8px after the active bar's end, centred on its track, or inside the bar's end when it would run
  // past the track. Its size is measured on an invisible copy that holds the final text.
  const [overlayRef, overlay] = useChartSize<HTMLDivElement>({ width: 351, height: 204 })
  const [sizerRef, sizer] = useChartSize<HTMLSpanElement>({ width: 92, height: 14 })
  const rowPitch = (side ? barHeight : HEAD_HEIGHT + HEAD_GAP + barHeight) + ROW_GAP
  const trackTop = side ? 0 : HEAD_HEIGHT + HEAD_GAP
  const tagWidth = sizer.width + 16
  const tagHeight = sizer.height + 12
  const barEnd = tagAt !== null ? (widths[tagAt] / 100) * overlay.width : 0
  const fits = barEnd + TAG_GAP + tagWidth <= overlay.width - TAG_GAP
  const tagLeft = Math.round(fits ? barEnd + TAG_GAP : Math.max(TAG_GAP, barEnd - TAG_GAP - tagWidth))
  const tagTop = tagAt !== null ? Math.round(tagAt * rowPitch + trackTop + (barHeight - tagHeight) / 2) : 0
  const tagAmount = tagBar ? Math.max(0, finite(tagBar.value)) : 0
  const tagShare = tagBar ? shareOf(tagBar) : 0

  const reduced = useReducedMotion()
  const root = React.useRef<HTMLDivElement>(null)
  const headlineRef = React.useRef<HTMLParagraphElement>(null)
  const changeRef = React.useRef<HTMLSpanElement>(null)
  const tagRef = React.useRef<HTMLDivElement>(null)
  const tagAmountRef = React.useRef<HTMLSpanElement>(null)
  const all = (selector: string) => Array.from(root.current?.querySelectorAll<HTMLElement>(selector) ?? [])
  const headlineText = headlineNumber !== null ? headlineFormat(headlineNumber) : String(headline)
  const changeAbs = hasChange ? Math.abs(change as number) : 0
  const changeText = changeFormat(changeAbs)
  const latest = React.useRef({ headlineNumber, headlineText, changeAbs, changeText, headlineFormat, changeFormat })
  useIsomorphicLayoutEffect(() => {
    latest.current = { headlineNumber, headlineText, changeAbs, changeText, headlineFormat, changeFormat }
  })

  // New values count from the previous ones (with the formatters, so the in-between values are rounded too).
  useCountUp(headlineRef, headlineNumber ?? 0, headlineFormat, { duration: 900, enabled: headlineNumber !== null })
  useCountUp(changeRef, changeAbs, changeFormat, { duration: 900 })
  useCountUp(tagAmountRef, tagAmount, count, { duration: 500 })

  // Entrance, once the card is in view: the headline counts up and the badge pops in with its amount counting, the
  // divider opens, the heading comes in, the bars grow from the axis' start one after another as their labels fade in,
  // then the axis labels and the button. Only what is drawn comes in.
  useChartEntrance(root, (timeline) => {
    const headlineEl = headlineRef.current
    const changeEl = changeRef.current
    const counter = { headline: 0, change: 0 }
    const countText = () => {
      const now = latest.current
      if (headlineEl && now.headlineNumber !== null) headlineEl.textContent = now.headlineFormat(now.headlineNumber * counter.headline)
      if (changeEl) changeEl.textContent = now.changeFormat(now.changeAbs * counter.change)
    }
    countText()
    const add = (selector: string, params: Parameters<typeof animate>[1], at: number) => {
      const targets = all(selector)
      if (targets.length) timeline.add(targets, params, at)
    }
    timeline.add(counter, { headline: [0, 1], duration: 1400, ease: "outExpo", onUpdate: countText }, 0)
    add('[data-slot="chart-change-badge"]', { opacity: { from: 0 }, scale: { from: 0.85 }, duration: 600, ease: "outBack(1.7)" }, 200)
    timeline.add(counter, { change: [0, 1], duration: 1200, ease: "outExpo", onUpdate: countText }, 200)
    add('[data-slot="income-overview-chart-change-label"]', { opacity: { from: 0 }, translateX: { from: -6 }, duration: 600, ease: "outQuad" }, 300)
    add('[data-slot="income-overview-chart-divider"]', { scaleX: { from: 0 }, duration: 900, ease: "outExpo" }, 300)
    add('[data-slot="income-overview-chart-heading"] > *', { opacity: { from: 0 }, translateY: { from: 6 }, duration: 600, ease: "outQuad", delay: stagger(70) }, 350)
    add('[data-slot="income-overview-chart-label"]', { opacity: { from: 0 }, translateX: { from: -6 }, duration: 600, ease: "outQuad", delay: stagger(BAR_STAGGER) }, BARS_AT)
    all('[data-slot="income-overview-chart-bar"]').forEach((bar, i) => {
      const at = BARS_AT + i * BAR_STAGGER
      timeline.add(bar, { width: ["0%", bar.style.width || "0%"], duration: GROW, ease: "outExpo" }, at)
      // a light band sweeps across the bar as it settles
      const sheen = bar.querySelector<HTMLElement>('[data-slot="income-overview-chart-sheen"]')
      if (sheen) timeline.add(sheen, { translateX: [0, bar.offsetWidth + PARK + 8], duration: 900, ease: "inOutSine" }, at + 350)
    })
    add('[data-slot="income-overview-chart-readout"]', { opacity: { from: 0 }, translateX: { from: -4 }, duration: 600, ease: "outQuad", delay: stagger(BAR_STAGGER) }, BARS_AT + 300)
    add('[data-slot="income-overview-chart-tick"] > span', { opacity: { from: 0 }, translateY: { from: 4 }, duration: 600, ease: "outQuad", delay: stagger(50) }, BARS_AT + 200)
    add('[data-slot="income-overview-chart-insight"]', { opacity: { from: 0 }, translateY: { from: 6 }, duration: 600, ease: "outQuad" }, BARS_AT + 450)
    return () => {
      if (headlineEl) headlineEl.textContent = latest.current.headlineText
      if (changeEl) changeEl.textContent = latest.current.changeText
    }
  })

  // New data grows or shrinks every bar from the width it has on screen.
  const morphs = React.useRef<JSAnimation[]>([])
  const lastWidths = React.useRef(widthsKey)
  useIsomorphicLayoutEffect(() => {
    const before = lastWidths.current
    lastWidths.current = widthsKey
    if (before === widthsKey || reduced) return
    morphs.current.forEach((morph) => morph.cancel())
    const previous = before.split(";").map(Number)
    morphs.current = all('[data-slot="income-overview-chart-bar"]').map((bar, i) => {
      const from = bar.style.width.endsWith("%") ? parseFloat(bar.style.width) : (previous[i] ?? 0)
      return animate(bar, { width: [`${finite(from)}%`, `${widths[i] ?? 0}%`], duration: MORPH, delay: i * 40, ease: "outExpo" })
    })
  }, [widthsKey, reduced])
  React.useEffect(
    () => () => {
      morphs.current.forEach((morph) => morph.cancel())
    },
    [],
  )

  // New ticks fade their labels in again.
  const lastTicks = React.useRef(ticksKey)
  useIsomorphicLayoutEffect(() => {
    const before = lastTicks.current
    lastTicks.current = ticksKey
    if (before === ticksKey || reduced) return
    const labels = all('[data-slot="income-overview-chart-tick"] > span')
    if (labels.length) animate(labels, { opacity: [0, 1], translateY: [4, 0], duration: 450, delay: stagger(35), ease: "outQuad", onComplete: releaseStyles("opacity", "transform") })
  }, [ticksKey, reduced])

  // The value tag pops in on its bar, slides over to a new one (or along it when the bar changes) while its amount
  // counts, and fades out when no bar is shown.
  const lastTag = React.useRef<{ active: number | null; left: number; top: number }>({ active, left: tagLeft, top: tagTop })
  const fade = React.useRef<JSAnimation | null>(null)
  useIsomorphicLayoutEffect(() => {
    const before = lastTag.current
    lastTag.current = { active, left: tagLeft, top: tagTop }
    const tag = tagRef.current
    if (!tag || reduced) return
    if ((before.active === null) !== (active === null)) {
      fade.current?.cancel()
      const opacity = tag.style.opacity === "" ? (active === null ? 1 : 0) : Number(tag.style.opacity)
      fade.current =
        active === null
          ? animate(tag, { opacity: [opacity, 0], scale: [1, 0.95], duration: 180, ease: "outQuad", onComplete: releaseStyles("opacity", "transform") })
          : animate(tag, { opacity: [opacity, 1], scale: [0.9, 1], translateX: [-6, 0], duration: 350, ease: "outBack(1.6)", onComplete: releaseStyles("opacity", "transform") })
      return
    }
    if (active === null || (before.left === tagLeft && before.top === tagTop)) return
    animate(tag, {
      translateX: [before.left - tagLeft + utils.get(tag, "translateX", false), 0],
      translateY: [before.top - tagTop + utils.get(tag, "translateY", false), 0],
      duration: 500,
      ease: "outExpo",
      onComplete: releaseStyles("transform"),
    })
  }, [active, tagLeft, tagTop, reduced])

  // A bar that becomes active gets the light band across it again.
  const lastActive = React.useRef(active)
  useIsomorphicLayoutEffect(() => {
    const before = lastActive.current
    lastActive.current = active
    if (reduced || active === null || before === active) return
    const bar = all('[data-slot="income-overview-chart-bar"]')[active]
    const sheen = bar?.querySelector<HTMLElement>('[data-slot="income-overview-chart-sheen"]')
    if (bar && sheen) animate(sheen, { translateX: [0, bar.offsetWidth + PARK + 8], duration: 800, ease: "inOutSine", onComplete: releaseStyles("transform") })
  }, [active, reduced])

  const select = (next: number) => setIndex(selected === next ? null : next)
  const onRowKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, i: number) => {
    if (event.key === "Escape") {
      if (selected !== null) setIndex(null)
      return
    }
    const next = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: n - 1 }[event.key]
    if (next === undefined || !n) return
    event.preventDefault()
    all('[data-slot="income-overview-chart-row"]')[Math.min(Math.max(next, 0), n - 1)]?.focus()
  }
  const describe = (bar: IncomeOverviewBar) => `${bar.label}: ${count(Math.max(0, finite(bar.value)))} of ${count(Math.max(0, finite(bar.max)))}, ${share(shareOf(bar))}`

  // side labels: a label column and the tracks; top labels: one column, each label above its track
  const trackColumn = side ? 2 : 1
  const rows = Math.max(1, n)

  return (
    <ChartCard ref={root} role="group" aria-label={title} className={cn("w-full", className)} {...props}>
      <div className="flex items-center justify-between gap-4">
        {/* the padding keeps the descenders out of truncate's clip (the text styles have a line height of 1) */}
        <p className="mc-typo-heading-01-semibold mc-fg-loud -my-0.5 min-w-0 flex-1 truncate py-0.5">{title}</p>
        {onMoreClick && (
          <ChartButton size="icon" corner="rounded" aria-label="More options" onClick={onMoreClick}>
            <DotsHorizontalIcon />
          </ChartButton>
        )}
      </div>

      <div className="flex flex-col items-start gap-2.5">
        {valueLabel && <p className="mc-typo-label-03-medium mc-fg-normal -my-0.5 max-w-full truncate py-0.5">{valueLabel}</p>}
        <p ref={headlineRef} className="mc-typo-heading-04-semibold mc-hug-w mc-fg-loud whitespace-nowrap">
          {headlineText}
        </p>
        {(hasChange || changeLabel) && (
          <div className="flex flex-wrap items-center gap-2">
            {hasChange && <ChartChangeBadge value={change as number} format={(v) => changeFormat(Math.abs(v))} valueRef={changeRef} />}
            {changeLabel && (
              <p data-slot="income-overview-chart-change-label" className="mc-typo-label-02-medium mc-fg-normal">
                {changeLabel}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Figma "Divider": 1px Border/Soft over [y - 1, y] */}
      <div aria-hidden className="relative h-0">
        <span data-slot="income-overview-chart-divider" className="mc-io-divider absolute inset-x-0 -top-px h-px" />
      </div>

      <div className="flex flex-col gap-3">
        {(sectionTitle || sectionCaption) && (
          <div data-slot="income-overview-chart-heading" className="flex flex-col gap-2">
            {sectionTitle && <p className="mc-io-label-03-semibold mc-fg-loud -my-0.5 truncate py-0.5">{sectionTitle}</p>}
            {sectionCaption && <p className="mc-typo-label-02-medium mc-fg-normal" style={{ lineHeight: 1.35 }}>{sectionCaption}</p>}
          </div>
        )}

        <div
          role="group"
          aria-label={sectionTitle || title}
          className="grid"
          style={{ gridTemplateColumns: side ? "max-content minmax(0, 1fr)" : "minmax(0, 1fr)", columnGap: LABEL_GAP, rowGap: ROW_GAP }}
        >
          {bars.map((bar, i) => {
            const on = i === active
            const amount = count(Math.max(0, finite(bar.value)))
            const pct = share(shareOf(bar))
            const label = (
              <span
                data-slot="income-overview-chart-label"
                data-position={side ? "side" : "top"}
                title={bar.label}
                className={cn(
                  "mc-io-label mc-typo-label-02-regular block whitespace-nowrap",
                  side ? "mc-hug-w" : "-my-0.5 min-w-0 flex-1 truncate py-0.5",
                  on ? "mc-fg-loud" : side ? "mc-fg-soft" : "mc-fg-normal",
                )}
              >
                {bar.label}
              </span>
            )
            const readout = showValues && (
              <span data-slot="income-overview-chart-readout" className={cn("flex shrink-0 items-center gap-1 whitespace-nowrap", side && "absolute inset-y-0 right-3")}>
                <ValueParts amount={amount} share={pct} />
              </span>
            )
            return (
              <button
                key={keys[i]}
                type="button"
                data-slot="income-overview-chart-row"
                data-active={on || undefined}
                aria-pressed={i === selected}
                aria-label={describe(bar)}
                onPointerEnter={() => setHovered(i)}
                onPointerLeave={() => setHovered(null)}
                onFocus={(event) => {
                  if (event.currentTarget.matches(":focus-visible")) setFocused(i)
                }}
                onBlur={() => setFocused(null)}
                onClick={() => select(i)}
                onKeyDown={(event) => onRowKeyDown(event, i)}
                className={cn("mc-io-row cursor-pointer rounded-lg", side ? "grid items-center" : "flex min-w-0 flex-col")}
                // placed explicitly: the value tag's layer shares the tracks' column
                style={side ? { gridColumn: "1 / span 2", gridRow: i + 1, gridTemplateColumns: "subgrid" } : { gridColumn: 1, gridRow: i + 1, gap: HEAD_GAP }}
              >
                {side ? (
                  label
                ) : (
                  <span className="flex min-w-0 items-center justify-between gap-3" style={{ height: HEAD_HEIGHT }}>
                    {label}
                    {readout}
                  </span>
                )}
                {/* Figma "Header Cell": 8px corners, clipping the bar; its hairline is drawn over the bar */}
                <span className="mc-io-track relative block overflow-hidden rounded-lg" style={{ height: barHeight }}>
                  <span
                    data-slot="income-overview-chart-bar"
                    data-dim={(active !== null && !on) || undefined}
                    className="mc-io-bar absolute inset-y-0 left-0 overflow-hidden"
                    style={{ width: `${widths[i]}%` }}
                  >
                    {/* the light band, parked left of the bar until it sweeps across (not drawn in Figma) */}
                    <span data-slot="income-overview-chart-sheen" className="pointer-events-none absolute inset-y-0" style={{ left: -PARK, width: SHEEN }}>
                      <span className="mc-io-sheen-band absolute inset-0" />
                    </span>
                  </span>
                  {/* a kept bar's track is ringed in the accent */}
                  <span aria-hidden data-kept={i === selected || undefined} className="mc-io-ring pointer-events-none absolute inset-0 rounded-[inherit]" />
                  {side && readout}
                </span>
              </button>
            )
          })}

          {/* the value tag, over the tracks' column */}
          <div ref={overlayRef} aria-hidden className="pointer-events-none relative" style={{ gridColumn: trackColumn, gridRow: `1 / span ${rows}` }}>
            {tagBar && (
              <div
                ref={tagRef}
                data-slot="income-overview-chart-tag"
                className={cn("mc-io-tag absolute flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5", active === null && "opacity-0")}
                style={{ left: tagLeft, top: tagTop }}
              >
                <ValueParts amount={count(tagAmount)} share={share(tagShare)} amountRef={tagAmountRef} />
              </div>
            )}
            {/* the same parts with their final text, measured to place the tag (the visible amount changes width while it counts) */}
            {tagBar && (
              <span ref={sizerRef} className="invisible absolute left-0 top-0 flex items-center gap-1 whitespace-nowrap">
                <ValueParts amount={count(tagAmount)} share={share(tagShare)} />
              </span>
            )}
          </div>

          {/* Figma "X-Labels": each value centred on its place on the track, the axis' start left-aligned */}
          {showAxis && n > 0 && (
            <div aria-hidden className="relative h-[30px]" style={{ gridColumn: trackColumn, gridRow: rows + 1 }}>
              {ticks.map((tick) => {
                const at = round((tick / domain) * 100)
                const start = tick === ticks[0] && at === 0
                return (
                  <span key={tick} data-slot="income-overview-chart-tick" className="absolute top-2" style={{ left: start ? LABEL_INSET : `${at}%` }}>
                    <span className={cn("mc-typo-label-02-regular mc-hug-w mc-fg-soft block whitespace-nowrap", !start && "mc-io-tick-center")}>{axisText(tick)}</span>
                  </span>
                )
              })}
            </div>
          )}
        </div>

        {onInsight && (
          <div data-slot="income-overview-chart-insight" className="flex">
            <ChartButton onClick={onInsight} className="mc-fg-normal w-full">
              {insightLabel}
              <ArrowUpRightIcon />
            </ChartButton>
          </div>
        )}
      </div>
    </ChartCard>
  )
}

export { IncomeOverviewChart, sampleIncomeOverviewBars, type IncomeOverviewBar, type IncomeOverviewChartProps }
