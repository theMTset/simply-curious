// Turning the ring by hand, and its endless spin: pure quaternion maths,
// with no three.js, so the tests can check it.
//
// Dragging is direct manipulation, after Shoemake's arcball: the screen is
// wrapped round a virtual ball the size of the ring, and for small moves the
// point of the ring under the finger follows the finger. Inside the ball the
// ring tumbles toward the drag; toward its edge and beyond (the rim of a ring
// seen head on) a drag along the rim turns it round the view axis like a
// wheel, the way it's pushed. Unlike a plain arcball, a drag out past the
// rim keeps tumbling it (a plain arcball pins every point outside the ball to
// the rim, so a long drag up stops turning there: a wall). Each move turns
// the ring from where it is, so nothing clamps: drag up again and again, or
// on and on, and it tumbles over and over.
//
// After a drag the ring keeps the drag's spin and slowly settles back into
// the endless spin about its own axis (`spinStep`).

export type Vec3 = readonly [number, number, number]
// [x, y, z, w], unit length.
export type Quat = readonly [number, number, number, number]

export const IDENTITY: Quat = [0, 0, 0, 1]

const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const len = (a: Vec3) => Math.hypot(a[0], a[1], a[2])

export const normalizeQuat = (q: Quat): Quat => {
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]
}

// a then b: the rotation b ∘ a (b applied after a).
export const multiply = (b: Quat, a: Quat): Quat => [
  b[3] * a[0] + b[0] * a[3] + b[1] * a[2] - b[2] * a[1],
  b[3] * a[1] - b[0] * a[2] + b[1] * a[3] + b[2] * a[0],
  b[3] * a[2] + b[0] * a[1] - b[1] * a[0] + b[2] * a[3],
  b[3] * a[3] - b[0] * a[0] - b[1] * a[1] - b[2] * a[2]
]

export const fromAxisAngle = (axis: Vec3, angle: number): Quat => {
  const l = len(axis)
  if (l < 1e-12 || angle === 0) return IDENTITY
  const s = Math.sin(angle / 2) / l
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)]
}

// A rotation vector (axis × angle, in radians) as a quaternion.
export const fromRotationVector = (v: Vec3): Quat => fromAxisAngle(v, len(v))

// The quaternion's rotation vector: its axis scaled by its angle (−π to π).
export const toRotationVector = (q: Quat): Vec3 => {
  const w = q[3] < 0 ? -1 : 1
  const [x, y, z] = [q[0] * w, q[1] * w, q[2] * w]
  const s = Math.hypot(x, y, z)
  if (s < 1e-12) return [0, 0, 0]
  const angle = 2 * Math.atan2(s, q[3] * w)
  return [x / s * angle, y / s * angle, z / s * angle]
}

export const rotate = (q: Quat, v: Vec3): Vec3 => {
  const u: Vec3 = [q[0], q[1], q[2]]
  const uv = cross(u, v)
  const t: Vec3 = [2 * uv[0], 2 * uv[1], 2 * uv[2]]
  const c = cross(u, t)
  return [v[0] + q[3] * t[0] + c[0], v[1] + q[3] * t[1] + c[1], v[2] + q[3] * t[2] + c[2]]
}

// A point on the screen, in units of the ball's radius from its centre (x
// right, y up), on the ball: in front of it inside the ball, on its rim
// outside (z toward the viewer).
export const onBall = (x: number, y: number): Vec3 => {
  const d2 = x * x + y * y
  if (d2 <= 1) return [x, y, Math.sqrt(1 - d2)]
  const d = Math.sqrt(d2)
  return [x / d, y / d, 0]
}

// How fast a move straight out from the centre tumbles the ring, in radians
// per ball radius: the arcball's own speed (1 at the centre, quickening
// toward the rim), held at `RADIAL_MAX` from there on, past the rim too.
export const RADIAL_MAX = 2
const radialRate = (d2: number) => 1 / Math.sqrt(1 - Math.min(d2, 1 - 1 / (RADIAL_MAX * RADIAL_MAX)))

// The turn for a small move `m` with the finger at `p` (ball units), as a
// rotation vector. Across the radius (along the rim) it turns as the arcball
// does: about the view axis by d·|m| inside the ball (|m|/d outside, so the
// point under the finger keeps up), and tumbling by √(1−d²)·|m|. Along the
// radius it tumbles at `radialRate`.
const smallTurn = (p: readonly [number, number], m: readonly [number, number]): Vec3 => {
  const d2 = p[0] * p[0] + p[1] * p[1]
  const d = Math.sqrt(d2)
  const [ux, uy] = d < 1e-9 ? [0, 0] : [p[0] / d, p[1] / d]
  const along = m[0] * ux + m[1] * uy
  const radial: [number, number] = [ux * along, uy * along]
  const across: [number, number] = d < 1e-9 ? [m[0], m[1]] : [m[0] - radial[0], m[1] - radial[1]]
  const rate = radialRate(d2), front = Math.sqrt(Math.max(0, 1 - d2))
  const tumble: [number, number] = [radial[0] * rate + across[0] * front, radial[1] * rate + across[1] * front]
  const roll = (p[0] * m[1] - p[1] * m[0]) * (d2 < 1 ? 1 : 1 / d2)
  return [-tumble[1], tumble[0], roll]
}

// The turn for a drag from `from` to `to` (in ball units: the ball's radius
// is 1, x right, y up, from its centre), taken in short steps along the way.
export const dragTurn = (from: readonly [number, number], to: readonly [number, number]): Quat => {
  const dx = to[0] - from[0], dy = to[1] - from[1]
  const steps = Math.ceil(Math.hypot(dx, dy) / 0.02)
  let q: Quat = IDENTITY
  for (let i = 0; i < steps; i++) {
    const mid: [number, number] = [from[0] + dx * (i + .5) / steps, from[1] + dy * (i + .5) / steps]
    q = multiply(fromRotationVector(smallTurn(mid, [dx / steps, dy / steps])), q)
  }
  return normalizeQuat(q)
}

// The ring's own axis (the y axis it's drawn round), wherever it now points.
export const ringAxis = (q: Quat): Vec3 => rotate(q, [0, 1, 0])

// One frame of the turning: `velocity` is a rotation vector per second in
// view space. With no hand on it, the velocity eases toward the endless spin
// about the ring's own axis (`spin` radians a second; 0 when the spin is off
// or with reduced motion), with time constant `settle` seconds. A ring left
// alone never stops while `spin` isn't 0.
export const spinStep = (
  q: Quat,
  velocity: Vec3,
  dt: number,
  spin: number,
  settle: number
): { readonly q: Quat; readonly velocity: Vec3 } => {
  const axis = ringAxis(q)
  const target: Vec3 = [axis[0] * spin, axis[1] * spin, axis[2] * spin]
  const keep = Math.exp(-dt / settle)
  const v: Vec3 = [
    target[0] + (velocity[0] - target[0]) * keep,
    target[1] + (velocity[1] - target[1]) * keep,
    target[2] + (velocity[2] - target[2]) * keep
  ]
  const still = spin === 0 && len(v) < 1e-3
  const next = still ? q : normalizeQuat(multiply(fromRotationVector([v[0] * dt, v[1] * dt, v[2] * dt]), q))
  return { q: next, velocity: still ? [0, 0, 0] : v }
}
