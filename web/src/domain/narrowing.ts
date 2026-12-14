// How a blind reading narrows in on a level. Pure, so the demo in the browser
// and the Worker (phase 5) share it.
//
// A reading starts with the whole scale, 0 to 1000, and asks about 200 first.
// Each statement is worded "above N" or "below N" at random. A Strong answer
// means the statement as worded is true, so it moves one bound to N. The
// next N is the midpoint, on a 25-point grid, until the range is as narrow
// as the precision asked for.
export const CEILING = 1000
export const STEP = 25
export const FIRST_THRESHOLD = 200
export const PRECISIONS = [100, 50, 25] as const
export type Precision = (typeof PRECISIONS)[number]

export interface Range {
  readonly lo: number
  readonly hi: number
}

export const startRange: Range = { lo: 0, hi: CEILING }

// The next threshold to test, or null when the range is narrow enough.
export const nextThreshold = ({ lo, hi }: Range, precision: number): number | null => {
  if (hi - lo <= precision) return null
  const mid = Math.round((lo + hi) / 2 / STEP) * STEP
  const t = Math.min(Math.max(mid, lo + STEP), hi - STEP)
  return t > lo && t < hi ? t : null
}

// The range after one answer. `above` is how this step's statement was worded.
export const answer = (range: Range, step: { readonly threshold: number; readonly above: boolean }, strong: boolean): Range =>
  step.above === strong ? { lo: step.threshold, hi: range.hi } : { lo: range.lo, hi: step.threshold }

// The statement a step tests, sealed in its envelope: "{thing} … {dir} {n}".
export const wordStatement = (template: string, thing: string, above: boolean, threshold: number): string =>
  template.replace("{thing}", thing).replace("{dir}", above ? "above" : "below").replace("{n}", String(threshold))
