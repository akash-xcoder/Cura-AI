# AverageSalesChart

An isometric box chart with a value panel, ported from the mebius charts kit ("Average Sales Chart"). One box per
entry; the highlighted box is filled with the brand purple and the panel on the left shows its value, an optional
change badge, an optional "of goal met" line and an optional note. Hover, tap or the arrow keys pick a box.

```jsx
import { AverageSalesChart } from "@/components/average-sales-chart"
```

The component imports its own stylesheet (`average-sales-chart.css`). All tokens live on the `.mebius-chart` wrapper
and read the app's variables (`--brand`, `--brand-soft`, `--ink`, `--ink-2`, `--ink-3`, `--surface-2`, `--hair`,
`--red`, `--shadow`, `--font`), so it follows the skin. Needs `animejs` (v4) and `@radix-ui/react-dropdown-menu`.

## Data

```ts
type AverageSalesMonth = {
  month?: string  // ISO date of the month's first day, "2026-04-01"; drawn as "Apr"
  label?: string  // the box's own text ("High"); used instead of the month when present
  value: number
  note?: string   // a line at the bottom of the panel while the box is highlighted
}
```

Give every entry a `month` or a `label` (unique ones: they identify the box when the data changes). Entries are drawn
left to right in array order. Three to eight boxes are the intended range: the box width and gap are derived from the
count (six boxes in a 592px plot are the kit's 78.67px boxes 24px apart; three are 138px, eight are 58px).

## Props

All other `div` props (`className`, `style`, `id`, …) go to the card.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `data` | `AverageSalesMonth[]` | the kit's sample (13 months of revenue) | Oldest first. |
| `title` | `string` | `"Average Sales"` | Card heading, also the group's accessible name. |
| `valueLabel` | `string` | `"Total revenue"` | The line over the highlighted value. |
| `formatValue` | `(value: number) => string` | currency from `locale` / `currency` (`"$2,891.12"`) | Panel value and screen-reader text. Also called with fractions while the value counts up: round inside it for counts. |
| `formatCompact` | `(value: number) => string` | compact currency (`"$6K"`) | Formats the goal in "48% of $6K goal met". |
| `goal` | `number` | none (`6000` for the sample) | Without it, or with `0`, the "of goal met" line is hidden. |
| `periods` | `{ value: string; label: string; months: number }[]` | none (3 / 6 / 12 months for the sample) | Each period shows the latest `months` entries. Without it, or with `[]`, there is no menu and every entry is drawn. `defaultAverageSalesPeriods` is the kit's list. |
| `period` / `defaultPeriod` / `onPeriodChange` | `string` / `string` / `(period: string) => void` | – / `"6m"` / – | Controlled or uncontrolled period (`value` of a period). |
| `index` / `defaultIndex` / `onIndexChange` | `number` / `number` / `(index: number, datum: AverageSalesMonth) => void` | – / last entry (April for the sample) / – | The highlighted box, an index into `data`. |
| `showChange` | `boolean` | `true` for months, `false` when any entry has a `label` | The badge with the change from the entry before. |
| `formatMonth` | `(month: string, context: "axis" \| "label") => string` | `"Apr"` / `"April 2026"` | Not called for entries with a `label`. |
| `onMoreClick` | `() => void` | – | The ⋯ button is only drawn when this is given. |
| `locale` / `currency` | `string` | `"en-US"` / `"USD"` | Used by the default formatters and the percentages. |

Also exported: `sampleAverageSalesData`, `defaultAverageSalesPeriods` and the types `AverageSalesChartProps`,
`AverageSalesMonth` (alias `AverageSalesDatum`), `AverageSalesPeriod`.

## Examples

Monthly values with a goal (and the kit's period menu):

```jsx
import { AverageSalesChart, defaultAverageSalesPeriods } from "@/components/average-sales-chart"

const visits = [
  { month: "2026-01-01", value: 412 },
  { month: "2026-02-01", value: 388 },
  { month: "2026-03-01", value: 455 },
  { month: "2026-04-01", value: 501, note: "The follow-up reminders went live in April" },
  { month: "2026-05-01", value: 476 },
  { month: "2026-06-01", value: 530 },
]

<AverageSalesChart
  title="Follow-up visits"
  valueLabel="Visits this month"
  data={visits}
  goal={600}
  periods={defaultAverageSalesPeriods}
  defaultPeriod="6m"
  formatValue={(v) => Math.round(v).toLocaleString("en-US")}
  formatCompact={(v) => Math.round(v).toLocaleString("en-US")}
/>
```

Three labelled categories with counts (no goal, no menu, no change badge):

```jsx
const byRisk = [
  { label: "Low", value: 42, note: "Routine follow-up" },
  { label: "Medium", value: 17, note: "Review within the week" },
  { label: "High", value: 6, note: "Call today" },
]

<AverageSalesChart
  title="Patients by risk"
  valueLabel="Patients"
  data={byRisk}
  formatValue={(v) => String(Math.round(v))}
/>
```

## Notes

- Layout: the panel is 197px wide and the plot takes the rest. In a card too narrow for the panel plus a 260px plot
  (about 550px of card width) the plot wraps under the panel.
- The card uses the kit's shape (24px radius, 20px padding) and the app's `--shadow`. Override the Tailwind classes
  through `className` (`rounded-xl`, `p-4`), and the shadow with `style={{ "--mc-card-shadow": "none" }}` when the
  chart sits inside a card of your own. `--mc-accent` recolours the highlighted box.
- `prefers-reduced-motion: reduce` turns every animation off; the chart then renders its final state at once.
- The value is one 32px line and does not shrink or wrap: a long formatted value overflows the 197px panel.
