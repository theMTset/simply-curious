// The geometry and words of a calibration histogram, kept pure so tests can
// check them without a browser. The component draws what these return.
//
// Two views:
// - the split: how many readings finished above or below 200, from every
//   reading at every resolution, as two horizontal bars;
// - a resolution (within 100, within 10 or exact; older readings within 50
//   or 25 too): only readings made at that precision, one column per range
//   they finished in, on the 0 to 1000 scale. An exact range (one number,
//   lo === hi) draws as a narrow column centered on it.
import type { Histogram, ResolutionStats } from "#domain/CalibrationStats"
import { CEILING, FIRST_CUT, FIRST_THRESHOLD, precisionPhrase } from "#domain/narrowing"

export const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`

export const share = (count: number, total: number) => total === 0 ? "0%" : `${Math.round((count / total) * 100)}%`

// A clean axis for counts up to `max`: a step of 1, 2 or 5 times a power of
// ten, at most four steps, and the top it reaches.
export const countAxis = (max: number): { readonly top: number; readonly ticks: ReadonlyArray<number> } => {
  if (max <= 0) return { top: 1, ticks: [0] }
  let step = 1
  for (let power = 1;; power *= 10) {
    const found = [1, 2, 5].map((m) => m * power).find((s) => Math.ceil(max / s) <= 4)
    if (found !== undefined) {
      step = found
      break
    }
  }
  const top = Math.ceil(max / step) * step
  return { top, ticks: Array.from({ length: top / step + 1 }, (_, i) => i * step) }
}

// One drawn bar: its key, what it says, its count, and where it sits.
export interface Bar {
  readonly key: string
  readonly label: string
  readonly count: number
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

// A path for a bar with 4px rounded corners at its data end (`end`: the top
// of a column, the right of a horizontal bar) and square at its baseline.
export const barPath = ({ x, y, width, height }: Bar, end: "top" | "right") => {
  const r = Math.max(0, Math.min(4, width / 2, height / 2))
  if (end === "top") {
    return `M${x},${y + height}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${y + height}Z`
  }
  return `M${x},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${y + height - r}Q${x + width},${y + height} ${
    x + width - r
  },${y + height}H${x}Z`
}

// "200 to 300", or the number itself when exact.
// A range above 199 starts at 200 (the first statement's cut).
export const rangeLabel = (lo: number, hi: number) => lo === hi ? `${lo}` : `${lo === FIRST_CUT ? FIRST_THRESHOLD : lo} to ${hi}`

// How a tooltip lines up with its bar, from where the bar's middle sits
// across the chart (0 to 100): centered, except near an edge, where it
// opens inward so it stays inside the chart.
export const tooltipAlign = (left: number): "start" | "center" | "end" =>
  left < 18 ? "start" : left > 82 ? "end" : "center"

// ---- The split view -------------------------------------------------------

export const SPLIT = { width: 640, height: 132, left: 128, right: 56, top: 16, rowHeight: 40, barHeight: 24 } as const

export const splitRows = (histogram: Histogram) => [
  { key: "below", label: `Below ${histogram.split.threshold}`, count: histogram.split.below },
  { key: "above", label: `${histogram.split.threshold} and above`, count: histogram.split.above }
]

export const splitBars = (histogram: Histogram): ReadonlyArray<Bar> => {
  const plot = SPLIT.width - SPLIT.left - SPLIT.right
  const { top } = countAxis(Math.max(histogram.split.below, histogram.split.above))
  return splitRows(histogram).map((row, i) => ({
    ...row,
    x: SPLIT.left,
    y: SPLIT.top + i * SPLIT.rowHeight + (SPLIT.rowHeight - SPLIT.barHeight) / 2,
    width: (row.count / top) * plot,
    height: SPLIT.barHeight
  }))
}

// ---- A resolution's view --------------------------------------------------

export const COLUMNS = { width: 640, height: 248, left: 40, right: 16, top: 36, bottom: 32 } as const

const plotWidth = COLUMNS.width - COLUMNS.left - COLUMNS.right
export const plotHeight = COLUMNS.height - COLUMNS.top - COLUMNS.bottom
export const baseline = COLUMNS.height - COLUMNS.bottom

// Where a level on the 0 to 1000 scale sits across the chart.
export const xOf = (level: number) => COLUMNS.left + (Math.min(Math.max(level, 0), CEILING) / CEILING) * plotWidth

// How wide an exact reading's column is drawn, in px, centered on its number.
export const EXACT_WIDTH = 3

// One column per range, as wide as the range, with a 2px gap between
// neighbors; an exact one (lo === hi) is EXACT_WIDTH wide, on its number.
// Empty ranges draw nothing.
export const columnBars = (resolution: ResolutionStats): ReadonlyArray<Bar> => {
  const { top } = countAxis(Math.max(0, ...resolution.bins.map((bin) => bin.count)))
  return resolution.bins.filter((bin) => bin.count > 0).map((bin) => {
    const exact = bin.lo === bin.hi
    const x = exact ? xOf(bin.lo) - EXACT_WIDTH / 2 : xOf(bin.lo) + 1
    const height = (bin.count / top) * plotHeight
    return {
      key: `${bin.lo}-${bin.hi}`,
      label: rangeLabel(bin.lo, bin.hi),
      count: bin.count,
      x,
      y: baseline - height,
      width: exact ? EXACT_WIDTH : Math.max(1, xOf(bin.hi) - 1 - x),
      height
    }
  })
}

export const yOf = (count: number, top: number) => baseline - (count / top) * plotHeight

// Level marks along the bottom: every 100, labeled every 200.
export const levelTicks = Array.from({ length: CEILING / 100 + 1 }, (_, i) => i * 100)
export const THRESHOLD = FIRST_THRESHOLD

// ---- Words ----------------------------------------------------------------

// What the split view counts, for the line under the chart.
export const splitCounting = (histogram: Histogram) =>
  histogram.split.total === 0
    ? "Counts every reading, at every resolution."
    : `Counts all ${plural(histogram.split.total, "reading", "readings")}, at every resolution.`

// What a resolution's view counts, and what it leaves out.
export const resolutionCounting = (histogram: Histogram, resolution: ResolutionStats) => {
  const left = histogram.total - resolution.total
  const made = `made ${precisionPhrase(resolution.precision)}`
  if (resolution.total === 0) return `Counts only readings ${made}.`
  return `Counts only the ${plural(resolution.total, "reading", "readings")} ${made}` +
    (left > 0 ? `, not the ${plural(left, "reading", "readings")} made at other resolutions.` : ".")
}

// A one-line description of a chart, for its accessible name.
export const splitSummary = (histogram: Histogram) =>
  histogram.split.total === 0
    ? "No readings yet."
    : `${plural(histogram.split.total, "reading", "readings")}: ${histogram.split.below} below ${histogram.split.threshold}, ${histogram.split.above} at ${histogram.split.threshold} and above.`

export const resolutionSummary = (resolution: ResolutionStats) => {
  if (resolution.total === 0) return `No readings made ${precisionPhrase(resolution.precision)} yet.`
  const most = resolution.bins.reduce((a, b) => (b.count > a.count ? b : a))
  return `${plural(resolution.total, "reading", "readings")} made ${precisionPhrase(resolution.precision)}, in ${
    plural(resolution.bins.filter((bin) => bin.count > 0).length, "range", "ranges")
  }; the most, ${most.count}, from ${rangeLabel(most.lo, most.hi)}.`
}
