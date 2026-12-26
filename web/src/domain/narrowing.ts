// How a blind reading narrows in on a level. Pure, so the demo in the browser
// and the Worker share it.
//
// A reading starts with the whole scale, 0 to 1000. Each statement is
// worded "above N" or "below N" at random. A Strong answer means the
// statement as worded is true, so it moves one bound to N: the level lies
// above `lo` and up to `hi`. The reading ends once the range is as narrow as
// the precision asked for: within 100, within 10, or exact (a single
// number, `EXACT`). An exact reading is kept as `lo === hi`, the number
// itself (`settle`); a reading entered by hand is always exact.
//
// Which threshold to test next, the first one included, is one swappable
// pure function, `nextProbe` (Matt, 2026-12-18, asked for research on the
// best narrowing method and a data-driven starting point). Today it is
// `halving`: 200 first, then the midpoint of what's left, on the coarsest
// grid of 25, 5 or 1 that still splits the range. A new method only has to
// be a `NarrowingMethod` and pass `narrowing.test.ts`; the engine, member
// readings (fixed length, `memberSteps`) and Home's demo all call
// `nextProbe`. (The stats' above/below-200 split assumes every reading
// first asks about 200: a method that starts elsewhere needs that view
// rethought, see server/calibration/stats.ts.)
export const CEILING = 1000
// The level every reading first asks about: 200 and above, or below 200.
export const FIRST_THRESHOLD = 200
// Exactly 200 counts as "200 and above" (Matt, 2026-12-18), for guided
// readings too. A range keeps its meaning, "above lo, up to hi", so the
// first statement cuts at 199, worded as the 200 line: "… calibrates at or
// above 200" (Strong: above 199, from 200 up) or "… calibrates below 200"
// (Strong: up to 199). For whole numbers that's exactly "200 and above" or
// "below 200", so a true 200 lands in "200 and above" and can narrow to 200
// itself. Readings made before this cut at 200 ("above 200"), so their
// "up to 200" still counts below; they stay as they are (see the split in
// server/calibration/stats.ts, `isAbove`).
export const FIRST_CUT = FIRST_THRESHOLD - 1
// Exact: the range narrows to a single number.
export const EXACT = 1
// Within 100, within 10, exact (Matt, 2026-12-18; until then 100, 50, 25).
export const PRECISIONS = [100, 10, EXACT] as const
export type Precision = (typeof PRECISIONS)[number]
// The precision a tester starts with on the setup.
export const DEFAULT_PRECISION: Precision = 10
// The grids `halving` rounds thresholds to, coarsest first, so statements
// read in round numbers as long as they can.
const GRIDS = [25, 5, 1] as const
// Kept for filler thresholds (members.ts): the coarse grid.
export const STEP = GRIDS[0]

export interface Range {
  readonly lo: number
  readonly hi: number
}

export const startRange: Range = { lo: 0, hi: CEILING }

// Where a reading stands before its next statement: the range so far, the
// precision asked for, and how many statements it has answered.
export interface ProbeState {
  readonly range: Range
  readonly precision: number
  readonly answered: number
}

// A narrowing method: the threshold to test next, or null once the range
// is narrow enough. It must return a whole number strictly inside the range
// (lo < t < hi), so every answer narrows it.
export type NarrowingMethod = (state: ProbeState) => number | null

// A range above 199 (the first cut) is from 200: within 100 or 10 measures
// it, and halving rounds it, from 200, so it narrows as quickly and in the
// same round numbers as before. Exact still narrows to one number.
const roundBottom = (lo: number): number => lo === FIRST_CUT ? FIRST_THRESHOLD : lo

// Halving: 200 first, then the midpoint, on the coarsest grid that splits.
export const halving: NarrowingMethod = ({ answered, precision, range: { hi, lo } }) => {
  if (hi - lo <= EXACT || (precision > EXACT && hi - roundBottom(lo) <= precision)) return null
  if (answered === 0 && FIRST_CUT > lo && FIRST_CUT < hi) return FIRST_CUT
  // Split above the range's round bottom when it can (a cut at 200 in a
  // range above 199 would split off 200 alone); exact falls back to it.
  for (const bottom of [roundBottom(lo), lo]) {
    for (const grid of GRIDS) {
      // The last, one-by-one grid halves the levels left, 200 included.
      const mid = Math.round(((grid === 1 ? lo : roundBottom(lo)) + hi) / 2 / grid) * grid
      const t = Math.min(Math.max(mid, Math.ceil((bottom + 1) / grid) * grid), Math.floor((hi - 1) / grid) * grid)
      if (t > bottom && t < hi) return t
    }
  }
  return null
}

// The method in use. Swap it here.
export const nextProbe: NarrowingMethod = halving

// The first threshold of every reading.
export const firstProbe = (precision: number): number => nextProbe({ range: startRange, precision, answered: 0 }) ?? FIRST_CUT

// The range after one answer. `above` is how this step's statement was worded.
export const answer = (range: Range, step: { readonly threshold: number; readonly above: boolean }, strong: boolean): Range =>
  step.above === strong ? { lo: step.threshold, hi: range.hi } : { lo: range.lo, hi: step.threshold }

// A finished range as it's kept: narrowed to one number (above n - 1, up to
// n), it is that number, `lo === hi`.
export const settle = (range: Range): Range => range.hi - range.lo === 1 ? { lo: range.hi, hi: range.hi } : range

// A level entered by hand: a whole number on the scale, 0 to 1000.
export const isLevel = (n: number): boolean => Number.isInteger(n) && n >= 0 && n <= CEILING

// How a precision reads on a button ("Within 10", "Exact") and in a
// sentence ("made within 10", "made to an exact number").
export const precisionLabel = (precision: number): string => precision === EXACT ? "Exact" : `Within ${precision}`
export const precisionPhrase = (precision: number): string =>
  precision === EXACT ? "to an exact number" : `within ${precision}`

// A finished reading's result in words: "above 200, up to 300", or the
// number itself when exact.
// A range above 199 starts at 200: "from 200, up to 250".
export const rangeWords = ({ hi, lo }: Range): string =>
  lo === hi ? `${lo}` : lo === FIRST_CUT ? `from ${FIRST_THRESHOLD}, up to ${hi}` : `above ${lo}, up to ${hi}`

// Whether a finished range lies at 200 and above: an exact 200 does, and so
// does any range above 199 (the first statement's cut). Everything else
// whose top is 200 or below counts below 200, older readings' "up to 200"
// included.
export const isAbove200 = ({ hi, lo }: Range): boolean => lo === hi ? lo >= FIRST_THRESHOLD : lo >= FIRST_CUT
export const isBelow200 = (range: Range): boolean => !isAbove200(range) && range.hi <= FIRST_THRESHOLD

// The statement a step tests, sealed in its envelope: "{thing} … {dir} {n}".
// The cut at 199 is worded as the 200 line, which means the same for whole
// numbers: "at or above 200" (above 199) and "below 200" (up to 199).
export const wordStatement = (template: string, thing: string, above: boolean, threshold: number): string => {
  const line = threshold === FIRST_CUT
  const dir = above ? (line ? "at or above" : "above") : "below"
  return template.replace("{thing}", thing).replace("{dir}", dir).replace("{n}", String(line ? FIRST_THRESHOLD : threshold))
}
