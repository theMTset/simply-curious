// The opening animation's geometry and timeline, as pure functions: the six
// solid lines of Qian (heaven) and the six broken lines of Kun (earth) fold
// into two tetrahedra, which turn edge-on, move together and join as the star
// tetrahedron (stella octangula). Both the Three.js scene
// (star-animation/starScene.ts) and the still first frame drawn as SVG read
// the same poses from here, so the still frame and the first drawn frame
// match.
//
// After the live iamsimplycurious.com's canvas version (Matt's own work):
// the same tetrahedra (Kun is Qian reflected through the centre), each line
// turning into one edge (the line slerps to the edge's direction while its
// length and midpoint move: `lineToEdge`), and Kun's lines staying broken as
// edges. The live page puts the two side by side; here heaven sits above
// earth, so on any screen the words of the opening fit between them.
//
// Units: a tetrahedron's circumradius is 1. y is up and the viewer looks down
// -z from +z, as in Three.js.

export type Vec3 = readonly [number, number, number]

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k]
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]
]
export const length = (a: Vec3): number => Math.hypot(a[0], a[1], a[2])
export const normalize = (a: Vec3): Vec3 => {
  const l = length(a)
  return l === 0 ? [0, 1, 0] : scale(a, 1 / l)
}
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
export const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
export const clamp01 = (t: number): number => Math.min(1, Math.max(0, t))

// Turning about the y axis (yaw) and the x axis (tilt), as Three.js turns.
export const yaw = (v: Vec3, angle: number): Vec3 => {
  const c = Math.cos(angle), s = Math.sin(angle)
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]
}
export const tilt = (v: Vec3, angle: number): Vec3 => {
  const c = Math.cos(angle), s = Math.sin(angle)
  return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c]
}

// ---- The two tetrahedra ----

const BASE_RADIUS = Math.sqrt(8 / 9)
// Qian, apex up: the apex, then the base at 0°, 120° and 240° round y.
export const qianVertices: ReadonlyArray<Vec3> = [
  [0, 1, 0],
  ...[0, 1, 2].map((k): Vec3 => {
    const a = (2 * Math.PI * k) / 3
    return [BASE_RADIUS * Math.cos(a), -1 / 3, BASE_RADIUS * Math.sin(a)]
  })
]
// Kun is Qian reflected through the centre (a point reflection), apex down.
export const kunVertices: ReadonlyArray<Vec3> = qianVertices.map((v) => scale(v, -1))

// The six edges, as pairs of vertex indices.
export const EDGES: ReadonlyArray<readonly [number, number]> = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]
export const EDGE_LENGTH = Math.sqrt(8 / 3)

// In the star, each edge of Qian crosses the edge of Kun between the other
// two vertices: they share a midpoint and meet at right angles.
export const crossingEdge = (edge: number): number => {
  const [i, j] = EDGES[edge]!
  const rest = [0, 1, 2, 3].filter((v) => v !== i && v !== j)
  return EDGES.findIndex(([a, b]) => a === rest[0] && b === rest[1])
}

// Which edge each line becomes, by line (0 is the bottom line, as the
// I Ching counts). Lines go to the edges at about their own height, so the
// fold doesn't cross them over: Qian's top three to the edges from its apex,
// its bottom three to its base; Kun, apex down, the other way round.
export const QIAN_LINE_EDGES: ReadonlyArray<number> = [5, 3, 4, 1, 2, 0]
export const KUN_LINE_EDGES: ReadonlyArray<number> = [1, 2, 0, 3, 4, 5]

// ---- The hexagram lines ----

export const LINE_LENGTH = 1.1
export const LINE_SPACING = 0.2
// Line thickness (radius): bars as hexagram lines, fine lines as edges. The
// rods' round ends sit inside their segments, so a line is LINE_LENGTH long
// and its gap `breakGap` wide as seen.
export const BAR_RADIUS = 0.034
export const EDGE_RADIUS = 0.013
// The gap in a broken line, and in each of Kun's edges, which stay broken:
// exactly as wide as the line is thick (Matt, 2026-12-18: "the opening ... the
// exact same width as the line, so that it kind of just fits in there
// perfectly"), so it thins with the line as the bars become edges.
export const breakGap = (radius: number): number => 2 * radius
// The gap of the hexagrams' broken lines.
export const BREAK_GAP = breakGap(BAR_RADIUS)

export interface Segment {
  readonly a: Vec3
  readonly b: Vec3
}

