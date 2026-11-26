import * as React from "react"

import { cn } from "@/utils/cn"

// Pieces of the mebius charts kit that the Saving Progress chart needs and the shared chart-ui files do not have:
// two icons, the legend swatch (kit ui/chart-swatch.tsx) and the dark tooltip's two lines (kit ui/chart-tooltip-lines.tsx).
// Their colours are the `.mc-sp-*` rules of saving-progress-chart.css; they render inside a `.mebius-chart` element.

type IconProps = React.ComponentPropsWithoutRef<"svg">

/** Untitled UI "piggy-bank-01" solid (Figma 14px): the kit's Saving Progress tile. */
function PiggyBankIcon(props: IconProps) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden data-slot="icon" {...props}>
      <path d="M6.7085 5.25008C7.83608 5.25008 8.75016 4.336 8.75016 3.20841C8.75016 2.08083 7.83608 1.16675 6.7085 1.16675C5.58091 1.16675 4.66683 2.08083 4.66683 3.20841C4.66683 4.336 5.58091 5.25008 6.7085 5.25008Z" />
      <path d="M4.06921 5.03309C3.92998 4.83209 3.86037 4.73159 3.78539 4.69838C3.71808 4.66858 3.64722 4.66493 3.5772 4.68767C3.49921 4.713 3.43787 4.78457 3.3152 4.9277C2.82292 5.50205 2.48717 6.21497 2.37483 7.00019H2.3335C2.01133 7.00019 1.75016 6.73902 1.75016 6.41685C1.75016 6.20167 1.86637 6.01294 2.04225 5.9112C2.32112 5.74989 2.41642 5.39304 2.2551 5.11418C2.09378 4.83531 1.73694 4.74001 1.45807 4.90133C0.936518 5.20303 0.583496 5.76837 0.583496 6.41685C0.583496 7.38335 1.367 8.16685 2.3335 8.16685H2.37486C2.50082 9.04667 2.9074 9.8364 3.50013 10.4413L3.50012 11.7971C3.5001 11.8665 3.50007 11.9495 3.50604 12.0226C3.51296 12.1073 3.53072 12.2287 3.5955 12.3558C3.67939 12.5204 3.81324 12.6543 3.97789 12.7382C4.10502 12.803 4.22635 12.8207 4.31106 12.8276C4.38414 12.8336 4.46711 12.8336 4.53658 12.8336H5.67197C5.74144 12.8336 5.82445 12.8336 5.89753 12.8276C5.98224 12.8207 6.10357 12.803 6.2307 12.7382C6.39534 12.6543 6.5292 12.5204 6.61309 12.3558C6.67787 12.2287 6.69563 12.1073 6.70255 12.0226C6.70852 11.9495 6.70849 11.8665 6.70846 11.7971L6.70846 11.6669H7.2918L7.2918 11.7968C7.29177 11.8663 7.29174 11.9493 7.29771 12.0224C7.30463 12.1071 7.32239 12.2284 7.38717 12.3556C7.47106 12.5202 7.60492 12.6541 7.76956 12.738C7.89669 12.8027 8.01802 12.8205 8.10273 12.8274C8.17581 12.8334 8.25877 12.8334 8.32824 12.8333H9.46368C9.53315 12.8334 9.61616 12.8334 9.68924 12.8274C9.77395 12.8205 9.89528 12.8027 10.0224 12.738C10.1871 12.6541 10.3209 12.5202 10.4048 12.3556C10.4696 12.2284 10.4873 12.1071 10.4943 12.0224C10.5002 11.9493 10.5002 11.8663 10.5002 11.7968L10.5002 11.2736C11.1455 10.9671 11.697 10.4968 12.1015 9.91667L12.3803 9.91667C12.4498 9.9167 12.5328 9.91673 12.6059 9.91076C12.6906 9.90384 12.8119 9.88608 12.9391 9.8213C13.1037 9.73741 13.2376 9.60355 13.3215 9.43891C13.3863 9.31178 13.404 9.19045 13.4109 9.10574C13.4169 9.03266 13.4169 8.94968 13.4168 8.88022V6.86219C13.4169 6.79602 13.4169 6.71699 13.4115 6.64729C13.4052 6.56668 13.3891 6.45105 13.3302 6.32865C13.2442 6.15009 13.1001 6.00601 12.9215 5.92001C12.7991 5.86105 12.6835 5.84499 12.6029 5.83871C12.5509 5.83466 12.4936 5.83365 12.4404 5.8334C12.2446 5.42114 11.982 5.04726 11.6668 4.7256L11.6668 4.10226C11.6669 4.01194 11.6669 3.90971 11.6591 3.82178C11.6504 3.72469 11.6278 3.57458 11.5356 3.4258C11.4207 3.2403 11.2406 3.10445 11.0307 3.04489C10.8623 2.99712 10.7117 3.01663 10.616 3.03498C10.5293 3.0516 10.431 3.07972 10.3442 3.10456L10.2533 3.13053C10.1337 3.16469 10.0739 3.18177 10.0319 3.21256C9.99127 3.24229 9.96644 3.27159 9.94377 3.31652C9.92029 3.36306 9.9122 3.43403 9.896 3.57598C9.71365 5.17479 8.35611 6.41675 6.7085 6.41675C5.61446 6.41675 4.64831 5.86915 4.06921 5.03309Z" />
    </svg>
  )
}

