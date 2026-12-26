import { describe, expect, it } from "vitest"
import {
  add,
  cross,
  EDGE_RADIUS,
  BAR_RADIUS,
  BREAK_GAP,
  breakGap,
  breakSegment,
  crossingEdge,
  describeTime,
  dot,
  DURATION,
  EDGE_LENGTH,
  EDGE_ON_YAW,
  EDGES,
  faceCrossings,
  FAR_DISTANCE,
  MAX_CROSSINGS,
  triangleCrossing,
  fieldOfView,
  FRAME,
  KUN_LINE_EDGES,
  LINE_LENGTH,
  LINE_SPACING,
  kunVertices,
  length,
  lineToEdge,
  NEAR_DISTANCE,
  particleField,
  phaseAt,
  PHASES,
  poseAt,
  POSTER_TIME,
  project,
  QIAN_LINE_EDGES,
  qianVertices,
  scale,
  type Segment,
  siteEase,
  sub,
  type Vec3,
  clampTime,
  clockFor,
  faceFade,
  FACES,
  isApexEdge,
  LOOP,
  playingBack,
  STAR_OF_DAVID_TIME,
  STAR_OF_DAVID_YAW,
  timelineAt,
  yaw
} from "./hexagramStar.ts"

const close = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) < eps
const same = (a: Vec3, b: Vec3, eps = 1e-9) => length(sub(a, b)) < eps
const mid = (s: Segment) => scale(add(s.a, s.b), 0.5)
const dir = (s: Segment) => sub(s.b, s.a)
const segLength = (s: Segment) => length(dir(s))
// Numbers to 9 places, so two poses compare despite rounding.
const rounded = (value: unknown): unknown =>
  typeof value === "number"
    ? Math.round(value * 1e9) / 1e9 + 0
    : Array.isArray(value)
    ? value.map(rounded)
    : typeof value === "object" && value !== null
    ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, rounded(v)]))
    : value

describe("the two tetrahedra", () => {
  it("are regular, with the circumradius 1 and the centre at the origin", () => {
    for (const vertices of [qianVertices, kunVertices]) {
      for (const v of vertices) expect(length(v)).toBeCloseTo(1, 12)
      const centre = vertices.reduce((s, v) => add(s, v), [0, 0, 0] as Vec3)
      expect(length(centre)).toBeLessThan(1e-12)
      for (const [i, j] of EDGES) expect(length(sub(vertices[i]!, vertices[j]!))).toBeCloseTo(EDGE_LENGTH, 12)
    }
  })

  it("are point reflections of each other through the centre", () => {
    qianVertices.forEach((v, i) => expect(same(kunVertices[i]!, scale(v, -1))).toBe(true))
  })

  it("join as the star: each edge of one bisects an edge of the other at right angles", () => {
    const edge = (vertices: ReadonlyArray<Vec3>, e: number): Segment => ({ a: vertices[EDGES[e]![0]]!, b: vertices[EDGES[e]![1]]! })
    const crossed = new Set<number>()
    EDGES.forEach((_, e) => {
      const q = edge(qianVertices, e)
      const k = edge(kunVertices, crossingEdge(e))
      crossed.add(crossingEdge(e))
      expect(same(mid(q), mid(k))).toBe(true)
      expect(Math.abs(dot(dir(q), dir(k)))).toBeLessThan(1e-12)
    })
    // Each of Kun's edges is crossed once.
    expect(crossed.size).toBe(6)
  })

  it("gives each hexagram line its own edge", () => {
    expect([...QIAN_LINE_EDGES].sort()).toEqual([0, 1, 2, 3, 4, 5])
    expect([...KUN_LINE_EDGES].sort()).toEqual([0, 1, 2, 3, 4, 5])
  })
})

