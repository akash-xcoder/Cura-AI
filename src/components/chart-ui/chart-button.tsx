import * as React from "react"

import { cn } from "@/utils/cn"

type ChartButtonProps = React.ComponentPropsWithoutRef<"button"> & {
  /**
   * "secondary" (white, the default) or "primary": filled with the --mc-button-accent CSS variable (the brand purple
   * unless set, e.g. `style={{ "--mc-button-accent": "var(--red)" }}`), white text.
   */
  variant?: "secondary" | "primary"
  /** "default": 12px corners; "rounded": a pill. */
  corner?: "default" | "rounded"
  /** "icon": a 36 × 36 square around one 16px icon. */
  size?: "default" | "icon"
}

/**
 * The kit's "Button". Secondary: white with a hairline ring and a soft drop shadow, 10px padding, 16px medium text
 * that keeps 2px of extra padding on each side, and 16px muted icons 4px from it. Primary: the accent colour with a
 * ring of itself, a white inner glow and a white inside stroke. Disabled is 50% opacity. Text children are wrapped in
 * the label span for you, so `<ChartButton>2025<ChevronDownIcon /></ChartButton>` is the whole button.
 *
 * Colours, shadows, hover and focus states are the `.mc-button` rules of average-sales-chart.css; it has to render
 * inside a `.mebius-chart` element (ChartCard). React 18: forwardRef, so a Radix `asChild` trigger can hold it.
 */
const ChartButton = React.forwardRef<HTMLButtonElement, ChartButtonProps>(function ChartButton(
  { variant = "secondary", corner = "default", size = "default", type = "button", className, children, ...props },
  ref,
) {
  const primary = variant === "primary"
  return (
    <button
      ref={ref}
      type={type}
      data-slot="chart-button"
      data-variant={variant}
      className={cn(
        "mc-button mc-typo-label-03-medium relative inline-flex shrink-0 cursor-pointer select-none items-center justify-center gap-1 whitespace-nowrap",
        primary ? "px-3 py-2.5" : "p-2.5",
        corner === "rounded" ? "rounded-full" : "rounded-xl",
        size === "icon" && "h-9 w-9 p-0",
        className,
      )}
      {...props}
    >
      {primary && (
        // the inside stroke: white at 16% fading to 8%
        <span aria-hidden className="mc-button-stroke pointer-events-none absolute inset-0" />
      )}
      {React.Children.map(children, (child) =>
        typeof child === "string" || typeof child === "number" ? (
          <span data-slot="chart-button-label" className="mc-hug-w px-0.5">
            {child}
          </span>
        ) : (
          child
        ),
      )}
    </button>
  )
})

export { ChartButton, type ChartButtonProps }
