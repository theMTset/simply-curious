import { assert, describe, it } from "vitest"
import {
  centreRun,
  faceAt,
  faceShade,
  facingOf,
  FLAT_STRIP,
  pointOn,
  project,
  SHADES,
  shadeOf,
  STRIP_VIEW,
  stripQuads,
  tapePath,
  twistHeight,
  twistProgress,
  twistSegments,
  TWIST_SEGMENTS,
  TWIST_STOPS
} from "./mobiusStrip.ts"

describe("mobiusStrip", () => {
  it("closes into a Möbius strip: the far end meets the start upside down", () => {
    for (const s of [-1, -0.5, 0.5, 1]) {
      const start = pointOn(STRIP_VIEW, 0, s)
      const end = pointOn(STRIP_VIEW, 2 * Math.PI, -s)
      start.forEach((v, i) => assert.closeTo(v, end[i]!, 1e-9))
    }
  })

  it("stands at the front and lies flat at the back, through the twist", () => {
    const join = [pointOn(STRIP_VIEW, 0, -1), pointOn(STRIP_VIEW, 0, 1)]
    assert.closeTo(join[1]![2] - join[0]![2], 2 * STRIP_VIEW.halfWidth, 1e-9)
    const back = [pointOn(STRIP_VIEW, Math.PI, -1), pointOn(STRIP_VIEW, Math.PI, 1)]
    assert.closeTo(back[0]![2], 0, 1e-9)
    assert.closeTo(back[1]![2], 0, 1e-9)
  })

  it("draws every segment once, back to front, in the drawing's box", () => {
    const quads = stripQuads()
    assert.strictEqual(quads.length, STRIP_VIEW.segments)
    for (let i = 1; i < quads.length; i++) assert.isAtLeast(quads[i]!.depth, quads[i - 1]!.depth)
    for (const quad of quads) {
      assert.isAtLeast(quad.shade, 0)
      assert.isBelow(quad.shade, SHADES)
      for (const n of quad.d.match(/-?\d+(\.\d+)?/g)!.map(Number).filter((_, i) => i % 2 === 1)) {
        assert.isAtLeast(n, 36)
        assert.isAtMost(n, 204)
      }
    }
    assert.isAbove(new Set(quads.map((q) => q.shade)).size, 2)
    assert.strictEqual(shadeOf(STRIP_VIEW, 0), shadeOf(STRIP_VIEW, 2 * Math.PI))
  })

  it("overlaps neighbouring faces and marks each with − or +, by the face in view", () => {
    const quads = stripQuads()
    for (const quad of quads) {
      // Each face and edge path runs past both ends of its segment.
      assert.strictEqual(quad.d.split("L").length, 8)
      assert.strictEqual(quad.mark.split("L").length, 3)
      assert.strictEqual(quad.cross.split("L").length, 2)
    }
    const faces = quads.map((q) => q.face)
    assert.include(faces, "minus")
    assert.include(faces, "plus")
  })

  it("shows − on one lap and + on the other, changing only where the paper is edge on and at the tape", () => {
    const { join, segments } = STRIP_VIEW
    const e = 0.01
    // The paper is whole at t = 0: the same face either side.
    assert.strictEqual(faceAt(STRIP_VIEW, e), faceAt(STRIP_VIEW, 2 * Math.PI - e))
    // Across the join, the − end meets the + end.
    assert.notStrictEqual(faceAt(STRIP_VIEW, join - e), faceAt(STRIP_VIEW, join + e))
    // Round the loop the face in view changes twice: at the join and once
    // where the paper is edge on (facingOf crosses zero there).
    const n = 720
    const at = Array.from({ length: n }, (_, i) => (i + 0.5) * 2 * Math.PI / n)
    const changes = at.filter((t, i) => faceAt(STRIP_VIEW, t) !== faceAt(STRIP_VIEW, at[(i + 1) % n]!))
    assert.strictEqual(changes.length, 2)
    const edgeOn = changes.find((t) => Math.abs(t - join) > 0.1)!
    assert.isBelow(Math.abs(facingOf(STRIP_VIEW, edgeOn)), 0.05)
    // − along the front, + along the back, about a lap each.
    assert.strictEqual(faceAt(STRIP_VIEW, 0), "minus")
    assert.strictEqual(faceAt(STRIP_VIEW, Math.PI), "plus")
    const minus = at.filter((t) => faceAt(STRIP_VIEW, t) === "minus").length / n
    assert.isAbove(minus, 0.4)
    assert.isBelow(minus, 0.6)
    // The join is on a segment boundary, so no segment straddles it.
    assert.closeTo((join * segments / (2 * Math.PI)) % 1, 0, 1e-9)
  })

  it("puts the tape on the join and runs the cut along the middle", () => {
    assert.match(tapePath(), /^M[\d. ]+L[\d. ]+L[\d. ]+L[\d. ]+Z$/)
    // Its corners centre on the join.
    const corners = tapePath().slice(1, -1).split("L").map((p) => p.split(" ").map(Number))
    const [x, y] = project(STRIP_VIEW, pointOn(STRIP_VIEW, STRIP_VIEW.join, 0))
    assert.closeTo(corners.reduce((sum, c) => sum + c[0]!, 0) / 4, x, 0.3)
    assert.closeTo(corners.reduce((sum, c) => sum + c[1]!, 0) / 4, y, 0.3)
    const run = centreRun(-1.3, -0.75)
    assert.isAbove(run.from[0], run.to[0])
    assert.isAbove(run.angle, 90)
    assert.isBelow(run.angle, 270)
    assert.strictEqual(run.d.split("L").length, 13)
  })

  it("twists the whole strip: one band, edge on in the middle, ends facing opposite ways", () => {
    assert.strictEqual(twistProgress(0), 0)
    assert.closeTo(twistProgress(TWIST_STOPS - 1), 1, 1e-12)
    // Before the twist the strip is flat and whole; after it, full width at
    // both ends (the far end over on the other face) and edge on halfway.
    for (const u of [0, 0.3, 0.5, 1]) assert.strictEqual(twistHeight(u, 0), 1)
    assert.strictEqual(twistHeight(0, 1), 1)
    assert.closeTo(twistHeight(0.5, 1), 0, 1e-12)
    assert.closeTo(twistHeight(1, 1), -1, 1e-12)
    // The − face is the paper; the + face is shaded.
    assert.strictEqual(faceShade(1), 0)
    assert.isAbove(faceShade(-1), faceShade(0.01))
  })

  it("draws the twisting strip in pieces that meet exactly at every stop", () => {
    const segments = twistSegments()
    assert.strictEqual(segments.length, TWIST_SEGMENTS)
    const { x, length, halfWidth: h } = FLAT_STRIP
    const dx = length / TWIST_SEGMENTS
    const num = (seg: (typeof segments)[number], name: string) => parseFloat(seg.vars[name]!)
    segments.forEach((seg, i) => {
      assert.strictEqual(seg.originA, `${x + i * dx}px ${FLAT_STRIP.cy}px`)
      for (let k = 0; k < TWIST_STOPS; k++) {
        // A piece's right end is its neighbour's left end.
        const next = segments[i + 1]
        if (next) assert.strictEqual(seg.vars[`--t${k}`], next.vars[`--s${k}`])
        // Triangle A, skewed from its left end, lands on the right end's height.
        const skew = Math.tan(num(seg, `--k${k}`) * Math.PI / 180)
        assert.closeTo(-h * num(seg, `--s${k}`) + skew * dx, -h * num(seg, `--t${k}`), 0.01)
      }
    })
    // The ends: the left never turns; the right turns over completely.
    assert.strictEqual(segments[0]!.vars["--s10"], "1")
    assert.strictEqual(segments[TWIST_SEGMENTS - 1]!.vars["--t10"], "-1")
    assert.strictEqual(segments[0]!.vars["--k0"], "0deg")
  })
})
