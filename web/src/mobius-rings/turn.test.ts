import { describe, expect, it } from "vitest"
import { dragTurn, IDENTITY, RADIAL_MAX, multiply, onBall, type Quat, ringAxis, rotate, spinStep, toRotationVector, type Vec3 } from "./turn.ts"

const close = (a: Vec3, b: Vec3, digits = 6) => a.forEach((x, i) => expect(x).toBeCloseTo(b[i]!, digits))
// The angle (radians) and axis of a turn.
const angleOf = (q: Quat) => Math.hypot(...toRotationVector(q))
const axisOf = (q: Quat): Vec3 => {
  const v = toRotationVector(q)
  const a = Math.hypot(...v)
  return [v[0] / a, v[1] / a, v[2] / a]
}
// A ring seen head on: its own axis points at the viewer (+z).
const HEAD_ON: Quat = [Math.sin(Math.PI / 4), 0, 0, Math.cos(Math.PI / 4)]

describe("onBall", () => {
  it("puts a point inside the ball on its front, and one outside on its rim", () => {
    close(onBall(0, 0), [0, 0, 1])
    close(onBall(0.6, 0), [0.6, 0, 0.8])
    close(onBall(3, 4), [0.6, 0.8, 0])
  })
})

describe("dragTurn", () => {
  it("carries the point under the finger along under the finger, inside the ball", () => {
    // Moved in small steps, as a finger moves, the ring's point under the
    // finger stays under it (to within a hair).
    for (const [from, to] of [[[-0.2, 0.3], [0.4, -0.1]], [[0.1, 0.1], [0.3, 0.5]], [[0.5, -0.2], [-0.1, -0.4]]] as const) {
      let q: Quat = IDENTITY
      const steps = 40
      for (let i = 0; i < steps; i++) {
        const a: [number, number] = [from[0] + (to[0] - from[0]) * i / steps, from[1] + (to[1] - from[1]) * i / steps]
        const b: [number, number] = [from[0] + (to[0] - from[0]) * (i + 1) / steps, from[1] + (to[1] - from[1]) * (i + 1) / steps]
        q = multiply(dragTurn(a, b), q)
      }
      close(rotate(q, onBall(from[0], from[1])), onBall(to[0], to[1]), 1)
    }
  })

  it("keeps tumbling a ring dragged straight up past its rim: no wall", () => {
    // One long drag up from the centre, in a finger's small moves: every
    // stretch of it turns the ring, inside the ball and out past its rim,
    // and as far for each stretch past the rim as for the one before.
    const turned: Array<number> = []
    for (let y = 0; y < 3; y += 0.25) {
      let q: Quat = IDENTITY
      for (let s = 0; s < 25; s++) q = multiply(dragTurn([0, y + s * 0.01], [0, y + (s + 1) * 0.01]), q)
      turned.push(angleOf(q))
      close(axisOf(q), [-1, 0, 0])
    }
    for (const angle of turned) expect(angle).toBeGreaterThan(0.24)
    const past = turned.slice(5)
    for (const angle of past) expect(angle).toBeCloseTo(0.25 * RADIAL_MAX, 6)
    // About a quarter-turn per ball radius at the centre, a plain arcball's.
    expect(angleOf(dragTurn([0, 0], [0, 0.5]))).toBeCloseTo(Math.asin(0.5), 2)
  })

  it("turns a head-on ring about the view axis, the way it's pushed, for a drag along its top rim", () => {
    close(ringAxis(HEAD_ON), [0, 0, 1])
    // Left to right across the top: clockwise as the viewer sees it, a turn
    // about −z, like pushing the top of a wheel.
    // (The chord dips toward the centre and back out, which leaves a hair of
    // tumble, hence four places.)
    const right = dragTurn([-0.5, 1.05], [0.5, 1.05])
    close(axisOf(right), [0, 0, -1], 4)
    // As far round as the finger went round the centre.
    expect(angleOf(right)).toBeCloseTo(2 * Math.atan2(0.5, 1.05), 3)
    // Right to left: the other way.
    close(axisOf(dragTurn([0.5, 1.05], [-0.5, 1.05])), [0, 0, 1], 4)
    // Along the bottom, left to right, is anticlockwise.
    close(axisOf(dragTurn([-0.5, -1.05], [0.5, -1.05])), [0, 0, 1], 4)
    // The ring's axis still points at the viewer: it turned like a wheel.
    close(ringAxis(multiply(right, HEAD_ON)), [0, 0, 1], 4)
  })

  it("tumbles the ring over and over for repeated drags up, never stopping at a pole", () => {
    let q: Quat = IDENTITY
    let total = 0
    for (let i = 0; i < 40; i++) {
      const step = dragTurn([0, -0.4], [0, 0.4])
      expect(angleOf(step)).toBeGreaterThan(0.8)
      close(axisOf(step), [-1, 0, 0])
      q = multiply(step, q)
      total += angleOf(step)
    }
    // Over five full turns, and each drag turned it as far as the last.
    expect(total).toBeGreaterThan(10 * Math.PI)
    // The ring's axis keeps going round, through both poles: no clamp.
    const seen = new Set<string>()
    let p: Quat = IDENTITY
    for (let i = 0; i < 16; i++) {
      p = multiply(dragTurn([0, -0.2], [0, 0.2]), p)
      seen.add(Math.sign(Math.round(ringAxis(p)[1] * 10)).toString())
    }
    expect(seen).toEqual(new Set(["1", "-1", "0"]))
  })

  it("does nothing for no movement", () => {
    expect(dragTurn([0.2, 0.2], [0.2, 0.2])).toEqual(IDENTITY)
  })
})

