import { useCallback, useRef, useState } from "react"

/**
 * The content-box size of an element, kept up to date with a ResizeObserver. Returns a callback ref and the size,
 * which starts at `initial`, so a chart can draw at its design size before it is measured.
 *
 * React 18: a callback ref cannot return a cleanup (the kit relies on that React 19 behaviour), so the observer
 * lives in a ref and is disconnected when React calls the callback with null (unmount) or with another node.
 */
export function useChartSize<T extends HTMLElement = HTMLDivElement>(initial: { width: number; height: number }) {
  const [size, setSize] = useState(initial)
  const observer = useRef<ResizeObserver | null>(null)
  const ref = useCallback((node: T | null) => {
    observer.current?.disconnect()
    observer.current = null
    if (!node || typeof ResizeObserver === "undefined") return
    const next = new ResizeObserver(([entry]) => {
      const box = entry.contentBoxSize?.[0]
      const width = box ? box.inlineSize : entry.contentRect.width
      const height = box ? box.blockSize : entry.contentRect.height
      setSize((previous) => (previous.width === width && previous.height === height ? previous : { width, height }))
    })
    next.observe(node)
    observer.current = next
  }, [])
  return [ref, size] as const
}