describe("lineToEdge", () => {
  const line: Segment = { a: [-0.5, 0, 0], b: [0.5, 0, 0] }
  const edge: Segment = { a: [0, 2, 0], b: [2, 4, 0] }

  it("starts as the line and ends as the edge", () => {
    const start = lineToEdge(line, edge, 0)
    expect(same(start.a, line.a) && same(start.b, line.b)).toBe(true)
    const end = lineToEdge(line, edge, 1)
    expect(same(end.a, edge.a, 1e-9) && same(end.b, edge.b, 1e-9)).toBe(true)
  })

  it("moves its midpoint and length steadily, and never flips the line over", () => {
    const half = lineToEdge(line, edge, 0.5)
    expect(same(mid(half), [0.5, 1.5, 0])).toBe(true)
    expect(segLength(half)).toBeCloseTo((1 + Math.SQRT2 * 2) / 2, 9)
    // An edge given end first is taken in the line's own order.
    const reversed = lineToEdge(line, { a: edge.b, b: edge.a }, 0.25)
    expect(dot(dir(reversed), dir(line))).toBeGreaterThan(0)
  })
})

describe("breakSegment", () => {
  it("leaves a gap of BREAK_GAP at the middle", () => {
    const [left, right] = breakSegment({ a: [0, 0, 0], b: [2, 0, 0] })
    expect(same(left.a, [0, 0, 0]) && same(right.b, [2, 0, 0])).toBe(true)
    expect(length(sub(right.a, left.b))).toBeCloseTo(BREAK_GAP, 12)
    expect(same(mid({ a: left.b, b: right.a }), [1, 0, 0])).toBe(true)
  })

  it("makes the gap exactly as wide as the line is thick, as bars and as edges", () => {
    expect(BREAK_GAP).toBeCloseTo(2 * BAR_RADIUS, 12)
    expect(breakGap(EDGE_RADIUS)).toBeCloseTo(2 * EDGE_RADIUS, 12)
    // Narrower than the space between lines, so Kun reads as one hexagram.
    expect(BREAK_GAP).toBeLessThan(LINE_SPACING - 2 * BAR_RADIUS)
  })

  it("draws each of Kun's broken lines and edges with a gap as wide as its rod, from the hexagrams through the fold", () => {
    for (const t of [POSTER_TIME, 8, 10, 12, 20, 30]) {
      const pose = poseAt(t)
      for (let i = 0; i < 12; i += 2) {
        const [left, right] = [pose.kun[i]!, pose.kun[i + 1]!]
        expect(length(sub(right.a, left.b))).toBeCloseTo(2 * pose.radius, 9)
      }
    }
  })
})

