import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu"
import { animate } from "animejs"
import * as React from "react"

import { CheckIcon } from "@/components/chart-ui/chart-icons"
import { releaseStyles, useReducedMotion } from "@/hooks/use-chart-motion"
import { cn } from "@/utils/cn"

/**
 * A small menu for the chart cards' period buttons ("6 months ▾"), built on Radix DropdownMenu: a white surface with
 * a hairline ring and a soft shadow, 14px text and a check on the selected item, opening with an anime.js scale-in.
 * The content is portalled to <body>, outside the card, so it carries the `mebius-chart` class itself to get the
 * chart tokens; its colours are the `.mc-menu` rules of average-sales-chart.css.
 */
function ChartMenu(props: React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Root>) {
  return <DropdownMenuPrimitive.Root {...props} />
}

const ChartMenuTrigger = React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Trigger>
>(function ChartMenuTrigger(props, ref) {
  return <DropdownMenuPrimitive.Trigger ref={ref} data-slot="chart-menu-trigger" {...props} />
})

const ChartMenuContent = React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Content> & { container?: HTMLElement | null }
>(function ChartMenuContent({ className, sideOffset = 8, align = "end", container, ...props }, ref) {
  const reduced = useReducedMotion()
  // Radix mounts the content when the menu opens: animate it in from the trigger side.
  const enter = React.useCallback(
    (node: HTMLDivElement | null) => {
      if (typeof ref === "function") ref(node)
      else if (ref) ref.current = node
      if (!node || reduced) return
      animate(node, { opacity: [0, 1], scale: [0.96, 1], translateY: [-4, 0], duration: 220, ease: "outQuad", onComplete: releaseStyles("opacity", "transform") })
    },
    [ref, reduced],
  )
  return (
    <DropdownMenuPrimitive.Portal container={container}>
      <DropdownMenuPrimitive.Content
        ref={enter}
        data-slot="chart-menu-content"
        sideOffset={sideOffset}
        align={align}
        className={cn("mebius-chart mc-menu min-w-[140px] rounded-xl p-1", className)}
        {...props}
      />
    </DropdownMenuPrimitive.Portal>
  )
})

function ChartMenuRadioGroup(props: React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.RadioGroup>) {
  return <DropdownMenuPrimitive.RadioGroup data-slot="chart-menu-radio-group" {...props} />
}

function ChartMenuRadioItem({ className, children, ...props }: React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.RadioItem>) {
  return (
    <DropdownMenuPrimitive.RadioItem
      data-slot="chart-menu-radio-item"
      className={cn(
        "mc-menu-item mc-typo-label-02-medium flex cursor-pointer select-none items-center justify-between gap-3 whitespace-nowrap rounded-lg px-2.5 py-2",
        className,
      )}
      {...props}
    >
      {children}
      <DropdownMenuPrimitive.ItemIndicator>
        <CheckIcon />
      </DropdownMenuPrimitive.ItemIndicator>
    </DropdownMenuPrimitive.RadioItem>
  )
}

export { ChartMenu, ChartMenuContent, ChartMenuRadioGroup, ChartMenuRadioItem, ChartMenuTrigger }