// Line `r` of a hexagram centred at `centre`.
export const hexagramLine = (centre: Vec3, r: number): Segment => {
  const y = centre[1] + (r - 2.5) * LINE_SPACING
  return { a: [centre[0] - LINE_LENGTH / 2, y, centre[2]], b: [centre[0] + LINE_LENGTH / 2, y, centre[2]] }
}

// Turns `from` toward `to` by the fraction `t` of the angle between them.
export const slerpDirection = (from: Vec3, to: Vec3, t: number): Vec3 => {
  const a = normalize(from), b = normalize(to)
  const cos = Math.max(-1, Math.min(1, dot(a, b)))
  if (cos > 0.99995) return normalize(lerp3(a, b, t))
  let axis = cross(a, b)
  if (length(axis) < 1e-9) axis = cross(a, Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])
  const k = normalize(axis)
  const angle = Math.acos(cos) * t
  const c = Math.cos(angle), s = Math.sin(angle)
  // Rodrigues' rotation of `a` about `k`.
  return add(add(scale(a, c), scale(cross(k, a), s)), scale(k, dot(k, a) * (1 - c)))
}

// A line on its way to an edge (the live page's `ie`): its direction turns,
// and its length and midpoint move, by the fraction `t`. The edge's ends are
// taken in the order closer to the line's, so a line never flips over.
export const lineToEdge = (line: Segment, edge: Segment, t: number): Segment => {
  const d0 = sub(line.b, line.a)
  let e = edge
  if (dot(d0, sub(edge.b, edge.a)) < 0) e = { a: edge.b, b: edge.a }
  const d1 = sub(e.b, e.a)
  const dir = slerpDirection(d0, d1, t)
  const half = lerp(length(d0), length(d1), t) / 2
  const mid = lerp3(scale(add(line.a, line.b), 0.5), scale(add(e.a, e.b), 0.5), t)
  return { a: sub(mid, scale(dir, half)), b: add(mid, scale(dir, half)) }
}

// A broken line or edge: two halves, with `gap` between them.
export const breakSegment = (s: Segment, gap: number = BREAK_GAP): readonly [Segment, Segment] => {
  const d = sub(s.b, s.a)
  const l = length(d)
  const u = l === 0 ? ([1, 0, 0] as Vec3) : scale(d, 1 / l)
  const mid = scale(add(s.a, s.b), 0.5)
  const g = Math.min(gap, l) / 2
  return [{ a: s.a, b: sub(mid, scale(u, g)) }, { a: add(mid, scale(u, g)), b: s.b }]
}

// ---- Easing ----

// The site's easing curve, `--ease: cubic-bezier(.22, .61, .36, 1)`, for the
// camera's move; Newton's method with a bisection fallback.
export const cubicBezier = (x1: number, y1: number, x2: number, y2: number) => {
  const curve = (a: number, b: number, t: number) => ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t
  const slope = (a: number, b: number, t: number) => 3 * (1 - 3 * b + 3 * a) * t * t + 2 * (3 * b - 6 * a) * t + 3 * a
  return (x: number): number => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let t = x
    for (let i = 0; i < 8; i++) {
      const err = curve(x1, x2, t) - x
      if (Math.abs(err) < 1e-6) return curve(y1, y2, t)
      const d = slope(x1, x2, t)
      if (Math.abs(d) < 1e-6) break
      t -= err / d
    }
    let lo = 0, hi = 1
    t = x
    for (let i = 0; i < 30; i++) {
      const v = curve(x1, x2, t)
      if (Math.abs(v - x) < 1e-7) break
      if (v < x) lo = t
      else hi = t
      t = (lo + hi) / 2
    }
    return curve(y1, y2, t)
  }
}
export const siteEase = cubicBezier(0.22, 0.61, 0.36, 1)
// The timeline's own phases ease in and out (smootherstep).
export const easeInOut = (t: number): number => {
  const x = clamp01(t)
  return x * x * x * (x * (x * 6 - 15) + 10)
}

// ---- The timeline ----

export const PhaseId = ["lines", "fold", "turn", "join", "star", "david"] as const
export type PhaseId = typeof PhaseId[number]

export interface Phase {
  readonly id: PhaseId
  readonly from: number
  readonly to: number
  // What the phase shows, for the timeline's spoken value.
  readonly label: string
}

