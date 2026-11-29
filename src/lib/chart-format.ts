// Ported from the mebius charts kit (src/lib/chart-format.ts): the formatters the Average Sales chart uses, plus
// formatNumber for charts of counts.

const cache = new Map<string, Intl.NumberFormat>()

function formatter(locale: string, options: Intl.NumberFormatOptions) {
  const key = `${locale}|${JSON.stringify(options)}`
  let format = cache.get(key)
  if (!format) {
    format = new Intl.NumberFormat(locale, options)
    cache.set(key, format)
  }
  return format
}

export type CurrencyFormatOptions = {
  locale?: string
  currency?: string
  /** "always" adds a "+" to positive values ("+$4,250.00"); "auto" only marks negatives. */
  signDisplay?: "auto" | "always" | "exceptZero"
  /** Fraction digits; currency default (2 for USD) when omitted. */
  maximumFractionDigits?: number
  /** false drops the thousands separators ("$4000"). */
  useGrouping?: boolean
}

/** 320418.16 → "$320,418.16", -120.62 → "-$120.62". */
export function formatCurrency(value: number, { locale = "en-US", currency = "USD", signDisplay = "auto", maximumFractionDigits, useGrouping }: CurrencyFormatOptions = {}) {
  return formatter(locale, {
    style: "currency",
    currency,
    signDisplay,
    ...(maximumFractionDigits !== undefined ? { maximumFractionDigits, minimumFractionDigits: Math.min(maximumFractionDigits, 2) } : {}),
    ...(useGrouping === false ? { useGrouping: false } : {}),
  }).format(value)
}

export type PercentFormatOptions = Omit<CurrencyFormatOptions, "currency" | "useGrouping"> & {
  /** Fixed digits: 2 shows 13.7 as "13.70%" (by default trailing zeros are dropped). */
  minimumFractionDigits?: number
}

/** -1.16 → "-1.16%", 12 → "+12%" with signDisplay "always". The value is in percent, not a fraction. */
export function formatPercent(value: number, { locale = "en-US", signDisplay = "auto", maximumFractionDigits = 2, minimumFractionDigits }: PercentFormatOptions = {}) {
  return formatter(locale, {
    style: "percent",
    signDisplay,
    maximumFractionDigits: Math.max(maximumFractionDigits, minimumFractionDigits ?? 0),
    ...(minimumFractionDigits !== undefined ? { minimumFractionDigits } : {}),
  }).format(value / 100)
}

export type NumberFormatOptions = {
  locale?: string
  signDisplay?: "auto" | "always" | "exceptZero"
  /** "compact" shortens large numbers: 18_800_000 → "18.8M". */
  notation?: "standard" | "compact"
  maximumFractionDigits?: number
  minimumFractionDigits?: number
}

/** Counts and plain amounts: 1234 → "1,234", 18_800_000 → "18.8M" with notation "compact". */
export function formatNumber(value: number, { locale = "en-US", signDisplay = "auto", notation = "standard", maximumFractionDigits = notation === "compact" ? 1 : 0, minimumFractionDigits }: NumberFormatOptions = {}) {
  return formatter(locale, {
    signDisplay,
    notation,
    maximumFractionDigits: Math.max(maximumFractionDigits, minimumFractionDigits ?? 0),
    ...(minimumFractionDigits !== undefined ? { minimumFractionDigits } : {}),
  }).format(value)
}

export type CompactCurrencyFormatOptions = Pick<CurrencyFormatOptions, "locale" | "currency" | "signDisplay"> & {
  /** Digits after the K, M or B; 1 by default ("$12.5K"). */
  maximumFractionDigits?: number
  /** Fixed digits: 1 shows 70_000_000 as "$70.0M" (by default trailing zeros are dropped: "$70M"). */
  minimumFractionDigits?: number
}

/** Axis amounts: 25000 → "$25K", 12500 → "$12.5K", 0 → "$0". */
export function formatCompactCurrency(
  value: number,
  { locale = "en-US", currency = "USD", signDisplay = "auto", maximumFractionDigits = 1, minimumFractionDigits }: CompactCurrencyFormatOptions = {},
) {
  return formatter(locale, {
    style: "currency",
    currency,
    notation: "compact",
    signDisplay,
    maximumFractionDigits: Math.max(maximumFractionDigits, minimumFractionDigits ?? 0),
    ...(minimumFractionDigits !== undefined ? { minimumFractionDigits } : {}),
  }).format(value)
}

/** Thin / narrow no-break spaces (U+2009, U+202F) that some ICU builds print, as plain spaces. */
export function plainSpaces(text: string) {
  return text.replace(/[  ]/g, " ")
}

const dateCache = new Map<string, Intl.DateTimeFormat>()

/**
 * A calendar day ("2025-04-17") in the locale, with no time-zone shift: `{ month: "short" }` → "Apr",
 * `{ month: "long" }` → "April". Text that is not a date comes back unchanged.
 */
export function formatDay(date: string, options: Intl.DateTimeFormatOptions, locale = "en-US") {
  const key = `${locale}|${JSON.stringify(options)}`
  let format = dateCache.get(key)
  if (!format) {
    format = new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" })
    dateCache.set(key, format)
  }
  const time = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T00:00:00Z` : date)
  return Number.isNaN(time) ? date : plainSpaces(format.format(time))
}
