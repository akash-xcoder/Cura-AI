// "Category Breakdown Chart" of the mebius charts kit (src/components/category-breakdown-chart.tsx), ported to this app:
// React 18, Tailwind v3 (the kit's tokens and utilities are plain CSS in category-breakdown-chart.css on top of the
// shared average-sales-chart.css), the app's palette, ink scale and Inter. The data is generalised: up to two headline
// figures of any kind (numbers count up, words fade in), an optional button, categories with a plain value and an
// optional colour, value formatters as props, and a legend under the meter when the card is too narrow for the names.

import { animate, stagger, utils, type JSAnimation } from "animejs"
import * as React from "react"

import { ChartTextBadge, ChartTooltipLines, wholePercents } from "@/components/chart-ui/category-breakdown-parts"
import { ChartButton } from "@/components/chart-ui/chart-button"
import { ChartCard } from "@/components/chart-ui/chart-card"
import { ChartChangeBadge } from "@/components/chart-ui/chart-change-badge"
import { DotsHorizontalIcon } from "@/components/chart-ui/chart-icons"
import { releaseStyles, useChartEntrance, useCountUp, useIsomorphicLayoutEffect, useReducedMotion } from "@/hooks/use-chart-motion"
import { useChartSize } from "@/hooks/use-chart-size"
import { useControllableState } from "@/hooks/use-controllable-state"
import { formatCurrency, formatNumber, formatPercent } from "@/lib/chart-format"
import { cn } from "@/utils/cn"

import "./category-breakdown-chart.css"

/** A headline figure over the meter ("Calls with a reason" 8, "Most common" "Pending Labs"). */
type CategoryBreakdownStat = {
  label: string
  /** A number counts up and is formatted with `format` (else the chart's `formatValue`); text is shown as is. */
  value: number | string
  /**
   * The pill under the value. A number is a change: the accent pill with an arrow up, or red with an arrow down when
   * it is below zero, formatted with `formatBadge` (default: the whole absolute number). Text is a plain accent pill.
   */
  badge?: number | string
  /** The soft text after the badge ("This week"). */
  caption?: string
  format?: (value: number) => string
  formatBadge?: (value: number) => string
}

/** A run of ticks in the meter, with its name and share over it (or in the legend). */
type CategoryBreakdownCategory = {
  /** Identifies the category (the pinned one, onCategoryChange); the label when left out. */
  key?: string
  label: string
  /** Its count or amount. Categories at 0 (or below, or not a number) are left out of the meter. */
  value: number
  /** Any CSS colour. By default the brand purple, blue, amber, green, teal and red in turn. */
  color?: string
}

/** The button beside the figures. */
type CategoryBreakdownAction = {
  label: string
  onClick?: () => void
  /** A 16px icon before the label (e.g. SettingsIcon from chart-ui/category-breakdown-parts). */
  icon?: React.ReactNode
}

type CategoryBreakdownChartProps = Omit<React.ComponentPropsWithoutRef<"div">, "children" | "title"> & {
  /** The header line. Without it there is no header (the kit's card has none) and the card is named "Category breakdown". */
  title?: string
  /** Up to two headline figures. The kit's revenue and expenses when neither this nor `categories` is given. */
  stats?: CategoryBreakdownStat[]
  /** The categories, in the meter's order (up to 6 read well). The kit's four spending categories when left out. */
  categories?: CategoryBreakdownCategory[]
  /** The button beside the figures; not drawn without it. */
  action?: CategoryBreakdownAction
  /** Called by the ⋯ button in the header, which is only drawn when this is given. */
  onMoreClick?: () => void
  /**
   * Formats the figures' numbers and a category's value in the tooltip. It is also called with the in-between
   * fractions while they count, so round in it. Default: a whole number ("8"); currency for the kit's sample.
   */
  formatValue?: (value: number) => string
  /** The tooltip's "38% of …". Default "the total" ("monthly expenses" for the kit's sample). */
  totalLabel?: string
  /** The muted line shown instead of the meter when no category has a value. */
  emptyText?: string
  /**
   * Where the names and shares go: "inline" over each category's ticks (the kit), "legend" in a grid under the meter,
   * or "auto" (default): inline when every category has at least 80px, else the legend.
   */
  labels?: "auto" | "inline" | "legend"
  /** Height of the meter in px (default 124 with inline names, 88 with the legend); the short ticks scale with it. */
  meterHeight?: number
  /** The pinned category's key (its ticks stay lit while the others fade), or null. */
  category?: string | null
  defaultCategory?: string | null
  onCategoryChange?: (category: string | null) => void
  locale?: string
}