// Seconds. The timeline runs one way, from the two hexagrams apart (0) to
// the Star of David (DURATION); the animation plays it forward, then
// backward to the start, then forward again (`timelineAt`), so it never
// fades out or jumps.
export const PHASES: ReadonlyArray<Phase> = [
  { id: "lines", from: 0, to: 6, label: "The six lines of Qian and of Kun float apart" },
  { id: "fold", from: 6, to: 11.5, label: "The lines fold into two tetrahedra" },
  { id: "turn", from: 11.5, to: 18.5, label: "The tetrahedra turn edge-on" },
  { id: "join", from: 18.5, to: 24, label: "The tetrahedra move together" },
  { id: "star", from: 24, to: 36, label: "They join as the star tetrahedron, turning in soft light" },
  { id: "david", from: 36, to: 44, label: "The star settles, seen along its axis, into the Star of David" }
]
export const DURATION = 44
// The still first frame, where the animation starts: the two hexagrams, apart.
export const POSTER_TIME = 4.5

// How far each hexagram sits from the centre: closer, then apart.
const NEAR = 1.3
export const APART = 1.75
// Folded, they come a little closer: the tetrahedra are taller than the lines.
const FOLDED = 1.3
// Yaw: a quarter view at the fold, then a turn of 300° to edge-on, where an
// edge of each faces the viewer (one of Qian's base corners points at them).
export const FOLD_YAW = Math.PI / 2
export const EDGE_ON_YAW = FOLD_YAW - (5 * Math.PI) / 3
const TURN_END = 17
// In the star phase: one slow turn and a sixth more, with a gentle tilt and
// back, so that it comes to rest with a corner of Qian's base straight up
// once it settles (`STAR_OF_DAVID_YAW`).
const STAR_TILT = 0.38
const STAR_TURN = 2 * Math.PI + Math.PI / 3
export const STAR_OF_DAVID_YAW = EDGE_ON_YAW - STAR_TURN
// The settle: the star tilts until its threefold axis (y: Qian's apex and
// Kun's) points at the viewer, flattens along that axis, the edges from the
// apexes (which would show as spokes) thin away and Kun's breaks close, and
// it holds as the Star of David until DURATION.
export const SETTLE_TILT = Math.PI / 2
const SETTLE = { tilt: [34, 40], turn: [24, 40], flat: [37, 41], spokes: [38, 41], glow: [38, 41], join: [39.5, 41] } as const
// When the Star of David is complete; it holds from here to DURATION.
export const STAR_OF_DAVID_TIME = 41
// How far the camera's framing zooms in on the joined star.
const STAR_ZOOM = 1.3

// Keeps a time on the timeline: [0, DURATION].
export const clampTime = (t: number): number => Math.min(DURATION, Math.max(0, Number.isFinite(t) ? t : 0))

// ---- Playing it forward and back ----

// The animation's clock runs on; the timeline it shows goes forward over the
// first DURATION of each LOOP and back over the second, at the same pace
// (a triangle wave), so it turns round at each end without a jump.
export const LOOP = 2 * DURATION
const onLoop = (clock: number): number => {
  const r = clock % LOOP
  return r < 0 ? r + LOOP : r
}
export const timelineAt = (clock: number): number => {
  const c = onLoop(clock)
  return c <= DURATION ? c : LOOP - c
}
// Whether the clock is in the backward half.
export const playingBack = (clock: number): boolean => onLoop(clock) > DURATION
// The clock for a timeline time, going the way the clock `current` goes:
// a scrub moves the timeline and keeps the direction of play.
export const clockFor = (time: number, current: number): number => {
  const t = clampTime(time)
  return playingBack(current) ? LOOP - t : t
}

export const phaseAt = (t: number): Phase => {
  const time = clampTime(t)
  return PHASES.find((p) => time >= p.from && time < p.to) ?? PHASES[PHASES.length - 1]!
}

// 0 to 1 through [from, to].
const progress = (t: number, from: number, to: number) => clamp01((t - from) / (to - from))
const eased = (t: number, [from, to]: readonly [number, number]) => easeInOut(progress(t, from, to))

// The edges from a tetrahedron's apex (vertex 0): seen along the axis, they
// run from the centre to the corners, so they thin away in the Star of David.
export const isApexEdge = (edge: number): boolean => EDGES[edge]![0] === 0

// The four faces, as vertex indices.
export const FACES: ReadonlyArray<readonly [number, number, number]> = [[0, 1, 2], [0, 2, 3], [0, 3, 1], [1, 2, 3]]

