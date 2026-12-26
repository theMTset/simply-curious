// The paper Möbius strip in "Make one yourself" (pages/MobiusStripAnimation):
// pure geometry, drawn as flat SVG quads back to front (painter's order), so
// no 3D library is needed. The band stands like a wall at the front and lies
// flat through its half twist at the back; its ends are taped on the right.

export interface StripQuad {
  // The quad's outline, in the drawing's viewBox (0 36 400 168).
  readonly d: string
  // How much it turns away from the viewer: 0 (faces them squarely, the
  // lightest paper) to SHADES − 1 (edge on, the darkest).
  readonly shade: number
  // The band's two edges along this quad, drawn in currentColor.
  readonly edges: string
  // The dash on the centre line at the middle of this quad: the paper is
  // marked down its centre with − on one face and + on the other, the line
  // to cut along (as on the printed templates).
  readonly mark: string
  // The stroke that crosses the dash into a +, across the band.
  readonly cross: string
  // Which face of the paper the viewer sees here.
  readonly face: Face
  // Distance toward the viewer; quads are sorted by it, farthest first.
  readonly depth: number
}

export interface StripView {
  readonly cx: number
  readonly cy: number
  readonly radius: number
  readonly halfWidth: number
  // How far the camera looks down on the loop, in radians.
  readonly elevation: number
  // How far the loop is turned about its axis, in radians.
  readonly turn: number
  readonly segments: number
  // Where the strip's two ends are taped together, as t round the loop. In
  // this view the paper is edge on to the viewer once, at the left; with the
  // join opposite it, on the right, the face in view changes only there and
  // at the tape: − all along the front lap, + all along the back, as the
  // printed strip reads − for one lap and + for the next. (With the join at
  // t = 0, the front, − showed on a short stretch and + on the rest.) On a
  // segment boundary, so no segment straddles it.
  readonly join: number
}

export const STRIP_VIEW: StripView = {
  cx: 200,
  cy: 112,
  radius: 118,
  halfWidth: 22,
  elevation: 0.36,
  turn: 0.6,
  segments: 72,
  join: 4 / 3 * Math.PI
}

type Vec = readonly [number, number, number]

// A point on the band: t runs once round the loop (0 at the front), s across
// the band from −1 to 1. The width turns half a
// turn over one lap: standing (along z) at t = 0, lying flat (radial) at
// t = π, the back. `turn` swings the twist off centre, to the back left.
export const pointOn = (view: StripView, t: number, s: number): Vec => {
  const across = view.halfWidth * s
  const radial = view.radius + across * Math.sin(t / 2)
  const a = t + Math.PI / 2 + view.turn
  return [radial * Math.cos(a), radial * Math.sin(a), across * Math.cos(t / 2)]
}

// Screen position (x right, y down) and depth (toward the viewer) of a point.
export const project = (view: StripView, [x, y, z]: Vec): readonly [number, number, number] => {
  const sin = Math.sin(view.elevation)
  const cos = Math.cos(view.elevation)
  return [view.cx + x, view.cy + y * sin - z * cos, y * cos + z * sin]
}

const r1 = (n: number) => Math.round(n * 10) / 10
const pt = ([x, y]: readonly [number, number, number]) => `${r1(x)} ${r1(y)}`

export const SHADES = 5

// The paper's two faces: − marks on one, + marks on the other.
export type Face = "minus" | "plus"

const sub = (p: Vec, q: Vec): Vec => [p[0] - q[0], p[1] - q[1], p[2] - q[2]]
const cross = (p: Vec, q: Vec): Vec => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]
const unit = (p: Vec): Vec => {
  const n = Math.hypot(p[0], p[1], p[2])
  return [p[0] / n, p[1] / n, p[2] / n]
}

// How squarely the paper at t faces the viewer, from −1 to 1. The sign says
// which face of the paper they see: the normal turns over once round the
// loop, so for t in [0, 2π) it is positive on the − face's side.
export const facingOf = (view: StripView, t: number): number => {
  const e = 1e-3
  const along = sub(pointOn(view, t + e, 0), pointOn(view, t - e, 0))
  const across = sub(pointOn(view, t, 1), pointOn(view, t, -1))
  const n = unit(cross(along, across))
  // The direction toward the viewer, in the loop's own axes.
  const toViewer: Vec = [0, Math.cos(view.elevation), Math.sin(view.elevation)]
  return n[0] * toViewer[0] + n[1] * toViewer[1] + n[2] * toViewer[2]
}