/** A category as drawn: its unique key and its colour. */
type Shown = { key: string; label: string; value: number; color: string }
/** A tick of the meter: its left edge, its category, its shade and whether it starts its category. */
type Tick = { x: number; category: number; shade: string; marker: boolean }

// Figma geometry ("Category Breakdown Chart" 1473:77602)
const METER_WIDTH = 940
const METER_HEIGHT = 124
const LEGEND_METER_HEIGHT = 88 // with the names in the legend, the meter only needs room for its ticks
const TICK_WIDTH = 3 // a tick is 3px of colour in a 1px ring of the same colour (5px in all), with fully round ends…
const PITCH = 937 / 108 // …109 of them over Figma's 940px, 8.68px apart; another width fits as many as keep that pitch
const TICK_RATIO = 72 / 124 // the first tick of a category runs the meter's height, the others 72 / 124 of it
const LIFT = 10 // the pointed-at category's ticks rise by this much
const CORE_LIGHT = 0.19 // Figma's inner shadow lights the 3px core by about this much
const LABEL_LEFT = 11 // a category's name starts 8px right of its first tick
const LABEL_GAP = 8 // and stays this clear of the next one
const LABEL_MIN = 28 // a narrower name is hidden (labels="inline")
const LABEL_FIT = 80 // labels="auto": a category narrower than this moves the names to the legend
const TIP_GAP = 8 // the tooltip ends 8px above the short ticks
const TIP_PADDING_X = 24
const TIP_PADDING_Y = 16
const TICKS_AT = 300
const TICK_STAGGER = 6
const RISE = 700
const TICK = '[data-slot="category-breakdown-chart-tick"]'

/** The default colours, in turn (the kit's purple, blue, orange, green and yellow, in the app's palette). */
const CATEGORY_BREAKDOWN_PALETTE = ["var(--brand, #675dff)", "var(--blue, #0570de)", "var(--amber, #c84801)", "var(--green, #228403)", "#0ea5b7", "var(--red, #df1b41)"]

// The Figma month: $6,364.81 of expenses over four categories (32%, 24%, 20% and 24%).
const sampleCategoryBreakdownCategories: CategoryBreakdownCategory[] = [
  { key: "rent-utilities", label: "Rent & Utilities", value: 2050 },
  { key: "groceries", label: "Groceries", value: 1512.4 },
  { key: "subscription", label: "Subscription", value: 1274.9 },
  { key: "saving-account", label: "Saving account", value: 1527.51 },
]
const usd = (value: number) => formatCurrency(value)
const usdWhole = (value: number) => formatCurrency(Math.abs(value), { maximumFractionDigits: 0 })
const sampleCategoryBreakdownStats: CategoryBreakdownStat[] = [
  { label: "Total revenue", value: 18645.16, badge: 18645.16 - 17008.43, caption: "This month", format: usd, formatBadge: usdWhole },
  { label: "Monthly expenses", value: 6364.81, badge: 6364.81 - 6021.37, caption: "This month", format: usd, formatBadge: usdWhole },
]

const r3 = (n: number) => Math.round(n * 1000) / 1000
const finite = (n: number) => (Number.isFinite(n) ? n : 0)

/**
 * `count` ticks split by `amounts`: where each amount's run starts, then the end (cumulative shares rounded, so the
 * runs keep their order and add up). A positive amount keeps at least one tick while there are enough.
 */
function splitTicks(amounts: number[], count: number) {
  const values = amounts.map((amount) => Math.max(0, amount))
  const total = values.reduce((sum, value) => sum + value, 0)
  const bounds = [0]
  let sum = 0
  for (const value of values) {
    sum += value
    bounds.push(total > 0 ? Math.round((sum / total) * count) : Math.round((bounds.length / values.length) * count))
  }
  bounds[bounds.length - 1] = count
  if (values.filter((value) => value > 0).length <= count)
    for (let i = 0; i < values.length; i++) {
      if (!(values[i] > 0) || bounds[i + 1] > bounds[i]) continue
      if (bounds[i + 1] < count) for (let j = i + 1; j < bounds.length - 1 && bounds[j] <= bounds[j - 1]; j++) bounds[j] = bounds[j - 1] + 1
      else for (let j = i; j > 0 && bounds[j] >= bounds[j + 1]; j--) bounds[j] = bounds[j + 1] - 1
    }
  return bounds
}

/** A category's three shades, lightest first (the kit's 100, 300 and 500 steps), mixed from its colour. */
function shadesOf(color: string) {
  return [`color-mix(in srgb, ${color} 30%, var(--mc-surface))`, `color-mix(in srgb, ${color} 62%, var(--mc-surface))`, color]
}

