// Ported from the mebius charts kit (src/lib/chart-series.ts): only the helpers the Average Sales chart uses.

const round = (n: number) => Math.round(n * 1000) / 1000

/**
 * Figma fits the dashes of an open line to whole periods, with half a dash at each end: the stroke-dasharray and
 * stroke-dashoffset that draw `dash` / `gap` that way along a line of `length` px.
 */
export function fittedDash(length: number, dash = 4, gap = 4) {
  const periods = Math.max(1, Math.round(length / (dash + gap)))
  const scale = length / (periods * (dash + gap))
  return { strokeDasharray: `${round(dash * scale)} ${round(gap * scale)}`, strokeDashoffset: round((dash * scale) / 2) }
}

/**
 * Figma's gradientTransform ([[a, b, c], [d, e, f]]: the node's 0–1 box → gradient space, where the gradient runs along
 * x from 0 to 1) as the gradientTransform of an SVG objectBoundingBox gradient from (0, 0) to (1, 0): its inverse.
 */
export function figmaGradientTransform([[a, b, c], [d, e, f]]: number[][]) {
  const det = a * e - b * d
  return `matrix(${e / det} ${-d / det} ${-b / det} ${a / det} ${(b * f - c * e) / det} ${(c * d - a * f) / det})`
}