/** A solid phone handset (Heroicons "phone" mini, MIT), drawn at the tile's 12px: for call-centre uses of the chart. */
function PhoneIcon(props: IconProps) {
  return (
    <svg width="12" height="12" viewBox="0 0 20 20" fill="currentColor" aria-hidden data-slot="icon" {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M2 3.5A1.5 1.5 0 0 1 3.5 2h1.148a1.5 1.5 0 0 1 1.465 1.175l.513 2.31a1.5 1.5 0 0 1-1.014 1.73l-.665.222a.75.75 0 0 0-.466.931 10.5 10.5 0 0 0 6.43 6.43.75.75 0 0 0 .932-.466l.222-.666a1.5 1.5 0 0 1 1.729-1.013l2.31.513A1.5 1.5 0 0 1 18 15.352V16.5a1.5 1.5 0 0 1-1.5 1.5H15C7.82 18 2 12.18 2 5V3.5Z"
      />
    </svg>
  )
}

/** The colours a legend swatch can take; without one it is the kit's neutral grey. */
type ChartSwatchTone = "brand" | "green" | "red" | "amber" | "blue"

/**
 * The kit's 16 × 6 legend swatch: 2px corners, two soft drop shadows, a white inner glow and a 0.5px white stroke that
 * fades from 26% at the top. `tone` picks the colour (the app's --brand, --green, --red, --amber, --blue).
 */
function ChartSwatch({ tone, className, ...props }: React.ComponentPropsWithoutRef<"span"> & { tone?: ChartSwatchTone }) {
  const gradient = `mc-sp-swatch-${React.useId().replace(/[^\w-]/g, "")}`
  return (
    <span aria-hidden data-slot="chart-swatch" data-tone={tone} className={cn("mc-sp-swatch relative inline-block h-1.5 w-4 shrink-0 rounded-[2px]", className)} {...props}>
      {/* an SVG stroke, so the half pixel is anti-aliased like Figma's (a 0.5px border draws a full pixel at 1x) */}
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

/** The two lines of the kit's dark tooltip: the label (14px, light grey) over the value (16px medium, white). */
function ChartTooltipLines({ label, value }: { label: React.ReactNode; value: React.ReactNode }) {
  return (
    <>
      <span className="mc-typo-label-02-regular mc-hug-w mc-sp-tip-label">{label}</span>
      <span className="mc-typo-label-03-medium mc-hug-w mc-sp-tip-value">{value}</span>
    </>
  )
}

export { ChartSwatch, ChartTooltipLines, PhoneIcon, PiggyBankIcon, type ChartSwatchTone }