/** The meter at a width: as many ticks as keep Figma's pitch, split among the categories, each shaded in thirds. */
function layoutMeter(categories: Shown[], width: number) {
  const count = Math.max(2, Math.round((width - TICK_WIDTH) / PITCH) + 1)
  const pitch = (width - TICK_WIDTH) / (count - 1)
  const bounds = splitTicks(
    categories.map((c) => c.value),
    count,
  )
  const ticks: Tick[] = []
  categories.forEach((category, c) => {
    const start = bounds[c]
    const end = bounds[c + 1]
    const runs = splitTicks([1, 1, 1], end - start)
    const shades = shadesOf(category.color)
    runs.slice(0, -1).forEach((from, p) => {
      for (let t = start + from; t < start + runs[p + 1]; t++) ticks.push({ x: r3(t * pitch), category: c, shade: shades[p], marker: t === start })
    })
  })
  return { ticks, bounds, pitch }
}

/** The categories with a value, each with a unique key and its colour (by its place in the full list, so it keeps it). */
function visibleCategories(categories: CategoryBreakdownCategory[]): Shown[] {
  const seen = new Set<string>()
  const shown: Shown[] = []
  categories.forEach((c, i) => {
    let key = c.key ?? c.label
    if (seen.has(key)) key = `${key}#${i}`
    seen.add(key)
    if (Number.isFinite(c.value) && c.value > 0) shown.push({ key, label: c.label, value: c.value, color: c.color ?? CATEGORY_BREAKDOWN_PALETTE[i % CATEGORY_BREAKDOWN_PALETTE.length] })
  })
  return shown
}

/**
 * One figure of the row: its label, the value (a number counts to a new one) and its badge before the soft caption.
 */
function Figure({ stat, index, format, formatBadge }: { stat: CategoryBreakdownStat; index: number; format: (value: number) => string; formatBadge: (value: number) => string }) {
  const valueRef = React.useRef<HTMLParagraphElement>(null)
  const badgeRef = React.useRef<HTMLSpanElement>(null)
  const numeric = typeof stat.value === "number"
  const value = typeof stat.value === "number" ? finite(stat.value) : 0
  const numericBadge = typeof stat.badge === "number"
  const badge = typeof stat.badge === "number" ? finite(stat.badge) : 0
  const fmt = stat.format ?? format
  const fmtBadge = stat.formatBadge ?? formatBadge
  useCountUp(valueRef, value, fmt, { duration: 900, enabled: numeric })
  useCountUp(badgeRef, badge, fmtBadge, { duration: 700, enabled: numericBadge })
  const hasBadge = stat.badge !== undefined && stat.badge !== ""
  return (
    <div data-slot="category-breakdown-chart-figure" className="flex min-w-[min(200px,100%)] flex-1 flex-col gap-2.5">
      <p className="mc-typo-label-03-medium mc-fg-soft mc-cb-name">{stat.label}</p>
      <p
        ref={valueRef}
        data-slot="category-breakdown-chart-value"
        data-index={index}
        data-numeric={numeric || undefined}
        title={numeric ? undefined : String(stat.value)}
        className={cn("mc-typo-heading-04-semibold mc-fg-loud", numeric ? "mc-hug-w whitespace-nowrap" : "mc-cb-value")}
      >
        {numeric ? fmt(value) : stat.value}
      </p>
      {(hasBadge || stat.caption) && (
        <div className="flex min-h-[24px] flex-wrap items-center gap-x-2 gap-y-1">
          {hasBadge && (numericBadge ? <ChartChangeBadge value={badge} format={fmtBadge} valueRef={badgeRef} /> : <ChartTextBadge className="whitespace-nowrap">{stat.badge}</ChartTextBadge>)}
          {stat.caption && (
            <span data-slot="category-breakdown-chart-caption" className="mc-typo-label-02-medium mc-hug-w mc-fg-soft whitespace-nowrap">
              {stat.caption}
            </span>
          )}
        </div>
      )}
    </div>
  )
}

/** A category's share, counting to a new one. */
function Share({ index, share, format }: { index: number; share: number; format: (value: number) => string }) {
  const ref = React.useRef<HTMLSpanElement>(null)
  useCountUp(ref, share, format, { duration: 700 })
  return (
    <span ref={ref} data-slot="category-breakdown-chart-share" data-index={index} className="mc-typo-label-02-medium mc-hug-w mc-fg-loud whitespace-nowrap">
      {format(share)}
    </span>
  )
}

type StripProps = {
  categories: Shown[]
  width: number
  labels: "auto" | "inline" | "legend"
  meterHeight?: number
  money: (value: number) => string
  totalLabel: string
  name: string
  locale: string
  category?: string | null
  defaultCategory: string | null
  onCategoryChange?: (category: string | null) => void
}