// The solid faces show only once the lines are tetrahedron edges: from
// nothing while the last line is halfway folded, to full once it is folded.
export const faceFade = (fold: number): number => easeInOut((clamp01(fold) - 0.5) / 0.5)

// ---- Where the faces cross ----

// The line where two triangles cross (Matt, 2026-12-18: "the inside lines
// where the two shapes come together need to move as the shapes move
// together and then be defined"), or null if they don't, only touch at a
// point, or lie in parallel planes. The live page found these by where each
// edge of one tetrahedron passes through a face of the other (its `me`);
// here each triangle is cut by the other's plane, and the crossing is where
// the two cuts overlap on the line both planes share, which holds also where
// an edge crosses an edge (the joined star's corners of the inner
// octahedron).
const CROSS_EPS = 1e-9
type Triangle = readonly [Vec3, Vec3, Vec3]
const unitNormal = (t: Triangle): Vec3 | null => {
  const n = cross(sub(t[1], t[0]), sub(t[2], t[0]))
  const l = length(n)
  return l < 1e-12 ? null : scale(n, 1 / l)
}
// The points where triangle `t` meets the plane through `p` with normal `n`.
const cutByPlane = (t: Triangle, n: Vec3, p: Vec3): ReadonlyArray<Vec3> => {
  const d = dot(n, p)
  const s = t.map((v) => dot(n, v) - d)
  const points: Array<Vec3> = []
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3
    const si = s[i]!, sj = s[j]!
    if (Math.abs(si) <= CROSS_EPS) points.push(t[i]!)
    else if ((si > CROSS_EPS && sj < -CROSS_EPS) || (si < -CROSS_EPS && sj > CROSS_EPS)) {
      points.push(lerp3(t[i]!, t[j]!, si / (si - sj)))
    }
  }
  return points
}
const spanAlong = (points: ReadonlyArray<Vec3>, u: Vec3): readonly [number, number] => {
  let lo = Infinity, hi = -Infinity
  for (const p of points) {
    const k = dot(p, u)
    if (k < lo) lo = k
    if (k > hi) hi = k
  }
  return [lo, hi]
}
export const triangleCrossing = (a: Triangle, b: Triangle): Segment | null => {
  const na = unitNormal(a), nb = unitNormal(b)
  if (na === null || nb === null) return null
  const line = cross(na, nb)
  if (length(line) < 1e-6) return null
  const u = normalize(line)
  const cutA = cutByPlane(a, nb, b[0])
  const cutB = cutByPlane(b, na, a[0])
  if (cutA.length < 2 || cutB.length < 2) return null
  const [a0, a1] = spanAlong(cutA, u)
  const [b0, b1] = spanAlong(cutB, u)
  const lo = Math.max(a0, b0), hi = Math.min(a1, b1)
  if (hi - lo < 1e-7) return null
  const base = cutA[0]!
  const at = (k: number) => add(base, scale(u, k - dot(base, u)))
  return { a: at(lo), b: at(hi) }
}

// Where the faces of two tetrahedra (four corners each, faces as `FACES`)
// cross: at most one segment for each pair of faces, so at most 16.
export const MAX_CROSSINGS = 16
export const faceCrossings = (a: ReadonlyArray<Vec3>, b: ReadonlyArray<Vec3>): ReadonlyArray<Segment> => {
  const out: Array<Segment> = []
  const tri = (v: ReadonlyArray<Vec3>, f: readonly [number, number, number]): Triangle => [v[f[0]]!, v[f[1]]!, v[f[2]]!]
  for (const fa of FACES) {
    for (const fb of FACES) {
      const s = triangleCrossing(tri(a, fa), tri(b, fb))
      if (s !== null) out.push(s)
    }
  }
  return out
}