describe("the timeline", () => {
  it("covers the timeline with phases end to end", () => {
    expect(PHASES[0]!.from).toBe(0)
    expect(PHASES[PHASES.length - 1]!.to).toBe(DURATION)
    PHASES.slice(1).forEach((p, i) => expect(p.from).toBe(PHASES[i]!.to))
    expect(PHASES.map((p) => p.id)).toEqual(["lines", "fold", "turn", "join", "star", "david"])
    expect(phaseAt(0).id).toBe("lines")
    expect(phaseAt(6).id).toBe("fold")
    expect(phaseAt(30).id).toBe("star")
    expect(phaseAt(DURATION).id).toBe("david")
    // Times off the timeline are kept to its ends.
    expect(phaseAt(DURATION + 7).id).toBe("david")
    expect(clampTime(-1)).toBe(0)
    expect(clampTime(Number.NaN)).toBe(0)
  })

  it("is deterministic: the same time gives the same pose", () => {
    for (const t of [0, 3.3, POSTER_TIME, 9, 14, 20, 30, 38.9, DURATION]) expect(poseAt(t)).toEqual(poseAt(t))
  })

  it("never fades: its segments always show, apart from the spokes of the Star of David", () => {
    for (let t = 0; t < 38; t += 0.5) expect(poseAt(t).shown.every((v) => v === 1)).toBe(true)
  })

  it("shows the two hexagrams at the still frame: Qian's six solid lines above Kun's six broken ones", () => {
    const pose = poseAt(POSTER_TIME)
    expect(pose.phase).toBe("lines")
    expect(pose.fold).toBe(0)
    expect(pose.qian).toHaveLength(6)
    expect(pose.kun).toHaveLength(12)
    expect(pose.shown).toHaveLength(18)
    for (const s of [...pose.qian, ...pose.kun]) expect(close(s.a[1], s.b[1])).toBe(true)
    const lowestQian = Math.min(...pose.qian.map((s) => s.a[1]))
    const highestKun = Math.max(...pose.kun.map((s) => s.a[1]))
    expect(lowestQian).toBeGreaterThan(highestKun)
    // Lines run bottom to top, evenly.
    const heights = pose.qian.map((s) => s.a[1])
    heights.slice(1).forEach((h, i) => expect(h).toBeGreaterThan(heights[i]!))
  })

  it("shows the two hexagrams at the still frame: Qian's six solid lines above Kun's six broken ones", () => {
    const pose = poseAt(POSTER_TIME)
    expect(pose.phase).toBe("lines")
    expect(pose.fold).toBe(0)
    expect(pose.qian).toHaveLength(6)
    expect(pose.kun).toHaveLength(12)
    for (const s of [...pose.qian, ...pose.kun]) expect(close(s.a[1], s.b[1])).toBe(true)
    const lowestQian = Math.min(...pose.qian.map((s) => s.a[1]))
    const highestKun = Math.max(...pose.kun.map((s) => s.a[1]))
    expect(lowestQian).toBeGreaterThan(highestKun)
    // Lines run bottom to top, evenly.
    const heights = pose.qian.map((s) => s.a[1])
    heights.slice(1).forEach((h, i) => expect(h).toBeGreaterThan(heights[i]!))
  })

  it("folds each line into one edge of a regular tetrahedron", () => {
    const pose = poseAt(11.5)
    expect(pose.phase).toBe("turn")
    for (const s of pose.qian) expect(segLength(s)).toBeCloseTo(EDGE_LENGTH, 9)
    for (let e = 0; e < 6; e++) {
      const [l, r] = [pose.kun[2 * e]!, pose.kun[2 * e + 1]!]
      expect(segLength({ a: l.a, b: r.b })).toBeCloseTo(EDGE_LENGTH, 9)
    }
  })

  it("turns them edge-on, with a corner of Qian's base toward the viewer", () => {
    const pose = poseAt(18)
    expect(pose.yaw).toBeCloseTo(EDGE_ON_YAW, 9)
    const facing = qianVertices.slice(1).map((v) => yaw(v, EDGE_ON_YAW)).sort((a, b) => b[2] - a[2])[0]!
    expect(facing[0]).toBeCloseTo(0, 9)
    expect(facing[2]).toBeCloseTo(Math.sqrt(8 / 9), 9)
  })

  it("joins them as the star tetrahedron: Kun is Qian reflected through the centre", () => {
    for (const t of [24, 27.5, 33]) {
      const pose = poseAt(t)
      expect(pose.offset).toBe(0)
      pose.qian.forEach((q, line) => {
        // Kun's edge between the same two corners, reflected, is Qian's.
        const edge = QIAN_LINE_EDGES[line]!
        const kunLine = KUN_LINE_EDGES.indexOf(edge)
        const [l, r] = [pose.kun[2 * kunLine]!, pose.kun[2 * kunLine + 1]!]
        const whole = { a: l.a, b: r.b }
        const reflected = { a: scale(q.a, -1), b: scale(q.b, -1) }
        const matches = (same(whole.a, reflected.a, 1e-9) && same(whole.b, reflected.b, 1e-9)) ||
          (same(whole.a, reflected.b, 1e-9) && same(whole.b, reflected.a, 1e-9))
        expect(matches).toBe(true)
        // And Qian's edge passes through the gap of the Kun edge it crosses.
        const crossing = KUN_LINE_EDGES.indexOf(crossingEdge(edge))
        const [cl, cr] = [pose.kun[2 * crossing]!, pose.kun[2 * crossing + 1]!]
        expect(same(mid({ a: cl.b, b: cr.a }), mid(q), 1e-9)).toBe(true)
        expect(Math.abs(dot(dir(q), sub(cr.b, cl.a)))).toBeLessThan(1e-9)
      })
    }
  })

  it("says where it is, for the timeline's spoken value", () => {
    expect(describeTime(POSTER_TIME)).toBe(`The six lines of Qian and of Kun float apart: 4 of ${DURATION} seconds`)
    expect(describeTime(30)).toMatch(/^They join as the star tetrahedron/)
    expect(describeTime(DURATION)).toBe(`The star settles, seen along its axis, into the Star of David: ${DURATION} of ${DURATION} seconds`)
  })
})