/**
 * The meter (and the legend), drawn once the card's width is known, so its entrance is built on the ticks of that
 * width. Hover, drag or arrow along the meter: the pointed-at category's ticks rise, the others fade and a dark
 * tooltip gives its value and share; a click or Enter pins the category.
 */
function CategoryStrip({ categories, width, labels: labelsMode, meterHeight, money, totalLabel, name, locale, category: categoryProp, defaultCategory, onCategoryChange }: StripProps) {
  const categoriesKey = JSON.stringify(categories.map((c) => [c.key, c.value, c.color]))
  const { ticks, bounds, pitch } = layoutMeter(categories, width)
  const values = categories.map((c) => c.value)
  const total = values.reduce((sum, value) => sum + value, 0)
  const shares = wholePercents(values)

  // each inline name starts 8px right of its category's first tick and stops short of the next one
  const labels = categories.map((_, i) => {
    const left = Math.round(bounds[i] * pitch + LABEL_LEFT)
    const next = i < categories.length - 1 ? bounds[i + 1] * pitch : width + LABEL_GAP
    const maxWidth = Math.max(0, Math.floor(next - LABEL_GAP - left))
    return { left, maxWidth, hidden: bounds[i + 1] <= bounds[i] || maxWidth < LABEL_MIN }
  })
  const legend = labelsMode === "legend" || (labelsMode === "auto" && labels.some((l) => l.maxWidth < LABEL_FIT))
  const height = Math.max(24, meterHeight ?? (legend ? LEGEND_METER_HEIGHT : METER_HEIGHT))
  const tickHeight = Math.round(height * TICK_RATIO)

  const [pinnedValue, setPinned] = useControllableState<string | null>({ value: categoryProp, defaultValue: defaultCategory, onChange: onCategoryChange })
  const pinned = categories.findIndex((c) => c.key === pinnedValue)

  // The category under the pointer (or picked with the keys). The last one is kept after the pointer leaves, so the
  // tooltip can fade out with its text.
  const [inspect, setInspect] = React.useState({ part: -1, on: false })
  const setInspected = (part: number | null) => setInspect((current) => (part === null ? { ...current, on: false } : { part, on: true }))
  const k = inspect.part >= 0 && inspect.part < categories.length ? inspect.part : null
  const inspected = inspect.on ? k : null
  const lit = inspected !== null ? inspected : pinned >= 0 ? pinned : null

  const share = React.useCallback((value: number) => formatPercent(value, { locale, maximumFractionDigits: 0 }), [locale])
  const fine = React.useCallback((value: number) => formatPercent(value, { locale, maximumFractionDigits: 1 }), [locale])
  const shareOf = (value: number) => `${fine(total > 0 ? (value / total) * 100 : 0)} of ${totalLabel}`

  // The tooltip sits over the inspected category's middle, 8px above the short ticks (inside the meter's width).
  const tipCategory = k !== null ? categories[k] : undefined
  const [sizerRef, sizer] = useChartSize<HTMLSpanElement>({ width: 150, height: 60 })
  const tipWidth = sizer.width + TIP_PADDING_X
  const tipHeight = sizer.height + TIP_PADDING_Y
  const tipCenter = k !== null ? ((bounds[k] + bounds[k + 1] - 1) / 2) * pitch + TICK_WIDTH / 2 : 0
  const tipLeft = Math.round(Math.min(Math.max(tipCenter - tipWidth / 2, 0), Math.max(0, width - tipWidth)))
  const tipTop = height - tickHeight - LIFT - TIP_GAP - tipHeight

  const reduced = useReducedMotion()
  const root = React.useRef<HTMLDivElement>(null)
  const tipRef = React.useRef<HTMLDivElement>(null)
  const tipValueRef = React.useRef<HTMLSpanElement>(null)
  const all = (selector: string) => Array.from(root.current?.querySelectorAll<HTMLElement | SVGElement>(selector) ?? [])
  const latest = React.useRef({ shares, share })
  useIsomorphicLayoutEffect(() => {
    latest.current = { shares, share }
  })

  useCountUp(tipValueRef, tipCategory?.value ?? 0, money, { duration: 400 })

  // Entrance, once the meter is in view: the ticks rise from the floor from left to right (each category's tall tick
  // overshooting a little), each name comes in as its tick rises (the legend in turn) and the shares count up.
  useChartEntrance(root, (timeline) => {
    const counter = { t: 0 }
    const shareEls = all('[data-slot="category-breakdown-chart-share"]')
    const count = () => shareEls.forEach((el) => (el.textContent = latest.current.share((latest.current.shares[Number(el.getAttribute("data-index"))] ?? 0) * counter.t)))
    count()
    const tickEls = all(TICK)
    const at = (el: Element) => TICKS_AT + Number(el.getAttribute("data-index")) * TICK_STAGGER
    const labelEls = all('[data-slot="category-breakdown-chart-label"]')
    timeline.add(counter, { t: [0, 1], duration: 1600, ease: "outExpo", onUpdate: count }, 0)
    tickEls.forEach((el) => {
      const marker = el.hasAttribute("data-marker")
      timeline.add(el, { scaleY: { from: 0 }, duration: marker ? RISE + 200 : RISE, ease: marker ? "outBack(1.4)" : "outExpo" }, at(el))
      const label = marker ? labelEls[Number(el.getAttribute("data-category"))] : undefined
      if (label) timeline.add(label, { opacity: { from: 0 }, translateX: { from: -6 }, duration: 500, ease: "outQuad", onComplete: releaseStyles("opacity", "transform") }, at(el) + 120)
    })
    const items = all('[data-slot="category-breakdown-chart-legend-item"]')
    if (items.length) timeline.add(items, { opacity: { from: 0 }, translateY: { from: 4 }, duration: 500, ease: "outQuad", delay: stagger(70), onComplete: releaseStyles("opacity", "transform") }, TICKS_AT + 120)
    return () => {
      counter.t = 1
      count()
    }
  })

  // New values move the tall ticks: a tick that now starts a category grows, one that no longer does shrinks back
  // (their colours change by CSS), and the inline names slide to their new places.
  const markers = ticks.map((t) => t.marker)
  const lefts = new Map(categories.map((c, i) => [c.key, labels[i].left]))
  const lastLayout = React.useRef({ key: categoriesKey, width, height, markers, lefts })
  useIsomorphicLayoutEffect(() => {
    const before = lastLayout.current
    lastLayout.current = { key: categoriesKey, width, height, markers, lefts }
    if (reduced || before.key === categoriesKey || before.width !== width || before.height !== height || before.markers.length !== markers.length) return
    all(TICK).forEach((el, i) => {
      if (before.markers[i] === markers[i]) return
      const from = before.markers[i] ? height / tickHeight : tickHeight / height
      const shape = el.querySelector('[data-slot="category-breakdown-chart-lift"]')
      if (!shape) return
      utils.set(shape, { scaleY: from })
      animate(shape, { scaleY: [from, 1], duration: 650, ease: markers[i] ? "outBack(1.6)" : "outExpo", onComplete: releaseStyles("transform") })
    })
    all('[data-slot="category-breakdown-chart-label"]').forEach((el) => {
      const key = el.getAttribute("data-key") ?? ""
      const dx = (before.lefts.get(key) ?? lefts.get(key) ?? 0) - (lefts.get(key) ?? 0)
      if (!dx) return
      animate(el, { translateX: [dx + Number(utils.get(el, "translateX", false)), 0], duration: 700, ease: "outExpo", onComplete: releaseStyles("transform") })
    })
  }, [categoriesKey, width, height, reduced])

  // The inspected category's short ticks rise by 10px in a quick wave from its middle, the ones it leaves settle back.
  const liftTweens = React.useRef<JSAnimation[]>([])
  const lastLift = React.useRef<{ start: number; end: number } | null>(null)
  const lift = inspected !== null ? { start: bounds[inspected], end: bounds[inspected + 1] } : null
  const liftKey = lift ? `${lift.start}-${lift.end}-${tickHeight}` : ""
  useIsomorphicLayoutEffect(() => {
    const before = lastLift.current
    lastLift.current = lift
    const lifters = all('[data-slot="category-breakdown-chart-lift"]')
    const ticksIn = (range: { start: number; end: number } | null) => (range ? lifters.slice(range.start, range.end).filter((_, i) => !ticks[range.start + i]?.marker) : [])
    const rising = ticksIn(lift)
    const settling = ticksIn(before).filter((el) => !rising.includes(el))
    for (const tween of liftTweens.current) tween.pause()
    liftTweens.current = []
    const up = (tickHeight + LIFT) / tickHeight
    if (reduced) {
      if (settling.length) utils.set(settling, { scaleY: 1 })
      if (rising.length) utils.set(rising, { scaleY: up })
      return
    }
    if (settling.length) liftTweens.current.push(animate(settling, { scaleY: 1, duration: 300, ease: "outQuad" }))
    if (rising.length) liftTweens.current.push(animate(rising, { scaleY: up, duration: 450, ease: "outBack(2)", delay: stagger(18, { from: "center" }) }))
  }, [liftKey, reduced])

  // The tooltip fades in over the inspected category and slides along when another one is inspected.
  const lastTip = React.useRef({ shown: inspected !== null, left: tipLeft, width })
  useIsomorphicLayoutEffect(() => {
    const before = lastTip.current
    const shown = inspected !== null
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
      animate(tip, { translateX: [before.left - tipLeft + Number(utils.get(tip, "translateX", false)), 0], duration: 380, ease: "outExpo", onComplete: releaseStyles("transform") })
  }, [inspected, tipLeft, width, reduced])

  // The meter is a slider over the categories: the pointer or the arrow keys pick one and a click or Enter pins it
  // (again to unpin it).
  const categoryAt = (event: React.PointerEvent<HTMLElement>) => {
    const el = event.currentTarget
    const box = el.getBoundingClientRect()
    // CSS zoom scales the box but not the layout
    const zoom = box.width / (el.offsetWidth || box.width || 1) || 1
    const x = (event.clientX - box.left) / zoom
    const tick = pitch > 0 ? Math.min(ticks.length - 1, Math.max(0, Math.round((x - TICK_WIDTH / 2) / pitch))) : 0
    return ticks[tick]?.category ?? 0
  }
  const resting = Math.max(0, pinned)
  const togglePin = (index: number | null) => {
    if (index === null || !categories[index]) return
    const key = categories[index].key
    setPinned(key === pinnedValue ? null : key)
  }
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const at = inspected ?? resting
    const next = { ArrowRight: at + 1, ArrowUp: at + 1, ArrowLeft: at - 1, ArrowDown: at - 1, Home: 0, End: categories.length - 1 }[event.key]
    if (event.key === "Escape") {
      setInspected(null)
      if (pinnedValue !== null) setPinned(null)
      return
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault()
      setInspected(at)
      togglePin(at)
      return
    }
    if (next === undefined || !categories.length) return
    event.preventDefault()
    setInspected(Math.min(categories.length - 1, Math.max(0, next)))
  }
  const describe = (i: number) => {
    const c = categories[i]
    return c ? `${c.label}: ${money(c.value)}, ${shareOf(c.value)}` : ""
  }

  return (
    <div ref={root} data-slot="category-breakdown-chart-strip" className="flex flex-col gap-5">
      <div
        role="slider"
        tabIndex={0}
        aria-label={`${name} by category`}
        aria-orientation="horizontal"
        aria-valuemin={1}
        aria-valuemax={Math.max(1, categories.length)}
        aria-valuenow={(inspected ?? resting) + 1}
        aria-valuetext={describe(inspected ?? resting)}
        data-slot="category-breakdown-chart-meter"
        onPointerMove={(event) => setInspected(categoryAt(event))}
        onPointerLeave={() => setInspected(null)}
        onPointerDown={(event) => setInspected(categoryAt(event))}
        onPointerUp={(event) => {
          if (event.button === 0) togglePin(categoryAt(event))
        }}
        onFocus={(event) => {
          if (event.currentTarget.matches(":focus-visible")) setInspected(resting)
        }}
        onBlur={() => setInspected(null)}
        onKeyDown={onKeyDown}
        className="mc-cb-meter"
        style={{ height }}
      >
        <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
          {ticks.map((tick, i) => {
            const h = tick.marker ? height : tickHeight
            const y = height - h
            return (
              <g
                key={i}
                data-slot="category-breakdown-chart-tick"
                data-index={i}
                data-category={tick.category}
                data-marker={tick.marker || undefined}
                className={cn("mc-cb-tick", lit !== null && tick.category !== lit && "mc-cb-dim")}
              >
                <g data-slot="category-breakdown-chart-lift" className="mc-cb-lift">
                  {/* Figma "Bar": a 3px pill of its colour in a 1px ring of the same colour, its core lit by a white inner shadow */}
                  <rect x={r3(tick.x - 1)} y={y - 1} width={TICK_WIDTH + 2} height={h + 2} rx={(TICK_WIDTH + 2) / 2} className="mc-cb-tick-fill" style={{ fill: tick.shade }} />
                  <rect x={tick.x} y={y} width={TICK_WIDTH} height={h} rx={TICK_WIDTH / 2} fill="#fff" fillOpacity={CORE_LIGHT} />
                </g>
              </g>
            )
          })}
        </svg>

        {!legend &&
          categories.map((c, i) => (
            <span
              key={c.key}
              aria-hidden
              data-slot="category-breakdown-chart-label"
              data-key={c.key}
              className={cn("mc-cb-label", labels[i].hidden ? "mc-cb-off" : lit !== null && lit !== i && "mc-cb-dim")}
              style={{ left: labels[i].left, maxWidth: labels[i].maxWidth }}
            >
              <span className="mc-typo-label-01-medium mc-fg-soft mc-cb-name">{c.label}</span>
              <Share index={i} share={shares[i] ?? 0} format={share} />
            </span>
          ))}

        {tipCategory && (
          <div ref={tipRef} aria-hidden data-slot="category-breakdown-chart-tooltip" className={cn("mc-cb-tooltip", inspected === null && "mc-cb-off")} style={{ left: tipLeft, top: tipTop }}>
            <ChartTooltipLines label={tipCategory.label} value={money(tipCategory.value)} valueRef={tipValueRef} />
            <span className="mc-typo-label-02-regular mc-hug-w mc-cb-tip-share">{shareOf(tipCategory.value)}</span>
          </div>
        )}
        {/* the same lines, measured to place the tooltip */}
        {tipCategory && (
          <span ref={sizerRef} aria-hidden className="mc-cb-sizer">
            <ChartTooltipLines label={tipCategory.label} value={money(tipCategory.value)} />
            <span className="mc-typo-label-02-regular mc-hug-w">{shareOf(tipCategory.value)}</span>
          </span>
        )}
      </div>

      {/* a narrow card: the names and shares in a grid under the meter, each beside a tick of its colour */}
      {legend && (
        <div aria-hidden data-slot="category-breakdown-chart-legend" className="mc-cb-legend">
          {categories.map((c, i) => (
            <div
              key={c.key}
              data-slot="category-breakdown-chart-legend-item"
              className={cn("mc-cb-legend-item", lit !== null && lit !== i && "mc-cb-dim")}
              title={c.label}
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") setInspected(i)
              }}
              onPointerLeave={() => setInspected(null)}
              onClick={() => togglePin(i)}
            >
              <span className="mc-cb-swatch" style={{ background: c.color }} />
              <span className="flex min-w-0 flex-col items-start gap-1.5 py-0.5">
                <span className="mc-typo-label-01-medium mc-fg-soft mc-cb-name">{c.label}</span>
                <Share index={i} share={shares[i] ?? 0} format={share} />
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * The kit's "Category Breakdown Chart": up to two headline figures, each with a badge and a caption, an optional
 * button, and a meter of thin round ticks split among the categories by their share: each category starts with a tall
 * tick and is shaded lightest to darkest, with its name and share over it, or in a legend under the meter when the
 * card is too narrow for the names. Hover, drag or arrow along the meter (or hover the legend): the category's ticks
 * rise, the others fade and a dark tooltip gives its value and share; a click or Enter pins it. Animated with
 * anime.js: the figures count up and the badges pop, the divider draws in, the ticks rise from left to right and the
 * names come in as their ticks rise while the shares count up; new values move the tall ticks and the names. With
 * prefers-reduced-motion nothing animates.
 */
function CategoryBreakdownChart({
  title,
  stats: statsProp,
  categories: categoriesProp,
  action,
  onMoreClick,
  formatValue,
  totalLabel,
  emptyText = "No AI calls with a logged reason yet",
  labels = "auto",
  meterHeight,
  category,
  defaultCategory = null,
  onCategoryChange,
  locale = "en-US",
  className,
  ...props
}: CategoryBreakdownChartProps) {
  // the kit's sample, when no categories are given
  const sample = categoriesProp === undefined
  const stats = (statsProp ?? (sample ? sampleCategoryBreakdownStats : [])).slice(0, 2)
  const allCategories = categoriesProp ?? sampleCategoryBreakdownCategories
  const shown = visibleCategories(allCategories)
  const name = title ?? "Category breakdown"

  const money = React.useCallback(
    (value: number) => (formatValue ? formatValue(value) : sample ? formatCurrency(value, { locale }) : formatNumber(value, { locale, maximumFractionDigits: 0 })),
    [formatValue, sample, locale],
  )
  const badgeNumber = React.useCallback((value: number) => formatNumber(Math.abs(value), { locale, maximumFractionDigits: 0 }), [locale])

  // The meter is drawn once its width is known: read from the box as it mounts, then kept by a ResizeObserver.
  const [stripRef, strip] = useChartSize<HTMLDivElement>({ width: 0, height: 0 })
  const [firstWidth, setFirstWidth] = React.useState(0)
  const setStrip = React.useCallback(
    (node: HTMLDivElement | null) => {
      stripRef(node)
      if (node) setFirstWidth(node.clientWidth)
    },
    [stripRef],
  )
  const width = Math.round(strip.width || firstWidth) || 0

  const root = React.useRef<HTMLDivElement>(null)
  const all = (selector: string) => Array.from(root.current?.querySelectorAll<HTMLElement>(selector) ?? [])
  const latest = React.useRef({ stats, money })
  useIsomorphicLayoutEffect(() => {
    latest.current = { stats, money }
  })

  // Entrance, once the card is in view: the numbers count up from zero (words fade in), the badges pop, the captions
  // and the button come in and the divider draws in from the left. The meter has its own (CategoryStrip).
  useChartEntrance(root, (timeline) => {
    const counter = { t: 0 }
    const numbers = all('[data-slot="category-breakdown-chart-value"][data-numeric]')
    const count = () =>
      numbers.forEach((el) => {
        const stat = latest.current.stats[Number(el.getAttribute("data-index"))]
        if (!stat || typeof stat.value !== "number") return
        el.textContent = (stat.format ?? latest.current.money)(finite(stat.value) * counter.t)
      })
    count()
    timeline.add(counter, { t: [0, 1], duration: 1600, ease: "outExpo", onUpdate: count }, 0)
    const words = all('[data-slot="category-breakdown-chart-value"]:not([data-numeric])')
    if (words.length) timeline.add(words, { opacity: { from: 0 }, translateY: { from: 4 }, duration: 600, ease: "outQuad", delay: stagger(120), onComplete: releaseStyles("opacity", "transform") }, 100)
    const badges = all('[data-slot="category-breakdown-chart-figure"] [data-slot="chart-change-badge"]')
    if (badges.length) timeline.add(badges, { opacity: { from: 0 }, scale: { from: 0.6 }, duration: 600, ease: "outBack(2)", delay: stagger(120) }, 250)
    const captions = all('[data-slot="category-breakdown-chart-caption"]')
    if (captions.length) timeline.add(captions, { opacity: { from: 0 }, translateX: { from: -4 }, duration: 500, ease: "outQuad", delay: stagger(120) }, 350)
    const buttons = all('[data-slot="category-breakdown-chart-action"]')
    if (buttons.length) timeline.add(buttons, { opacity: { from: 0 }, translateY: { from: 4 }, duration: 500, ease: "outQuad", onComplete: releaseStyles("opacity", "transform") }, 200)
    const dividers = all('[data-slot="category-breakdown-chart-divider"]')
    if (dividers.length) timeline.add(dividers, { scaleX: { from: 0 }, duration: 900, ease: "outExpo" }, 150)
    return () => {
      counter.t = 1
      count()
    }
  })

  const hasFigures = stats.length > 0 || !!action

  return (
    <ChartCard ref={root} role="group" aria-label={name} className={cn("w-full", className)} {...props}>
      {(title || onMoreClick) && (
        <div className="flex items-center justify-between gap-4">
          <p className="mc-typo-heading-01-semibold mc-fg-loud mc-cb-name mc-cb-title min-w-0 flex-1">{title}</p>
          {onMoreClick && (
            <ChartButton size="icon" corner="rounded" aria-label="More options" onClick={onMoreClick}>
              <DotsHorizontalIcon />
            </ChartButton>
          )}
        </div>
      )}

      {hasFigures && (
        <>
          {/* Figma "Total Revenue Row": the figures share the row with the button (each wraps under on a narrow card) */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
            {stats.map((stat, i) => (
              <Figure key={i} stat={stat} index={i} format={money} formatBadge={badgeNumber} />
            ))}
            {action && (
              <span data-slot="category-breakdown-chart-action" className="flex shrink-0">
                <ChartButton corner="rounded" onClick={action.onClick} className="mc-fg-normal">
                  {action.icon}
                  {action.label}
                </ChartButton>
              </span>
            )}
          </div>
          {/* Figma "Divider": 1px of Border/Soft */}
          <div aria-hidden data-slot="category-breakdown-chart-divider" className="mc-cb-divider" />
        </>
      )}

      {shown.length === 0 ? (
        <p data-slot="category-breakdown-chart-empty" className="mc-typo-label-02-medium mc-fg-soft mc-cb-empty">
          {emptyText}
        </p>
      ) : (
        <div ref={setStrip} className="w-full min-w-0">
          {width > 0 && (
            <CategoryStrip
              categories={shown}
              width={width}
              labels={labels}
              meterHeight={meterHeight}
              money={money}
              totalLabel={totalLabel ?? (sample ? "monthly expenses" : "the total")}
              name={name}
              locale={locale}
              category={category}
              defaultCategory={defaultCategory}
              onCategoryChange={onCategoryChange}
            />
          )}
        </div>
      )}
    </ChartCard>
  )
}

export {
  CATEGORY_BREAKDOWN_PALETTE,
  CategoryBreakdownChart,
  sampleCategoryBreakdownCategories,
  sampleCategoryBreakdownStats,
  type CategoryBreakdownAction,
  type CategoryBreakdownCategory,
  type CategoryBreakdownChartProps,
  type CategoryBreakdownStat,
}
