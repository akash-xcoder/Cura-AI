import * as React from "react"

import { cn } from "@/utils/cn"

// The pieces of the mebius charts kit that the Revenue by Product Line chart needs and the shared chart-ui files do not
// have: the 12px legend dot, the tooltip's colour swatch and two icons. Their colours and shadows are the `.mc-rbl-*`
// rules of revenue-by-product-line-chart.css (Tailwind v3 here has no colour or shadow utilities for the kit's tokens).

type IconProps = React.ComponentPropsWithoutRef<"svg">

/** Untitled UI "line-chart-up" solid (Figma 20px): the icon of the note under the chart. */
function LineChartUpIcon(props: IconProps) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden data-slot="icon" {...props}>
      <path d="M2.50033 1.6665C2.96057 1.6665 3.33366 2.0396 3.33366 2.49984V16.1665C3.33366 16.4136 3.33431 16.5488 3.34225 16.646L3.3432 16.657L3.35419 16.6579C3.45135 16.6659 3.58656 16.6665 3.83366 16.6665H17.5003C17.9606 16.6665 18.3337 17.0396 18.3337 17.4998C18.3337 17.9601 17.9606 18.3332 17.5003 18.3332L3.80712 18.3332C3.59681 18.3332 3.39193 18.3332 3.21847 18.319C3.02798 18.3035 2.8032 18.2668 2.57701 18.1515C2.26341 17.9917 2.00844 17.7368 1.84865 17.4232C1.7334 17.197 1.69668 16.9722 1.68112 16.7817C1.66694 16.6082 1.66697 16.4034 1.66699 16.1931L1.667 2.49984C1.667 2.0396 2.04009 1.6665 2.50033 1.6665Z" />
      <path d="M16.667 7.84502V9.1665C16.667 9.62674 17.0401 9.99984 17.5003 9.99984C17.9606 9.99984 18.3337 9.62674 18.3337 9.1665V5.83317C18.3337 5.37293 17.9606 4.99984 17.5003 4.99984H14.167C13.7068 4.99984 13.3337 5.37293 13.3337 5.83317C13.3337 6.29341 13.7068 6.6665 14.167 6.6665H15.4885L12.5003 9.65466L11.0474 8.20168C10.9772 8.13146 10.8934 8.04761 10.8135 7.9798C10.721 7.90122 10.5805 7.7966 10.3866 7.73361C10.1355 7.65203 9.86511 7.65203 9.61405 7.73361C9.42019 7.7966 9.27969 7.90122 9.18713 7.9798C9.10725 8.04761 9.02346 8.13146 8.9533 8.20168L5.2444 11.9106C4.91897 12.236 4.91897 12.7637 5.2444 13.0891C5.56984 13.4145 6.09748 13.4145 6.42291 13.0891L10.0003 9.51168L11.4533 10.9647C11.5235 11.0349 11.6073 11.1187 11.6871 11.1865C11.7797 11.2651 11.9202 11.3697 12.1141 11.4327C12.3651 11.5143 12.6355 11.5143 12.8866 11.4327C13.0805 11.3697 13.221 11.2651 13.3135 11.1865C13.3934 11.1187 13.4772 11.0349 13.5473 10.9647L16.667 7.84502Z" />
    </svg>
  )
}

/** Untitled UI "arrow-up-right" (Figma 16px, 1.33px stroke). */
function ArrowUpRightIcon(props: IconProps) {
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
      <path d="M4.66699 11.3334L11.3337 4.66675M11.3337 11.3334V4.66675H4.66699" />
    </svg>
  )
}

/**
 * The kit's ChartLegendDot at its 12px size: a round swatch with a 0.86px ring, a soft drop shadow, a faint inner
 * shadow along the bottom and a white inside stroke that fades out downward. The fill and the ring are the
 * `--mc-rbl-dot` and `--mc-rbl-dot-ring` CSS variables (set them in `style`).
 */
function ChartLegendDot({ className, ...props }: React.ComponentPropsWithoutRef<"span">) {
  // useId() may contain characters that don't belong in a url(#…) reference
  const gradient = `mc-rbl-dot-${React.useId().replace(/[^\w-]/g, "")}`
  return (
    <span aria-hidden data-slot="chart-legend-dot" className={cn("mc-rbl-dot relative inline-block h-3 w-3 shrink-0 rounded-full", className)} {...props}>
      <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity={0.24} />
            <stop offset="1" stopColor="#fff" stopOpacity={0} />
          </linearGradient>
        </defs>
        {/* a filled ring: Chrome draws strokes under 1px as shifted hairlines */}
        <path d="M6 0A6 6 0 1 1 6 12A6 6 0 1 1 6 0ZM6 0.857A5.143 5.143 0 1 0 6 11.143A5.143 5.143 0 1 0 6 0.857Z" fillRule="evenodd" fill={`url(#${gradient})`} />
      </svg>
    </span>
  )
}

/**
 * The kit's ChartSwatch, here 4 × 20 as the tooltip draws it: 2px corners, two soft drop shadows, a white inner glow
 * and a 0.5px white stroke that fades from 26% at the top. The colour is the `--mc-rbl-swatch` CSS variable.
 */
function ChartSwatch({ className, ...props }: React.ComponentPropsWithoutRef<"span">) {
  const gradient = `mc-rbl-swatch-${React.useId().replace(/[^\w-]/g, "")}`
  return (
    <span aria-hidden data-slot="chart-swatch" className={cn("mc-rbl-swatch relative inline-block shrink-0", className)} {...props}>
      <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity={0.26} />
            <stop offset="0.4" stopColor="#fff" stopOpacity={0.0624} />
          </linearGradient>
        </defs>
        <rect x="0.25" y="0.25" rx="1.75" fill="none" stroke={`url(#${gradient})`} strokeWidth={0.5} style={{ width: "calc(100% - 0.5px)", height: "calc(100% - 0.5px)" }} />
      </svg>
    </span>
  )
}

export { ArrowUpRightIcon, ChartLegendDot, ChartSwatch, LineChartUpIcon }
