// The recording page's 64 hexagrams and its camera framing, as pure
// functions (videoScene.ts draws them).
//
// The 64 come from the I Ching page's 64-hexagram animation
// (domain/equilibrium.ts, `pairs`): its order, each hexagram next to its
// complement (Kun beside Qian first), its line data (line r, counted from the
// bottom, is solid when bit r of the id is set) and its colours (the
// complement of each pair, `side` 1, in Qian's gold; the other in Kun's
// green). The lines are drawn as the opening draws Qian and Kun
// (`hexagramLine`, `breakSegment` in domain/hexagramStar.ts).
import { pairs } from "#domain/equilibrium"
import {
  breakSegment,
  fieldOfView,
  hexagramLine,
  LINE_LENGTH,
  LINE_SPACING,
  NEAR_DISTANCE,
  type Segment,
  type Vec3
} from "#domain/hexagramStar"

export interface Hexagram {
  // 0 to 63: bit r is line r (0 the bottom line), 1 for solid.
  readonly id: number
  // 0 for Kun's colour (green), 1 for Qian's (gold).
  readonly side: 0 | 1
}

export const HEXAGRAMS: ReadonlyArray<Hexagram> = pairs.map(({ id, side }) => ({ id, side: side === 1 ? 1 : 0 }))
export const QIAN = 63
export const KUN = 0
export const QIAN_INDEX = HEXAGRAMS.findIndex((h) => h.id === QIAN)
export const KUN_INDEX = HEXAGRAMS.findIndex((h) => h.id === KUN)

export const isSolid = (id: number, r: number): boolean => (id & (1 << r)) !== 0

// The segments of hexagram `id` centred at `centre`: one for a solid line,
// two for a broken one, bottom line first, each tagged with its line.
export const hexagramSegments = (id: number, centre: Vec3): ReadonlyArray<{ readonly line: number; readonly segment: Segment }> =>
  [0, 1, 2, 3, 4, 5].flatMap((r) => {
    const line = hexagramLine(centre, r)
    return isSolid(id, r) ? [{ line: r, segment: line }] : breakSegment(line).map((segment) => ({ line: r, segment }))
  })

// A hexagram's own size: LINE_LENGTH wide, five line spacings tall.
export const HEXAGRAM_HALF_WIDTH = LINE_LENGTH / 2
export const HEXAGRAM_HALF_HEIGHT = 2.5 * LINE_SPACING

export interface GridLayout {
  readonly columns: number
  readonly rows: number
  readonly pitchX: number
  readonly pitchY: number
  // Half the grid's size, hexagrams included.
  readonly halfWidth: number
  readonly halfHeight: number
}

// Spacing at rest, and the most it stretches to fill a screen.
const PITCH = { x: 1.6, y: 1.45, maxX: 2.7, maxY: 2.4 } as const
const SHAPES = [[16, 4], [8, 8], [4, 16]] as const

// The grid for a screen of this aspect (width / height): 16 by 4, 8 by 8 or
// 4 by 16, whichever is nearest its shape, then spaced out (within limits)
// so it fills the screen. Columns come in pairs, so each hexagram keeps its
// complement beside it.
export const gridLayout = (aspect: number): GridLayout => {
  const a = Math.max(aspect, 1e-6)
  const natural = ([c, r]: readonly [number, number]) => (c * PITCH.x) / (r * PITCH.y)
  const [columns, rows] = SHAPES.reduce((best, shape) =>
    Math.abs(Math.log(natural(shape) / a)) < Math.abs(Math.log(natural(best) / a)) ? shape : best
  )
  let pitchX: number = PITCH.x, pitchY: number = PITCH.y
  if (natural([columns, rows]) < a) pitchX = Math.min(PITCH.maxX, (a * rows * pitchY) / columns)
  else pitchY = Math.min(PITCH.maxY, (columns * pitchX) / a / rows)
  return {
    columns,
    rows,
    pitchX,
    pitchY,
    halfWidth: ((columns - 1) * pitchX) / 2 + HEXAGRAM_HALF_WIDTH,
    halfHeight: ((rows - 1) * pitchY) / 2 + HEXAGRAM_HALF_HEIGHT
  }
}

// Where the hexagram at `index` (in HEXAGRAMS' order) sits, row by row from
// the top left.
export const gridCentre = (layout: GridLayout, index: number): Vec3 => {
  const column = index % layout.columns
  const row = Math.floor(index / layout.columns)
  return [(column - (layout.columns - 1) / 2) * layout.pitchX, ((layout.rows - 1) / 2 - row) * layout.pitchY, 0]
}

// ---- The camera ----

// A camera position looking down -z, with the opening's field of view for
// the screen's aspect, so at (0, 0, NEAR_DISTANCE) it frames exactly what the
// opening animation frames full screen.
export interface View {
  readonly x: number
  readonly y: number
  readonly z: number
}
export const OPENING_VIEW: View = { x: 0, y: 0, z: NEAR_DISTANCE }

// The view that fits a box (its centre and half sizes) on a screen of this
// aspect, with `margin` (a fraction) round it.
export const fitView = (centre: readonly [number, number], halfWidth: number, halfHeight: number, aspect: number, margin = 0.08): View => {
  const half = Math.tan((fieldOfView(aspect) * Math.PI) / 360)
  const need = Math.max(halfHeight, halfWidth / Math.max(aspect, 1e-6)) * (1 + margin)
  return { x: centre[0], y: centre[1], z: need / half }
}

// Between two views: the centre moves straight, the distance by ratio, so a
// zoom keeps an even pace.
export const mixView = (a: View, b: View, t: number): View => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z * Math.pow(b.z / a.z, t)
})