export interface Pose {
  readonly phase: PhaseId
  // Hexagram lines (0) to tetrahedron edges (1).
  readonly fold: number
  // Each tetrahedron's centre is (0, ±offset, 0): Qian above, Kun below.
  readonly offset: number
  readonly yaw: number
  readonly tilt: number
  // How flat the star is along its axis: 0 in 3D, 1 as the Star of David.
  readonly flat: number
  // The soft light on the joined star, 0 to 1.
  readonly glow: number
  // The camera's framing: 1, then closer on the joined star.
  readonly zoom: number
  readonly radius: number
  // Qian's six solid segments, then Kun's twelve halves (two per line).
  readonly qian: ReadonlyArray<Segment>
  readonly kun: ReadonlyArray<Segment>
  // How much of each segment shows, 0 to 1, Qian's six then Kun's twelve:
  // the apex edges thin away in the Star of David.
  readonly shown: ReadonlyArray<number>
  // How far the outline's rods have joined up, 0 to 1, as the Star of David
  // completes: each runs on past its ends by its radius, so its round ends
  // sit on the corners and Kun's halves overlap where the breaks closed (no
  // pinched waist or speck where two round ends would only touch), and the
  // scene draws one halo along each of Kun's whole edges.
  readonly joined: number
  // The tetrahedra's corners (Qian's, then Kun's), placed as the edges are,
  // for the solid faces, and how much the faces show (`faceFade`).
  readonly qianCorners: ReadonlyArray<Vec3>
  readonly kunCorners: ReadonlyArray<Vec3>
  readonly faces: number
  // Where Qian's faces cross Kun's (`faceCrossings`), drawn as lines with
  // the solid faces on: none while they are apart, moving as they pass into
  // each other, then the twelve edges of the joined star's inner
  // octahedron. How much they show, 0 to 1: they thin away with the spokes
  // as the star flattens into the Star of David, whose faces all lie in
  // one plane.
  readonly crossings: ReadonlyArray<Segment>
  readonly crossingShown: number
}

// The fold, line by line: the bottom line first, each a little after the
// one below, all done by the end of the phase.
const FOLD_STAGGER = 0.35
export const lineFold = (time: number, r: number): number => {
  const start = 6 + r * FOLD_STAGGER
  return easeInOut(progress(time, start, start + 5.5 - 5 * FOLD_STAGGER))
}

// The pose at time `t` on the timeline (kept to [0, DURATION]).
// Deterministic: the same time always gives the same pose.
export const poseAt = (t: number): Pose => {
  const time = clampTime(t)
  const phase = phaseAt(time).id
  const apart = easeInOut(progress(time, 0, 4.5))
  const join = easeInOut(progress(time, 18.5, 24))
  const fold = easeInOut(progress(time, 6, 11.5))
  const offset = time < 6 ? lerp(NEAR, APART, apart) : time < 18.5 ? lerp(APART, FOLDED, fold) : lerp(FOLDED, 0, join)
  const turn = easeInOut(progress(time, 11.5, TURN_END))
  const yawAngle = lerp(FOLD_YAW, EDGE_ON_YAW, turn) - STAR_TURN * eased(time, SETTLE.turn)
  const tiltAngle = lerp(STAR_TILT * Math.sin(Math.PI * progress(time, 24, 36)), SETTLE_TILT, eased(time, SETTLE.tilt))
  const flat = eased(time, SETTLE.flat)
  const spokes = 1 - eased(time, SETTLE.spokes)
  // The light rises as they meet, settles, and rises again on the Star of
  // David.
  const glow = time < 22
    ? 0
    : time < 25
    ? easeInOut((time - 22) / 3)
    : lerp(lerp(1, 0.55, easeInOut(progress(time, 25, 30))), 1, eased(time, SETTLE.glow))
  const zoom = lerp(1, STAR_ZOOM, easeInOut(progress(time, 19.5, 26)))
  const radius = lerp(BAR_RADIUS, EDGE_RADIUS, fold)
  // The lines float: each drifts a little in depth until the fold.
  const drift = (r: number, side: number) => Math.sin(time * 0.9 + r * 1.3 + side * 2.1) * 0.06 * (1 - fold)

  // Each line is worked out about its tetrahedron's centre: a hexagram line
  // folding into its edge (the edge as it stands at the fold), then the
  // turn, which the folded tetrahedron makes as one, the flattening along
  // its axis, its place above or below the centre, then the tilt of the
  // whole.
  const toWorld = (side: 1 | -1) => (v: Vec3): Vec3 => {
    const turned = yaw(v, yawAngle - FOLD_YAW)
    return tilt(add([turned[0], turned[1] * (1 - flat), turned[2]], [0, side * offset, 0]), tiltAngle)
  }
  const tetra = (vertices: ReadonlyArray<Vec3>, lineEdges: ReadonlyArray<number>, side: 1 | -1) =>
    lineEdges.map((edge, r) => {
      const line = hexagramLine([0, 0, 0], r)
      const z = drift(r, side)
      const floating: Segment = { a: [line.a[0], line.a[1], z], b: [line.b[0], line.b[1], z] }
      const [i, j] = EDGES[edge]!
      const target: Segment = { a: yaw(vertices[i]!, FOLD_YAW), b: yaw(vertices[j]!, FOLD_YAW) }
      const s = lineToEdge(floating, target, lineFold(time, r))
      const place = toWorld(side)
      return { a: place(s.a), b: place(s.b) }
    })
  const corners = (vertices: ReadonlyArray<Vec3>, side: 1 | -1) =>
    vertices.map((v) => toWorld(side)(yaw(v, FOLD_YAW)))
  // Kun's breaks close as the spokes go, so the Star of David is whole.
  const joined = eased(time, SETTLE.join)
  const reach = radius * joined
  const joinUp = (s: Segment, edge: number): Segment => {
    if (reach === 0 || isApexEdge(edge)) return s
    const d = sub(s.b, s.a)
    const l = length(d)
    if (l === 0) return s
    const u = scale(d, reach / l)
    return { a: sub(s.a, u), b: add(s.b, u) }
  }
  const qian = tetra(qianVertices, QIAN_LINE_EDGES, 1).map((s, r) => joinUp(s, QIAN_LINE_EDGES[r]!))
  const kun = tetra(kunVertices, KUN_LINE_EDGES, -1).flatMap((s, r) =>
    breakSegment(s, breakGap(radius) * spokes).map((half) => joinUp(half, KUN_LINE_EDGES[r]!))
  )
  const shownFor = (edge: number) => (isApexEdge(edge) ? spokes : 1)
  const shown = [...QIAN_LINE_EDGES.map(shownFor), ...KUN_LINE_EDGES.flatMap((e) => [shownFor(e), shownFor(e)])]
  const qianCorners = corners(qianVertices, 1)
  const kunCorners = corners(kunVertices, -1)
  return {
    phase,
    fold,
    offset,
    yaw: yawAngle,
    tilt: tiltAngle,
    flat,
    glow,
    zoom,
    radius,
    qian,
    kun,
    shown,
    joined,
    qianCorners,
    kunCorners,
    faces: faceFade(lineFold(time, 5)),
    crossings: spokes > 0 ? faceCrossings(qianCorners, kunCorners) : [],
    crossingShown: spokes
  }
}

