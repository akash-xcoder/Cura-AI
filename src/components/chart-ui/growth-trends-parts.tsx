import * as React from "react"

// Pieces of the mebius charts kit that the Growth Trends chart needs and the shared chart-ui files do not have:
// the ↗ icon of each row's open button (kit chart-icons.tsx), drawn in currentColor.

type IconProps = React.ComponentPropsWithoutRef<"svg">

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

export { ArrowUpRightIcon }