// The shade at t: how squarely the paper there faces the viewer, either side.
export const shadeOf = (view: StripView, t: number): number =>
  Math.min(SHADES - 1, Math.round((1 - Math.abs(facingOf(view, t))) * (SHADES - 1)))

// The face the viewer sees at t (t in [0, 2π)). facingOf's normal is one
// face of the paper all the way from the join round to t = 2π, and the
// other face from t = 0 up to the join (the normal comes back reversed after
// a lap), so the face in view changes where the paper is edge on and across
// the join.
export const faceAt = (view: StripView, t: number): Face =>
  (t >= view.join ? -1 : 1) * facingOf(view, t) >= 0 ? "minus" : "plus"

// How far each quad reaches into its neighbours along the loop, as a share
// of a segment. Neighbours overlap, so no anti-aliased seam shows between
// them; each quad's edges cover the same stretch as its face, so the one
// painted later redraws what its face covers. Its mark stays clear of the
// stretch a neighbour paints over.
const OVERLAP = 0.25
// The mark's half length along the loop, as a share of a segment, and the
// crossing stroke's half length across the band, as a share of its half width.
const MARK = 0.22
const CROSS = 0.24

export const stripQuads = (view: StripView = STRIP_VIEW): ReadonlyArray<StripQuad> => {
  const quads: Array<StripQuad> = []
  const step = (2 * Math.PI) / view.segments
  const at = (t: number, s: number) => project(view, pointOn(view, t, s))
  for (let i = 0; i < view.segments; i++) {
    const t0 = i * step
    const t1 = t0 + step
    const [p0, p1] = [t0 - OVERLAP * step, t1 + OVERLAP * step]
    const a = at(t0, -1)
    const b = at(t1, -1)
    const c = at(t1, 1)
    const d = at(t0, 1)
    const [pa, pb, pc, pd] = [at(p0, -1), at(p1, -1), at(p1, 1), at(p0, 1)]
    const tm = t0 + step / 2
    quads.push({
      d: `M${pt(pa)}L${pt(a)}L${pt(b)}L${pt(pb)}L${pt(pc)}L${pt(c)}L${pt(d)}L${pt(pd)}Z`,
      shade: shadeOf(view, t0 + step / 2),
      edges: `M${pt(pa)}L${pt(a)}L${pt(b)}L${pt(pb)}M${pt(pd)}L${pt(d)}L${pt(c)}L${pt(pc)}`,
      mark: `M${pt(at(tm - MARK * step, 0))}L${pt(at(tm, 0))}L${pt(at(tm + MARK * step, 0))}`,
      cross: `M${pt(at(tm, -CROSS))}L${pt(at(tm, CROSS))}`,
      face: faceAt(view, tm),
      depth: (a[2] + b[2] + c[2] + d[2]) / 4
    })
  }
  return quads.sort((p, q) => p.depth - q.depth)
}

// The tape over the join (t = view.join), a little wider than the band.
export const tapePath = (view: StripView = STRIP_VIEW, half = 0.07): string => {
  const at = (t: number, s: number) => pt(project(view, pointOn(view, view.join + t, s)))
  return `M${at(-half, -1.08)}L${at(half, -1.08)}L${at(half, 1.08)}L${at(-half, 1.08)}Z`
}

export interface CentreRun {
  readonly d: string
  readonly from: readonly [number, number]
  readonly to: readonly [number, number]
  // The direction from `from` to `to`, in degrees (screen, y down).
  readonly angle: number
}

// A stretch of the centre line, from t0 to t1, for the cut to start along.
export const centreRun = (t0: number, t1: number, view: StripView = STRIP_VIEW, steps = 12): CentreRun => {
  const points = Array.from({ length: steps + 1 }, (_, i) => project(view, pointOn(view, t0 + (t1 - t0) * i / steps, 0)))
  const first = points[0]!
  const last = points[steps]!
  return {
    d: `M${points.map(pt).join("L")}`,
    from: [r1(first[0]), r1(first[1])],
    to: [r1(last[0]), r1(last[1])],
    angle: Math.round(Math.atan2(last[1] - first[1], last[0] - first[0]) * 180 / Math.PI)
  }
}

