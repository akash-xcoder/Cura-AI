import * as React from "react"

// The icons of the mebius charts kit (src/components/ui/chart-icons.tsx) that the Average Sales chart uses, drawn in
// currentColor so the colour comes from the text colour. Each keeps its Figma size as the default width/height.

type IconProps = React.ComponentPropsWithoutRef<"svg">

/** Untitled UI "dots-horizontal" (24px, 2px stroke). */
function DotsHorizontalIcon(props: IconProps) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      data-slot="icon"
      {...props}
    >
      <path d="M13 12C13 12.5523 12.5523 13 12 13C11.4477 13 11 12.5523 11 12C11 11.4477 11.4477 11 12 11C12.5523 11 13 11.4477 13 12ZM20 12C20 12.5523 19.5523 13 19 13C18.4477 13 18 12.5523 18 12C18 11.4477 18.4477 11 19 11C19.5523 11 20 11.4477 20 12ZM6 12C6 12.5523 5.55228 13 5 13C4.44772 13 4 12.5523 4 12C4 11.4477 4.44772 11 5 11C5.55228 11 6 11.4477 6 12Z" />
    </svg>
  )
}

/** Untitled UI "arrow-circle-up" solid (Figma 12px). */
function ArrowCircleUpIcon(props: IconProps) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden data-slot="icon" {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M6 11.5C9.03756 11.5 11.5 9.03757 11.5 6C11.5 2.96243 9.03757 0.500001 6 0.5C2.96243 0.5 0.5 2.96243 0.5 6C0.499999 9.03757 2.96243 11.5 6 11.5ZM6 8.5C5.72386 8.5 5.5 8.27614 5.5 8V5.20711L4.35355 6.35355C4.15829 6.54882 3.84171 6.54882 3.64645 6.35355C3.45118 6.15829 3.45118 5.84171 3.64645 5.64645L5.64645 3.64645C5.84171 3.45118 6.15829 3.45118 6.35355 3.64645L8.35355 5.64645C8.54882 5.84171 8.54882 6.15829 8.35355 6.35355C8.15829 6.54882 7.84171 6.54882 7.64645 6.35355L6.5 5.20711V8C6.5 8.27614 6.27614 8.5 6 8.5Z"
      />
    </svg>
  )
}

/** Untitled UI "arrow-circle-down" solid (12px): arrow-circle-up mirrored, as in the Untitled UI set. */
function ArrowCircleDownIcon(props: IconProps) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden data-slot="icon" {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M6 0.5C9.03756 0.5 11.5 2.96243 11.5 6C11.5 9.03757 9.03757 11.5 6 11.5C2.96243 11.5 0.5 9.03757 0.5 6C0.499999 2.96243 2.96243 0.5 6 0.5ZM6 3.5C5.72386 3.5 5.5 3.72386 5.5 4V6.79289L4.35355 5.64645C4.15829 5.45118 3.84171 5.45118 3.64645 5.64645C3.45118 5.84171 3.45118 6.15829 3.64645 6.35355L5.64645 8.35355C5.84171 8.54882 6.15829 8.54882 6.35355 8.35355L8.35355 6.35355C8.54882 6.15829 8.54882 5.84171 8.35355 5.64645C8.15829 5.45118 7.84171 5.45118 7.64645 5.64645L6.5 6.79289V4C6.5 3.72386 6.27614 3.5 6 3.5Z"
      />
    </svg>
  )
}

/** Untitled UI "chevron-down" (Figma 16px, 1.33px stroke). */
function ChevronDownIcon(props: IconProps) {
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
      <path d="M4 6L8 10L12 6" />
    </svg>
  )
}

/** A check mark for selected menu items, drawn like the Untitled UI "check" at 16px. */
function CheckIcon(props: IconProps) {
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
      <path d="M13.3333 4L6 11.3333L2.66667 8" />
    </svg>
  )
}

/** Untitled UI "calendar" solid (Figma 16px), the period buttons' glyph. */
function CalendarSolidIcon(props: IconProps) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden data-slot="icon" {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M10.6668 0.666504C11.035 0.666504 11.3335 0.964981 11.3335 1.33317V2.00092C11.6505 2.0031 11.9275 2.00965 12.168 2.0293C12.5428 2.05992 12.8872 2.12563 13.2108 2.29049C13.7126 2.54615 14.1205 2.9541 14.3762 3.45586C14.541 3.77942 14.6068 4.12389 14.6374 4.49862C14.6668 4.85941 14.6668 5.30232 14.6668 5.83896V11.4941C14.6668 12.0307 14.6668 12.4736 14.6374 12.8344C14.6068 13.2091 14.541 13.5536 14.3762 13.8771C14.1205 14.3789 13.7126 14.7869 13.2108 15.0425C12.8872 15.2074 12.5428 15.2731 12.168 15.3037C11.8073 15.3332 11.3644 15.3332 10.8277 15.3332H5.17261C4.63597 15.3332 4.19307 15.3332 3.83228 15.3037C3.45755 15.2731 3.11308 15.2074 2.78952 15.0425C2.28776 14.7869 1.87981 14.3789 1.62415 13.8771C1.45929 13.5536 1.39358 13.2091 1.36296 12.8344C1.33348 12.4736 1.33349 12.0307 1.3335 11.494V5.83897C1.33349 5.30233 1.33348 4.85942 1.36296 4.49862C1.39358 4.12389 1.45929 3.77942 1.62415 3.45586C1.87981 2.9541 2.28776 2.54615 2.78952 2.29049C3.11308 2.12563 3.45755 2.05992 3.83228 2.0293C4.07282 2.00965 4.34985 2.0031 4.66683 2.00092V1.33317C4.66683 0.964981 4.96531 0.666504 5.3335 0.666504C5.70169 0.666504 6.00016 0.964981 6.00016 1.33317V1.99984H10.0002V1.33317C10.0002 0.964981 10.2986 0.666504 10.6668 0.666504ZM4.66683 3.33435V3.99984C4.66683 4.36803 4.96531 4.6665 5.3335 4.6665C5.70169 4.6665 6.00016 4.36803 6.00016 3.99984V3.33317H10.0002V3.99984C10.0002 4.36803 10.2986 4.6665 10.6668 4.6665C11.035 4.6665 11.3335 4.36803 11.3335 3.99984V3.33435C11.6305 3.33643 11.8637 3.34221 12.0595 3.35821C12.3517 3.38209 12.5012 3.42537 12.6055 3.4785C12.8564 3.60633 13.0603 3.8103 13.1882 4.06118C13.2413 4.16545 13.2846 4.31492 13.3085 4.6072C13.333 4.90726 13.3335 5.29545 13.3335 5.8665V5.99984H2.66683V5.8665C2.66683 5.29545 2.66735 4.90726 2.69186 4.6072C2.71574 4.31492 2.75903 4.16545 2.81216 4.06118C2.93999 3.8103 3.14396 3.60633 3.39484 3.4785C3.49911 3.42537 3.64858 3.38209 3.94086 3.35821C4.13658 3.34221 4.36981 3.33643 4.66683 3.33435Z"
      />
    </svg>
  )
}

export { ArrowCircleDownIcon, ArrowCircleUpIcon, CalendarSolidIcon, CheckIcon, ChevronDownIcon, DotsHorizontalIcon }