describe("spinStep", () => {
  it("spins endlessly about the ring's own axis: it never comes to a stop", () => {
    let state = { q: HEAD_ON, velocity: [0, 0, 0] as Vec3 }
    let turned = 0
    for (let frame = 0; frame < 60 * 600; frame++) {
      const next = spinStep(state.q, state.velocity, 1 / 60, 0.15, 1.4)
      turned += angleOf(multiply(next.q, [-state.q[0], -state.q[1], -state.q[2], state.q[3]]))
      state = next
    }
    // Ten minutes at 0.15 rad/s: 90 radians, and still going at full speed.
    expect(turned).toBeCloseTo(90, 0)
    expect(Math.hypot(...state.velocity)).toBeCloseTo(0.15, 6)
    // About its own axis, so a head-on ring stays head on.
    close(ringAxis(state.q), [0, 0, 1])
  })

  it("keeps a throw's spin, then settles back into the endless spin", () => {
    const thrown: Vec3 = [3, 0, 0]
    const first = spinStep(HEAD_ON, thrown, 1 / 60, 0.15, 1.4)
    expect(Math.hypot(...first.velocity)).toBeGreaterThan(2.9)
    let state = first
    for (let frame = 0; frame < 60 * 20; frame++) state = spinStep(state.q, state.velocity, 1 / 60, 0.15, 1.4)
    const axis = ringAxis(state.q)
    close(state.velocity, [axis[0] * 0.15, axis[1] * 0.15, axis[2] * 0.15], 3)
  })

  it("holds still with the spin off (reduced motion) once a throw dies away", () => {
    let state = spinStep(HEAD_ON, [0, 0, 0], 1 / 60, 0, 1.4)
    expect(state.q).toEqual(HEAD_ON)
    expect(state.velocity).toEqual([0, 0, 0])
    state = { q: HEAD_ON, velocity: [1, 0, 0] }
    for (let frame = 0; frame < 60 * 30; frame++) state = spinStep(state.q, state.velocity, 1 / 60, 0, 1.4)
    expect(state.velocity).toEqual([0, 0, 0])
  })
})