// The cut-out strip before it is joined, flat in the drawing, and its half
// twist. The twist is spread along the whole strip: at progress p (0 to 1)
// the paper at u along it (0 at the left end, 1 at the right) has turned
// p·π·u about the strip's long axis, so seen from the front its height is
// cos(p·π·u) of its full width. At p = 1 the strip is edge on in the middle
// and full width at both ends, the right end showing the other face.
//
// It is drawn as SEGMENTS pieces along the strip. Each piece is a trapezoid
// cut into two triangles, and each triangle is the flat piece moved by one
// CSS transform, skewY(k) scaleY(s), about a point on the axis: a triangle
// maps exactly onto any triangle, so the pieces' corners meet at every stop
// and the edges along the strip stay one unbroken line. MobiusPage.css
// moves them through TWIST_STOPS keyframes, reading each stop's values
// from the custom properties below.
export const FLAT_STRIP = { x: 50, cy: 120, length: 300, halfWidth: 22 } as const
export const TWIST_SEGMENTS = 25
export const TWIST_STOPS = 11

// The twist's progress at stop i: eased in and out.
export const twistProgress = (i: number): number => (1 - Math.cos(Math.PI * i / (TWIST_STOPS - 1))) / 2

// Height of the strip at u, as a share of its width (negative: the other
// face shows), at progress p.
export const twistHeight = (u: number, p: number): number => Math.cos(Math.PI * u * p)

// How much of --make-shade the paper takes at height c: the − face is the
// paper, shading as it turns away; the + face is shaded, darkest square on.
export const faceShade = (c: number): number => Math.round(c >= 0 ? 55 * (1 - c) : 80 - 20 * c)

export interface TwistSegment {
  // The flat piece's two triangles, its edge along each, and its mark.
  readonly faceA: string
  readonly faceB: string
  readonly edgeA: string
  readonly edgeB: string
  readonly dash: string
  readonly cross: string
  // Where each triangle's transform is pinned (CSS transform-origin), and
  // the mark's.
  readonly originA: string
  readonly originB: string
  readonly originMark: string
  // Per stop i: --s{i} and --t{i}, the heights at the piece's left and right
  // ends; --k{i}, the skew (deg) that takes one to the other; --c{i}, the
  // height at its middle; --f{i}, its shade (%).
  readonly vars: Readonly<Record<string, string>>
}

const r4 = (n: number) => Math.round(n * 1e4) / 1e4 || 0

export const twistSegments = (): ReadonlyArray<TwistSegment> => {
  const { x, cy, length, halfWidth: h } = FLAT_STRIP
  const dx = length / TWIST_SEGMENTS
  return Array.from({ length: TWIST_SEGMENTS }, (_, i) => {
    const x0 = x + i * dx
    const x1 = x0 + dx
    const xm = x0 + dx / 2
    const vars: Record<string, string> = {}
    for (let k = 0; k < TWIST_STOPS; k++) {
      const p = twistProgress(k)
      const a = twistHeight(i / TWIST_SEGMENTS, p)
      const b = twistHeight((i + 1) / TWIST_SEGMENTS, p)
      const c = twistHeight((i + 0.5) / TWIST_SEGMENTS, p)
      vars[`--s${k}`] = `${r4(a)}`
      vars[`--t${k}`] = `${r4(b)}`
      vars[`--k${k}`] = `${r4(Math.atan(h * (a - b) / dx) * 180 / Math.PI)}deg`
      vars[`--c${k}`] = `${r4(c)}`
      vars[`--f${k}`] = `${faceShade(c)}%`
    }
    const [top, bottom] = [cy - h, cy + h]
    return {
      faceA: `M${x0} ${top}L${x1} ${top}L${x0} ${bottom}Z`,
      faceB: `M${x1} ${top}L${x1} ${bottom}L${x0} ${bottom}Z`,
      edgeA: `M${x0} ${top}L${x1} ${top}`,
      edgeB: `M${x0} ${bottom}L${x1} ${bottom}` + (i === TWIST_SEGMENTS - 1 ? `M${x1} ${top}L${x1} ${bottom}` : ""),
      dash: `M${r4(xm - 3.5)} ${cy}L${r4(xm + 3.5)} ${cy}`,
      cross: `M${r4(xm)} ${cy - 3.5}L${r4(xm)} ${cy + 3.5}`,
      originA: `${r4(x0)}px ${cy}px`,
      originB: `${r4(x1)}px ${cy}px`,
      originMark: `${r4(xm)}px ${cy}px`,
      vars
    }
  })
}