describe("the Star of David", () => {
  // Seen along the axis: the pose's x and y (the view looks down -z), and
  // with perspective, as the camera sees it.
  const flat = (v: Vec3) => [v[0], v[1]] as const
  const angleOf = (v: readonly [number, number]) => Math.atan2(v[1], v[0])
  const turnDiff = (a: number, b: number) => {
    const d = (((a - b) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI) - Math.PI
    return Math.abs(d)
  }

  it("settles with the star's axis toward the viewer, flat, Qian's corner up", () => {
    const pose = poseAt(STAR_OF_DAVID_TIME)
    expect(pose.phase).toBe("david")
    expect(pose.tilt).toBeCloseTo(Math.PI / 2, 12)
    expect(pose.flat).toBe(1)
    expect(pose.yaw).toBeCloseTo(STAR_OF_DAVID_YAW, 12)
    // Both apexes at the centre, every corner in the plane facing the viewer.
    expect(same(pose.qianCorners[0]!, [0, 0, 0])).toBe(true)
    expect(same(pose.kunCorners[0]!, [0, 0, 0])).toBe(true)
    for (const v of [...pose.qianCorners, ...pose.kunCorners]) expect(v[2]).toBeCloseTo(0, 12)
    // And it holds there to the end of the timeline.
    expect(rounded(poseAt(DURATION))).toEqual(rounded(pose))
  })

  it("outlines two equilateral triangles round one centre, turned 60° from each other", () => {
    const pose = poseAt(STAR_OF_DAVID_TIME)
    for (const distance of [NEAR_DISTANCE, FAR_DISTANCE]) {
      const seen = (v: Vec3) => project(v, distance, pose.zoom)
      const triangle = (corners: ReadonlyArray<Vec3>) => corners.slice(1).map(seen)
      const [q, k] = [triangle(pose.qianCorners), triangle(pose.kunCorners)]
      const side = Math.hypot(q[0]![0] - q[1]![0], q[0]![1] - q[1]![1])
      for (const t of [q, k]) {
        for (let i = 0; i < 3; i++) {
          const [a, b] = [t[i]!, t[(i + 1) % 3]!]
          expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeCloseTo(side, 9)
        }
        const centre = [0, 1].map((c) => (t[0]![c]! + t[1]![c]! + t[2]![c]!) / 3)
        expect(centre[0]).toBeCloseTo(0, 9)
        expect(centre[1]).toBeCloseTo(0, 9)
      }
      // Qian's corners and Kun's alternate, 60° apart, all on one circle.
      const all = [...q, ...k].map((v) => angleOf(v)).sort((a, b) => a - b)
      all.forEach((a, i) => expect(turnDiff(all[(i + 1) % 6]!, a)).toBeCloseTo(Math.PI / 3, 9))
      for (const v of q) for (const w of k) expect(turnDiff(angleOf(v), angleOf(w))).toBeGreaterThan(Math.PI / 3 - 1e-9)
      // Qian points up (y down on screen), Kun down.
      expect(Math.min(...q.map((v) => v[1]))).toBeCloseTo(-side / Math.sqrt(3), 9)
      expect(Math.max(...k.map((v) => v[1]))).toBeCloseTo(side / Math.sqrt(3), 9)
    }
  })

  it("draws the outline with the base edges, and thins away the spokes; Kun's breaks close", () => {
    const pose = poseAt(STAR_OF_DAVID_TIME)
    const edges = [...QIAN_LINE_EDGES, ...KUN_LINE_EDGES.flatMap((e) => [e, e])]
    edges.forEach((e, i) => expect(pose.shown[i]).toBe(isApexEdge(e) ? 0 : 1))
    // Each shown segment lies on a side of its triangle.
    const onSide = (s: Segment, corners: ReadonlyArray<Vec3>) =>
      [[1, 2], [1, 3], [2, 3]].some(([i, j]) => {
        const [a, b] = [flat(corners[i!]!), flat(corners[j!]!)]
        const crossOf = (p: readonly [number, number]) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
        return Math.abs(crossOf(flat(s.a))) < 1e-9 && Math.abs(crossOf(flat(s.b))) < 1e-9
      })
    pose.qian.forEach((s, i) => pose.shown[i] === 1 && expect(onSide(s, pose.qianCorners)).toBe(true))
    pose.kun.forEach((s, i) => pose.shown[6 + i] === 1 && expect(onSide(s, pose.kunCorners)).toBe(true))
    // Joined up: every outline rod runs on by its radius past each end, so
    // its round ends sit on the corners, and Kun's two halves overlap by a
    // rod's width where the break closed: one even rod, no speck between
    // two round ends that would only touch.
    expect(pose.joined).toBe(1)
    const r = EDGE_RADIUS
    for (let e = 0; e < 6; e++) {
      if (pose.shown[6 + 2 * e] === 0) continue
      const [first, second] = [pose.kun[2 * e]!, pose.kun[2 * e + 1]!]
      const u = scale(sub(second.b, first.a), 1 / length(sub(second.b, first.a)))
      expect(dot(sub(first.b, second.a), u)).toBeCloseTo(2 * r, 12)
      expect(length(sub(add(first.b, second.a), add(first.a, second.b)))).toBeCloseTo(0, 12)
    }
    const corners = [...pose.qianCorners.slice(1), ...pose.kunCorners.slice(1)]
    const capCentres = [...pose.qian, ...pose.kun]
      .filter((_, i) => pose.shown[i] === 1)
      .flatMap((s) => {
        const u = scale(sub(s.b, s.a), r / length(sub(s.b, s.a)))
        return [add(s.a, u), sub(s.b, u)]
      })
    for (const corner of corners) expect(capCentres.filter((c) => same(c, corner, 1e-12))).toHaveLength(2)
  })

  it("joins up only as the Star of David completes", () => {
    for (let t = 0; t <= 39.5; t += 0.5) expect(poseAt(t).joined).toBe(0)
    expect(poseAt(40.25).joined).toBeGreaterThan(0)
    expect(poseAt(40.25).joined).toBeLessThan(1)
  })
})

describe("playing forward and back", () => {
  it("runs the timeline forward, then back at the same pace, then forward again", () => {
    expect(LOOP).toBe(2 * DURATION)
    expect(timelineAt(0)).toBe(0)
    expect(timelineAt(10)).toBe(10)
    expect(timelineAt(DURATION)).toBe(DURATION)
    expect(timelineAt(DURATION + 10)).toBe(DURATION - 10)
    expect(timelineAt(LOOP)).toBe(0)
    expect(timelineAt(LOOP + 3)).toBe(3)
    expect(timelineAt(-3)).toBe(3)
    // Continuous and at most one second of timeline per second of clock.
    for (let c = -LOOP; c < 2 * LOOP; c += 0.37) {
      expect(Math.abs(timelineAt(c + 0.01) - timelineAt(c))).toBeLessThanOrEqual(0.01 + 1e-9)
      expect(timelineAt(c)).toBeGreaterThanOrEqual(0)
      expect(timelineAt(c)).toBeLessThanOrEqual(DURATION)
    }
  })

  it("knows which way it goes, and scrubs without turning round", () => {
    expect(playingBack(5)).toBe(false)
    expect(playingBack(DURATION + 5)).toBe(true)
    expect(clockFor(20, 5)).toBe(20)
    expect(clockFor(20, DURATION + 5)).toBe(LOOP - 20)
    expect(timelineAt(clockFor(20, DURATION + 5))).toBe(20)
    expect(playingBack(clockFor(20, DURATION + 5))).toBe(true)
    expect(clockFor(DURATION + 9, 1)).toBe(DURATION)
  })

  it("never jumps: the pose changes little from one frame to the next, both ways round", () => {
    const step = 1 / 60
    for (let c = 0; c < LOOP; c += step * 7) {
      const [a, b] = [poseAt(timelineAt(c)), poseAt(timelineAt(c + step))]
      ;[...a.qian, ...a.kun].forEach((s, i) => {
        const t = [...b.qian, ...b.kun][i]!
        expect(length(sub(s.a, t.a))).toBeLessThan(0.05)
        expect(length(sub(s.b, t.b))).toBeLessThan(0.05)
      })
    }
  })
})

describe("the solid faces", () => {
  it("fade in with the fold: none while the lines are bars, all once they are edges", () => {
    expect(faceFade(0)).toBe(0)
    expect(faceFade(0.5)).toBe(0)
    expect(faceFade(1)).toBe(1)
    let previous = 0
    for (let f = 0.5; f <= 1; f += 0.05) {
      expect(faceFade(f)).toBeGreaterThanOrEqual(previous)
      previous = faceFade(f)
    }
    expect(poseAt(POSTER_TIME).faces).toBe(0)
    expect(poseAt(11.5).faces).toBe(1)
    expect(poseAt(30).faces).toBe(1)
  })

  it("sit on the tetrahedra's corners, which the edges join", () => {
    expect(FACES).toHaveLength(4)
    const pose = poseAt(30)
    pose.qian.forEach((s, line) => {
      const [i, j] = EDGES[QIAN_LINE_EDGES[line]!]!
      const ends = [pose.qianCorners[i]!, pose.qianCorners[j]!]
      expect(ends.some((v) => same(v, s.a, 1e-9)) && ends.some((v) => same(v, s.b, 1e-9))).toBe(true)
    })
  })
})

describe("the site's easing curve", () => {
  it("runs from 0 to 1, always forward, and eases out", () => {
    expect(siteEase(0)).toBe(0)
    expect(siteEase(1)).toBe(1)
    let previous = 0
    for (let x = 0.05; x < 1; x += 0.05) {
      const y = siteEase(x)
      expect(y).toBeGreaterThan(previous)
      expect(y).toBeGreaterThan(x)
      previous = y
    }
  })
})

describe("framing", () => {
  it("fits the frame's height on wide screens and its width on narrow ones", () => {
    const tanHalf = (aspect: number) => Math.tan((fieldOfView(aspect) * Math.PI) / 360)
    expect(tanHalf(16 / 9) * NEAR_DISTANCE).toBeCloseTo(FRAME.halfHeight, 9)
    expect(tanHalf(0.3) * NEAR_DISTANCE).toBeCloseTo(FRAME.halfWidth / 0.3, 9)
  })

  it("projects with y down, smaller further away", () => {
    expect(project([0, 0, 0], NEAR_DISTANCE, 1)).toEqual([0, -0])
    expect(project([1, 1, 0], NEAR_DISTANCE, 1)).toEqual([1, -1])
    const far = project([1, 1, 0], FAR_DISTANCE, 1)
    expect(far[0]).toBeCloseTo(NEAR_DISTANCE / FAR_DISTANCE, 12)
    expect(project([1, 0, 1], NEAR_DISTANCE, 1)[0]).toBeGreaterThan(1)
  })
})

describe("particleField", () => {
  it("is the same every time, in a shell round the shape", () => {
    const field = particleField(50)
    expect(particleField(50)).toEqual(field)
    for (const p of field) {
      expect(length(p)).toBeGreaterThanOrEqual(3)
      expect(length(p)).toBeLessThanOrEqual(10)
    }
  })
})

describe("where the faces cross", () => {
  const near = (a: Vec3, b: Vec3, eps = 1e-9) => length(sub(a, b)) < eps
  // Whether `p` lies on triangle `t` (in its plane, inside its edges).
  const onTriangle = (p: Vec3, t: ReadonlyArray<Vec3>, eps = 1e-7) => {
    const [a, b, c] = t as [Vec3, Vec3, Vec3]
    const n = cross(sub(b, a), sub(c, a))
    const area = length(n)
    if (Math.abs(dot(sub(p, a), n)) / area > eps) return false
    const side = (u: Vec3, v: Vec3) => dot(cross(sub(v, u), sub(p, u)), n) / area
    return side(a, b) >= -eps && side(b, c) >= -eps && side(c, a) >= -eps
  }
  const facesOf = (v: ReadonlyArray<Vec3>) => FACES.map((f) => f.map((k) => v[k]!))
  const onBoth = (p: Vec3, qian: ReadonlyArray<Vec3>, kun: ReadonlyArray<Vec3>) =>
    facesOf(qian).some((t) => onTriangle(p, t)) && facesOf(kun).some((t) => onTriangle(p, t))

  it("finds the segment where two triangles cross, and nothing where they don't", () => {
    const flat: [Vec3, Vec3, Vec3] = [[-1, 0, -1], [2, 0, -1], [-1, 0, 2]]
    const upright: [Vec3, Vec3, Vec3] = [[0, -1, 0], [0, 1, 0], [0.5, 0, 0]]
    const s = triangleCrossing(flat, upright)!
    const ends = [s.a, s.b].sort((p, q) => p[0] - q[0])
    expect(near(ends[0]!, [0, 0, 0])).toBe(true)
    expect(near(ends[1]!, [0.5, 0, 0])).toBe(true)
    // Apart, parallel, or touching at one point: no line.
    expect(triangleCrossing(flat, upright.map((v) => add(v, [0, 3, 0])) as unknown as typeof upright)).toBeNull()
    expect(triangleCrossing(flat, flat.map((v) => add(v, [0, 1, 0])) as unknown as typeof flat)).toBeNull()
    expect(triangleCrossing(flat, [[0, 0, 0], [0, 1, 0], [0.5, 1, 0]])).toBeNull()
  })

  it("in the joined star, are the twelve edges of the inner octahedron", () => {
    const crossings = faceCrossings(qianVertices, kunVertices)
    expect(crossings).toHaveLength(12)
    const midpoints = EDGES.map(([i, j]) => scale(add(qianVertices[i]!, qianVertices[j]!), 0.5))
    const seen = new Set<string>()
    for (const s of crossings) {
      expect(length(sub(s.b, s.a))).toBeCloseTo(EDGE_LENGTH / 2, 9)
      const ends = [s.a, s.b].map((p) => midpoints.findIndex((m) => near(m, p, 1e-9)))
      expect(ends.every((k) => k >= 0)).toBe(true)
      seen.add(ends.sort().join("-"))
    }
    expect(seen.size).toBe(12)
  })

  it("is empty while the tetrahedra are apart", () => {
    const lift = (v: ReadonlyArray<Vec3>, y: number) => v.map((p) => add(p, [0, y, 0]))
    expect(faceCrossings(lift(qianVertices, 0.4), lift(kunVertices, -0.4))).toEqual([])
    for (const t of [0, POSTER_TIME, 12, 18.5, 21]) expect(poseAt(t).crossings).toEqual([])
  })

  it("moves as they pass into each other, on a face of each, and settles on the star", () => {
    let last: ReadonlyArray<Segment> = []
    let moved = 0
    for (let t = 22; t <= 24; t += 0.25) {
      const pose = poseAt(t)
      expect(pose.crossings.length).toBeLessThanOrEqual(MAX_CROSSINGS)
      for (const s of pose.crossings) {
        expect(length(sub(s.b, s.a))).toBeGreaterThan(0)
        expect(onBoth(s.a, pose.qianCorners, pose.kunCorners)).toBe(true)
        expect(onBoth(s.b, pose.qianCorners, pose.kunCorners)).toBe(true)
      }
      if (last.length > 0 && pose.crossings.length > 0 && !near(last[0]!.a, pose.crossings[0]!.a, 1e-4)) moved++
      last = pose.crossings
    }
    expect(moved).toBeGreaterThan(2)
    for (const t of [24, 30, 36]) {
      const pose = poseAt(t)
      expect(pose.crossings).toHaveLength(12)
      expect(pose.crossingShown).toBe(1)
      for (const s of pose.crossings) expect(length(sub(s.b, s.a))).toBeCloseTo(EDGE_LENGTH / 2, 6)
    }
  })

  // The whole timeline, the flattening into the Star of David included,
  // where the faces come close to one plane and the crossings are least
  // well conditioned.
  it("lies on a face of each tetrahedron all through the timeline", () => {
    for (let t = 0; t <= DURATION; t += 0.05) {
      const pose = poseAt(t)
      expect(pose.crossings.length).toBeLessThanOrEqual(MAX_CROSSINGS)
      for (const s of pose.crossings) {
        expect(onBoth(s.a, pose.qianCorners, pose.kunCorners)).toBe(true)
        expect(onBoth(s.b, pose.qianCorners, pose.kunCorners)).toBe(true)
      }
    }
  })

  it("thins away with the spokes into the Star of David, where there are none", () => {
    expect(poseAt(39.5).crossingShown).toBeGreaterThan(0)
    expect(poseAt(39.5).crossingShown).toBeLessThan(1)
    for (const t of [STAR_OF_DAVID_TIME, DURATION]) {
      expect(poseAt(t).crossingShown).toBe(0)
      expect(poseAt(t).crossings).toEqual([])
    }
  })
})