// What the timeline says to a screen reader at time `t`.
export const describeTime = (t: number): string => {
  const time = clampTime(t)
  return `${phaseAt(time).label}: ${Math.floor(time)} of ${DURATION} seconds`
}

// ---- Framing ----

// The box that frames the animation at the near camera, in world units at
// the centre's depth: half its width and half its height. The camera's field
// of view is set so this box just fits the screen, whatever its shape.
export const FRAME = { halfWidth: 1.45, halfHeight: 2.75 } as const
// The camera's distance once the animation fills the screen, and behind the
// opening's words, where it sits further back (the shape at OPENING_SCALE).
export const NEAR_DISTANCE = 7
export const OPENING_SCALE = 0.75
export const FAR_DISTANCE = NEAR_DISTANCE / OPENING_SCALE

// The vertical field of view, in degrees, for a screen of this aspect
// (width / height).
export const fieldOfView = (aspect: number): number => {
  const half = Math.max(FRAME.halfHeight, FRAME.halfWidth / Math.max(aspect, 1e-6))
  return (2 * Math.atan(half / NEAR_DISTANCE) * 180) / Math.PI
}

// Where a point lands on screen, in the frame's units (the SVG's viewBox
// units: the box FRAME, centred at 0, y down), seen from `distance` with the
// framing's `zoom`. The same for every screen shape, since the field of view
// keeps the frame's box on screen.
export const project = (p: Vec3, distance: number, zoom: number): readonly [number, number] => {
  const k = (zoom * NEAR_DISTANCE) / (distance - p[2])
  return [p[0] * k, -p[1] * k]
}

// The camera's move between the opening and the full-screen animation, in ms.
export const DOLLY_MS = 1400

// A seeded random number generator (mulberry32), for the particle field.
export const seeded = (seed: number) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// A faint field of points in a shell round the shape, the same every visit.
export const particleField = (count: number, seed = 7): ReadonlyArray<Vec3> => {
  const random = seeded(seed)
  return Array.from({ length: count }, () => {
    const u = random() * 2 - 1
    const theta = random() * 2 * Math.PI
    const r = 3 + random() * 7
    const s = Math.sqrt(1 - u * u)
    return [r * s * Math.cos(theta), r * u, r * s * Math.sin(theta)] as Vec3
  })
}
