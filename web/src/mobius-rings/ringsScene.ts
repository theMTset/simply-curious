import { resizeCanvas, touchViewport } from "#domain/canvasSize"
// The Twisted Polygon Rings in Three.js: the drawing half of
// reference/blind-test-landing/public/mobius.html (deleted in phase 6; see git history), ported line for line. It
// loads in its own chunk (see RenderRings), so three.js never reaches the
// entry chunk.
//
// `startRings` draws on a canvas the view owns and returns a handle that
// takes new state and lets everything go. The browser pieces it uses come in
// as a `RingsHost`, so a test can run it without WebGL.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  ColorManagement,
  DirectionalLight,
  HemisphereLight,
  Line,
  LineBasicMaterial,
  LineSegments,
  LinearSRGBColorSpace,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  FrontSide,
  DoubleSide,
  Group,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  Vector3,
  WebGLRenderer
} from "three"
import { DOLLY_MS, siteEase } from "#domain/hexagramStar"
// Temporary palette preview for Matt (2026-12-16); remove after he picks.
import { currentFaces, strictFaceHsl, watchFaces } from "#preview/palettePreview"
import { dragTurn, fromAxisAngle, multiply, normalizeQuat, type Quat, spinStep, toRotationVector, type Vec3 } from "./turn.ts"

// What the scene draws, from the component's Model.
export interface RingsState {
  readonly n: number
  readonly k: number
  readonly circle: boolean
  // The circle's rational twist in degrees, and its irrational one (0 for none).
  readonly deg: number
  readonly golden: number
  readonly cut: boolean
  // The endless spin about the ring's own axis.
  readonly autoRotate: boolean
  readonly reduceMotion: boolean
  // Bumped by "Reset view".
  readonly resetView: number
  // Full screen: it takes drags, pinches, the wheel and keys. Inline it's
  // display only, so the page scrolls past it untouched.
  readonly interactive: boolean
  // No frames at all (the inline ring while the full-screen one shows).
  readonly paused: boolean
}

// What the scene tells the component: a double tap (or double click) on the
// ring, which splits or rejoins it.
export type RingsEvent = "DoubleTap"

export interface RingsHandle {
  readonly update: (state: RingsState) => void
  readonly dispose: () => void
}

// The renderer calls the scene makes. WebGLRenderer has them all.
export interface RingsRenderer {
  setPixelRatio(ratio: number): void
  setSize(width: number, height: number, updateStyle?: boolean): void
  render(scene: Scene, camera: PerspectiveCamera): void
  dispose(): void
  forceContextLoss(): void
}

export interface RingsHost {
  // Milliseconds, as performance.now().
  readonly now: () => number
  // Throws when the browser can't give a WebGL context.
  readonly createRenderer: (canvas: HTMLCanvasElement) => RingsRenderer
  readonly requestFrame: (f: () => void) => number
  readonly cancelFrame: (id: number) => void
  readonly pixelRatio: () => number
  // Each calls back with the size, or whether the canvas is on screen, and
  // returns a function that stops watching.
  readonly observeSize: (node: Element, f: (width: number, height: number) => void) => () => void
  readonly observeVisible: (node: Element, f: (visible: boolean) => void) => () => void
}

export const browserHost: RingsHost = {
  now: () => performance.now(),
  createRenderer: (canvas) => {
    const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
    // Colors as three.js r147 showed them, which the original was tuned for.
    renderer.outputColorSpace = LinearSRGBColorSpace
    return renderer
  },
  requestFrame: (f) => requestAnimationFrame(f),
  cancelFrame: (id) => cancelAnimationFrame(id),
  pixelRatio: () => Math.min(devicePixelRatio || 1, 2),
  observeSize: (node, f) => {
    const observer = new ResizeObserver(() => f(node.clientWidth, node.clientHeight))
    observer.observe(node)
    return () => observer.disconnect()
  },
  observeVisible: (node, f) => {
    if (typeof IntersectionObserver === "undefined") return () => {}
    const observer = new IntersectionObserver((entries) => f(entries.some((e) => e.isIntersecting)))
    observer.observe(node)
    return () => observer.disconnect()
  }
}

const TAU = Math.PI * 2, R = 1.6, r = 0.62, SEG = 300, CIRC_N = 64
const PHI = (1 + Math.sqrt(5)) / 2, TINY = 360 / (PHI * 100)
// Light intensities as r147 scaled them.
const LEGACY_LIGHT = Math.PI
// The site's palette, readable on the plate in both themes: faces run round
// the colour wheel from gold, softly (not neon), so one face can still be
// followed round the twist; the trace is gold, the edges a warm grey.
const GOLD_HUE = .11
const TRACE = 0xb08a2e
const EDGE = 0x7d7566
const CUT_FACE = [.93, .9, .84] as const
const gcd = (a: number, b: number): number => {
  a = Math.abs(a)
  b = Math.abs(b)
  while (b) [a, b] = [b, a % b]
  return a
}

// One frame of the gold line: how far it has run (`p`), how many of its
// `total` points to draw, and where the dot sits. A line that never closes
// starts over once drawn. With reduced motion the whole line shows at once
// and holds still (the old page drew no line at all for an irrational twist).
export const traceStep = (p: number, total: number, speed: number, loops: boolean, reduce: boolean) => {
  if (reduce) return { p: total, drawn: total, dot: total - 1 }
  let next = p + speed
  let drawn = Math.min(Math.floor(next), total)
  if (next >= total) {
    if (!loops) {
      next = 0
      drawn = 0
    } else drawn = total
  }
  const index = Math.floor(next) % total
  return { p: next, drawn, dot: loops || drawn < total ? Math.min(index, total - 1) : total - 1 }
}

// A face's colour as [hue, saturation, lightness] (the "soft" faces): `x`,
// the face's place round the ring (0 to 1), runs round the colour wheel from
// gold.
export const softFaceHsl = (x: number): readonly [number, number, number] => [(((GOLD_HUE + x) % 1) + 1) % 1, .34, .4]

// The circle (n = ∞) as the limit of the faces: where a point sits round the
// cross-section, 0 to 1, from its angle there (`theta`, which includes the
// twist so far). An n-sided ring with one face colours each face by this,
// a step at a time (face j at (j + t) / n along the ring, which is its angle
// over a full turn); the circle has it smoothly. Measured in the ring's own
// frame, it meets itself where the ring's ends join, whatever the twist.
export const circleShade = (theta: number): number => {
  const x = (theta / TAU) % 1
  return x < 0 ? x + 1 : x
}

// Keys that turn and zoom the ring while the canvas has focus.
const KEY_TURN = Math.PI / 24
const KEY_ZOOM = 1.12
// The endless spin, in radians a second (about 40 seconds a turn), and how
// long a throw takes to settle back into it.
export const SPIN = 0.15
const SETTLE = 1.4
// Zoom limits, as multiples of the framing distance.
const ZOOM_MIN = 0.4, ZOOM_MAX = 2.4
// Full screen, the ring comes in from this much further away.
const DOLLY_FROM = 1.7
// A press that moves less than this (px) is a tap, not a turn; two taps
// this close in space (px), the second pressed within DOUBLE_MS of the
// first letting go (as Android counts it, so a slow frame between the taps
// doesn't make a quick double tap two single ones), are a double tap.
const TAP_SLOP = 6, DOUBLE_MS = 300, DOUBLE_PX = 40
const FOV = 40

// The first view: the ring nearly head on (its axis tilted 84° from the
// screen toward the viewer) and turned 40° about its own axis, so with four
// sides and three quarter-turns (initialRings) its light teal and gold faces
// face the viewer and it reads as the Simply Curious ring mark
// (public/logo/sc-logo-mark-thick.svg): an outer loop and an inner one,
// joined. Chosen by rendering every 2 to 7 sided ring at several angles
// against the logo (2026-12-18); see web/AGENTS.md.
export const LOGO_TILT = (84 * Math.PI) / 180
export const LOGO_TURN = (40 * Math.PI) / 180
export const LOGO_VIEW: Quat = normalizeQuat(
  multiply(fromAxisAngle([1, 0, 0], LOGO_TILT), fromAxisAngle([0, 1, 0], LOGO_TURN))
)

// How far the camera stands so the whole ring (and a margin) fits the
// canvas, whichever way it's turned: its outer radius over the narrower
// half-angle of view.
export const fitDistance = (aspect: number): number => {
  const half = Math.tan((FOV / 2) * Math.PI / 180) * Math.min(1, aspect)
  return ((R + r) * 1.18) / half
}

export const startRings = (
  canvas: HTMLCanvasElement,
  initial: RingsState,
  host: RingsHost,
  report: (event: RingsEvent) => void = () => {},
  // The view "Reset view" goes back to (a test or a harness may pick another).
  home: Quat = LOGO_VIEW
): RingsHandle => {
  ColorManagement.enabled = false
  const renderer = host.createRenderer(canvas)
  let state = initial
  const st = { ex: 0, tw: 0, tgt: 0, p: 0 }

  renderer.setPixelRatio(host.pixelRatio())
  const scene = new Scene()
  // The camera stays on the z axis looking at the centre; the ring turns in
  // front of it (`view`) and moves across the screen (`ring.position`).
  const camera = new PerspectiveCamera(FOV, 1, .1, 100)
  const ring = new Group()
  scene.add(ring)
  const hemi = new HemisphereLight(0xfff8ec, 0x2d4a3e, .75 * LEGACY_LIGHT)
  scene.add(hemi)
  const key = new DirectionalLight(0xffffff, .9 * LEGACY_LIGHT)
  key.position.set(3, 5, 4)
  scene.add(key)
  const rim = new DirectionalLight(0xe6d3a0, .45 * LEGACY_LIGHT)
  rim.position.set(-4, -2, -3)
  scene.add(rim)

  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .05, side: FrontSide })
  const mesh = new Mesh(new BufferGeometry(), mat)
  ring.add(mesh)
  const edgeMat = new LineBasicMaterial({ color: EDGE, transparent: true, opacity: .4 })
  const edges = new LineSegments(new BufferGeometry(), edgeMat)
  ring.add(edges)
  const traceMat = new LineBasicMaterial({ color: TRACE })
  const trace = new Line(new BufferGeometry(), traceMat)
  ring.add(trace)
  const dotMat = new MeshBasicMaterial({ color: TRACE })
  const dot = new Mesh(new SphereGeometry(.055, 16, 12), dotMat)
  ring.add(dot)

  const pt = (u: number, th: number, rad: number, o: Float32Array, i: number) => {
    const c = Math.cos(th)
    o[i] = (R + rad * c) * Math.cos(u)
    o[i + 1] = rad * Math.sin(th)
    o[i + 2] = (R + rad * c) * Math.sin(u)
  }
  const nrm = (u: number, th: number, o: Float32Array, i: number) => {
    const c = Math.cos(th)
    o[i] = c * Math.cos(u)
    o[i + 1] = Math.sin(th)
    o[i + 2] = c * Math.sin(u)
  }
  const col = new Color()
  // Temporary palette preview for Matt (2026-12-16); remove after he picks.
  // (Restore: `const faceTint = (x: number) => col.setHSL((GOLD_HUE + x) % 1, .34, .4)`.)
  let faces = currentFaces()
  const faceTint = (x: number, g: number) =>
    faces === "strict" ? col.setHSL(...strictFaceHsl(x, g)) : col.setHSL(...softFaceHsl(x))

  const cutMat = new MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .05, side: DoubleSide })
  const cutMesh = new Mesh(new BufferGeometry(), cutMat)
  cutMesh.visible = false
  ring.add(cutMesh)

  // A geometry with position, normal and color for `count` vertices, reused
  // while the count stays the same.
  const sized = (target: Mesh, count: number) => {
    let geo = target.geometry as BufferGeometry
    if (!geo.attributes.position || geo.attributes.position.count !== count) {
      geo.dispose()
      geo = new BufferGeometry()
      for (const a of ["position", "normal", "color"]) geo.setAttribute(a, new BufferAttribute(new Float32Array(count * 3), 3))
      target.geometry = geo
    }
    return geo
  }
  const arrays = (geo: BufferGeometry) => ({
    P: geo.attributes.position!.array as Float32Array,
    N: geo.attributes.normal!.array as Float32Array,
    C: geo.attributes.color!.array as Float32Array
  })
  const finish = (geo: BufferGeometry) => {
    geo.attributes.position!.needsUpdate = geo.attributes.normal!.needsUpdate = geo.attributes.color!.needsUpdate = true
    geo.computeBoundingSphere()
  }

  const faceColor = (j: number, t: number, n: number, k: number, g: number, L: number) => {
    const c = j % g
    let m = 0
    while (m < L && ((c + m * k) % n) !== j) m++
    faceTint(g === 1 ? (m + t) / L : c / g, g)
  }

  const buildCut = () => {
    const n = state.n, k = state.k, tw = st.tw, g = gcd(n, k) || n, L = n / g, ex = st.ex, A = TAU / n
    const hm = r * Math.cos(Math.PI / n)
    const e = ex * r * .55, sc = 1 - .18 * ex
    const geo = sized(cutMesh, n * SEG * 24)
    const { P, N, C } = arrays(geo)
    let v = 0
    // One kite-shaped piece around each corner j: center, middle of the
    // previous face, the corner, middle of the next face.
    const kite = (j: number, ph: number) => {
      const a = j * A + ph, aP = a - A / 2, aN = a + A / 2
      const pts = [[0, 0], [hm * Math.cos(aP), hm * Math.sin(aP)], [r * Math.cos(a), r * Math.sin(a)], [
        hm * Math.cos(aN),
        hm * Math.sin(aN)
      ]] as const
      const cx = (pts[0][0] + pts[1][0] + pts[2][0] + pts[3][0]) / 4, cy = (pts[0][1] + pts[1][1] + pts[2][1] + pts[3][1]) / 4
      const out = pts.map(([x, y]) => [cx + sc * (x - cx) + e * Math.cos(a), cy + sc * (y - cy) + e * Math.sin(a)] as const)
      return { out, a, aP, aN }
    }
    const put = (u: number, x: number, y: number, nx: number, ny: number, cr: number, cg: number, cb: number) => {
      const i = v * 3
      P[i] = (R + x) * Math.cos(u)
      P[i + 1] = y
      P[i + 2] = (R + x) * Math.sin(u)
      N[i] = nx * Math.cos(u)
      N[i + 1] = ny
      N[i + 2] = nx * Math.sin(u)
      C[i] = cr
      C[i + 1] = cg
      C[i + 2] = cb
      v++
    }
    type Kite = ReturnType<typeof kite>
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < SEG; i++) {
        const us = [i / SEG * TAU, (i + 1) / SEG * TAU] as const
        const ks = [kite(j, tw * i / SEG), kite(j, tw * (i + 1) / SEG)] as const
        // Sides: from, to, normal angle, outer face or not, the face.
        const sides: ReadonlyArray<readonly [number, number, (q: Kite) => number, boolean, number]> = [
          [0, 1, (q) => q.aP - Math.PI / 2, false, 0],
          [1, 2, (q) => q.aP, true, (j - 1 + n) % n],
          [2, 3, (q) => q.aN, true, j],
          [3, 0, (q) => q.aN + Math.PI / 2, false, 0]
        ]
        for (const [f, to, na, outer, face] of sides) {
          const cols = [0, 1].map((ui) => {
            if (!outer) return CUT_FACE
            faceColor(face, (i + ui) / SEG, n, k, g, L)
            return [col.r, col.g, col.b] as const
          })
          for (const [ui, b] of [[0, 0], [0, 1], [1, 0], [0, 1], [1, 1], [1, 0]] as const) {
            const q = ks[ui], p2 = q.out[b ? to : f]!, ang = na(q), off = outer ? .01 : 0
            const c = cols[ui]!
            put(us[ui], p2[0] + off * Math.cos(ang), p2[1] + off * Math.sin(ang), Math.cos(ang), Math.sin(ang), c[0], c[1], c[2])
          }
        }
      }
    }
    finish(geo)
  }

  const buildRing = () => {
    const smooth = state.circle, n = smooth ? CIRC_N : state.n, k = state.k, tw = st.tw
    const g = smooth ? 1 : gcd(n, k) || n, L = n / g
    const geo = sized(mesh, n * SEG * 6)
    const { P, N, C } = arrays(geo)
    let v = 0
    for (let j = 0; j < n; j++) {
      const c = j % g
      let m = 0
      while (m < L && ((c + m * k) % n) !== j) m++
      for (let i = 0; i < SEG; i++) {
        const us = [i / SEG * TAU, (i + 1) / SEG * TAU] as const, ph = [tw * i / SEG, tw * (i + 1) / SEG] as const
        // Quad corners A(u0,a) B(u1,a) C(u0,b) D(u1,b); triangles A,C,B and C,D,B.
        for (const [ui, bi] of [[0, 0], [0, 1], [1, 0], [0, 1], [1, 1], [1, 0]] as const) {
          const th = (j + bi) * TAU / n + ph[ui]
          if (n === 2 || !smooth) {
            // A flat face: vertices on the polygon's corners, the normal at the face's middle.
            pt(us[ui], th, r, P, v * 3)
            nrm(us[ui], (j + .5) * TAU / n + ph[ui], N, v * 3)
          } else {
            pt(us[ui], th, r, P, v * 3)
            nrm(us[ui], th, N, v * 3)
          }
          const t = (i + ui) / SEG
          // The circle: a smooth gradient round the cross-section, in the
          // faces' own colours (one face's, for the strict preview).
          if (smooth) faceTint(circleShade(th), 1)
          else faceTint(g === 1 ? (m + t) / L : c / g, g)
          C[v * 3] = col.r
          C[v * 3 + 1] = col.g
          C[v * 3 + 2] = col.b
          v++
        }
      }
    }
    finish(geo)
    // The edges along each corner.
    if (smooth) {
      edges.visible = false
      return
    }
    edges.visible = true
    const E = new Float32Array(n * SEG * 6)
    let e = 0
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < SEG; i++) {
        for (const s of [i, i + 1]) {
          pt(s / SEG * TAU, j * TAU / n + tw * s / SEG, r * 1.004, E, e)
          e += 3
        }
      }
    }
    edges.geometry.dispose()
    edges.geometry = new BufferGeometry()
    edges.geometry.setAttribute("position", new BufferAttribute(E, 3))
  }

  const build = () => {
    if (st.ex > 0 && !state.circle) {
      mesh.visible = edges.visible = false
      cutMesh.visible = true
      buildCut()
    } else {
      cutMesh.visible = false
      mesh.visible = true
      buildRing()
    }
  }

  let traceTotal = 0, tracePer = 240, traceLoops = true
  const buildTrace = () => {
    let laps: number, rad: number, off: number, per: number
    if (state.circle) {
      per = 120
      rad = r * 1.02
      off = 0
      if (state.golden) {
        laps = 300
        traceLoops = false
      } else {
        laps = 360 / gcd(Math.round(state.deg), 360)
        traceLoops = true
      }
    } else {
      const g = gcd(state.n, state.k) || state.n
      per = 240
      laps = state.n / g
      rad = r * Math.cos(Math.PI / state.n) + .018
      off = .5 * TAU / state.n
      traceLoops = true
    }
    const tw = st.tgt, cnt = laps * per + 1, A = new Float32Array(cnt * 3)
    for (let s = 0; s < cnt; s++) {
      const u = s / per * TAU
      pt(u, off + tw * u / TAU, rad, A, s * 3)
    }
    trace.geometry.dispose()
    trace.geometry = new BufferGeometry()
    trace.geometry.setAttribute("position", new BufferAttribute(A, 3))
    traceTotal = cnt
    tracePer = per
    st.p = 0
    trace.geometry.setDrawRange(0, 0)
  }

  const twistTarget = () => state.circle ? (state.golden || state.deg) / 360 * TAU : state.k * TAU / state.n

  // ---- The view: the ring's turn, the camera's distance, the pan ----
  let view: Quat = home
  let velocity: Vec3 = [0, 0, 0] // radians a second, a rotation vector in view space
  let zoom = 1
  let width = 1, height = 1
  const fit = () => fitDistance(width / height)
  // Full screen, the camera moves in from further away (`dolly`), with the
  // opening animation's curve and time.
  let dolly: { from: number; start: number } | null = null
  const startDolly = () => {
    dolly = state.reduceMotion ? null : { from: DOLLY_FROM, start: host.now() }
  }
  const distance = () => {
    if (dolly === null) return fit() * zoom
    const t = Math.min(1, (host.now() - dolly.start) / DOLLY_MS)
    if (t >= 1) dolly = null
    return fit() * zoom * (dolly === null ? 1 : dolly.from + (1 - dolly.from) * siteEase(t))
  }
  const applyView = () => {
    ring.quaternion.set(view[0], view[1], view[2], view[3])
    camera.position.set(0, 0, distance())
  }
  const resetView = () => {
    view = home
    velocity = [0, 0, 0]
    zoom = 1
    ring.position.set(0, 0, 0)
  }
  const turnBy = (q: Quat) => {
    view = normalizeQuat(multiply(q, view))
  }
  const zoomBy = (factor: number) => {
    zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom * factor))
  }
  // A move of (dx, dy) pixels on the canvas moves the ring as far in the
  // plane of its centre.
  const panBy = (dx: number, dy: number) => {
    const perPixel = (2 * distance() * Math.tan((FOV / 2) * Math.PI / 180)) / height
    ring.position.x += dx * perPixel
    ring.position.y -= dy * perPixel
  }

  // The virtual ball: the ring's size on screen, round its centre there.
  const centre = new Vector3()
  const ball = () => {
    const rect = canvas.getBoundingClientRect()
    centre.copy(ring.position).project(camera)
    const radius = Math.max(60, ((R + r) / (distance() * Math.tan((FOV / 2) * Math.PI / 180))) * (height / 2))
    return {
      x: rect.left + (centre.x + 1) / 2 * rect.width,
      y: rect.top + (1 - centre.y) / 2 * rect.height,
      radius
    }
  }

  // ---- Hands on it: one finger or the mouse turns it, two fingers (or the
  // right button) move it and pinch to zoom, a double tap splits it ----
  const pointers = new Map<number, { x: number; y: number }>()
  let press:
    | { id: number; x: number; y: number; at: { x: number; y: number }; moved: boolean; pan: boolean; down: number }
    | null = null
  let lastMove = 0
  let lastTap: { x: number; y: number; t: number } | null = null
  let pinch: { d: number; x: number; y: number } | null = null
  const pair = () => {
    const [a, b] = [...pointers.values()]
    return { d: Math.hypot(a!.x - b!.x, a!.y - b!.y), x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 }
  }
  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType === "mouse" && event.button !== 0 && event.button !== 2) return
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    canvas.setPointerCapture?.(event.pointerId)
    velocity = [0, 0, 0]
    if (pointers.size === 1) {
      const at = { x: event.clientX, y: event.clientY }
      press = { id: event.pointerId, ...at, at, moved: false, pan: event.button === 2, down: host.now() }
    } else {
      // A second finger: no tap, no turn; move and pinch from here.
      press = null
      lastTap = null
      pinch = pair()
    }
  }
  const onPointerMove = (event: PointerEvent) => {
    if (!pointers.has(event.pointerId)) return
    const now = { x: event.clientX, y: event.clientY }
    pointers.set(event.pointerId, now)
    if (pointers.size >= 2 && pinch !== null) {
      const next = pair()
      if (next.d > 0 && pinch.d > 0) zoomBy(pinch.d / next.d)
      panBy(next.x - pinch.x, next.y - pinch.y)
      pinch = next
      return
    }
    if (press === null || press.id !== event.pointerId) return
    if (!press.moved) {
      if (Math.hypot(now.x - press.x, now.y - press.y) < TAP_SLOP) return
      press.moved = true
    }
    // From where it last moved the ring (at first, where it went down, so
    // the slop isn't lost) to where it is.
    const from = press.at
    press.at = now
    if (press.pan) {
      panBy(now.x - from.x, now.y - from.y)
      return
    }
    const b = ball()
    const q = dragTurn(
      [(from.x - b.x) / b.radius, (b.y - from.y) / b.radius],
      [(now.x - b.x) / b.radius, (b.y - now.y) / b.radius]
    )
    turnBy(q)
    // The release throws at the speed of the last moves.
    const t = host.now()
    const dt = Math.max((t - lastMove) / 1000, 1 / 240)
    const v = toRotationVector(q)
    velocity = state.reduceMotion ? [0, 0, 0] : [
      velocity[0] * .5 + v[0] / dt * .5,
      velocity[1] * .5 + v[1] / dt * .5,
      velocity[2] * .5 + v[2] / dt * .5
    ]
    lastMove = t
  }
  const onPointerUp = (event: PointerEvent) => {
    if (!pointers.delete(event.pointerId)) return
    if (pointers.size < 2) pinch = null
    if (press !== null && press.id === event.pointerId) {
      const t = host.now()
      if (!press.moved && event.type === "pointerup") {
        // A tap; two of them, close together, are a double tap.
        if (lastTap !== null && press.down - lastTap.t < DOUBLE_MS && Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) < DOUBLE_PX) {
          lastTap = null
          report("DoubleTap")
        } else lastTap = { x: event.clientX, y: event.clientY, t }
      } else lastTap = null
      // A pause before letting go means no throw.
      if (!press.moved || press.pan || t - lastMove > 80) velocity = [0, 0, 0]
      press = null
    }
  }
  const onWheel = (event: WheelEvent) => {
    event.preventDefault()
    const lines = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1
    zoomBy(Math.exp(event.deltaY * lines * .0015))
  }
  const onContextMenu = (event: Event) => event.preventDefault()
  // Arrow keys turn the ring and + and − zoom, as dragging and pinching do.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const turns: Record<string, Vec3> = {
      ArrowLeft: [0, -1, 0],
      ArrowRight: [0, 1, 0],
      ArrowUp: [-1, 0, 0],
      ArrowDown: [1, 0, 0]
    }
    const axis = turns[event.key]
    if (axis !== undefined) turnBy(fromAxisAngle(axis, KEY_TURN))
    else if (event.key === "+" || event.key === "=") zoomBy(1 / KEY_ZOOM)
    else if (event.key === "-" || event.key === "_") zoomBy(KEY_ZOOM)
    else return
    event.preventDefault()
    velocity = [0, 0, 0]
  }
  const handlers: ReadonlyArray<readonly [string, (event: never) => void, AddEventListenerOptions?]> = [
    ["pointerdown", onPointerDown],
    ["pointermove", onPointerMove],
    ["pointerup", onPointerUp],
    ["pointercancel", onPointerUp],
    ["wheel", onWheel, { passive: false }],
    ["contextmenu", onContextMenu],
    ["keydown", onKeyDown]
  ]
  // Inline, none of these are attached: the page scrolls past the ring.
  let listening = false
  const listen = (on: boolean) => {
    if (on === listening) return
    listening = on
    for (const [type, f, options] of handlers) {
      if (on) canvas.addEventListener(type, f as EventListener, options)
      else canvas.removeEventListener(type, f as EventListener)
    }
    if (!on) {
      pointers.clear()
      press = null
      pinch = null
      lastTap = null
    }
  }

  const stopSize = host.observeSize(canvas, (w, h) => {
    if (!resizeCanvas(width, height, w, h, touchViewport())) return
    width = w
    height = h
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  })

  const tmp = new Vector3()
  let last: number | null = null
  const loop = () => {
    frame = null
    const now = host.now()
    const dt = last === null ? 0 : Math.min(Math.max((now - last) / 1000, 0), .1)
    last = now
    const reduce = state.reduceMotion
    // The endless spin, and a throw settling back into it; still while a
    // finger is on the ring.
    if (press === null && pinch === null) {
      const step = spinStep(view, velocity, dt, state.autoRotate && !reduce ? SPIN : 0, SETTLE)
      view = step.q
      velocity = step.velocity
    }
    applyView()
    const cutTarget = state.cut && !state.circle ? 1 : 0
    const d = st.tgt - st.tw
    let dirty = false
    if (Math.abs(d) > 1e-4) {
      st.tw = reduce ? st.tgt : st.tw + d * .12
      if (Math.abs(st.tgt - st.tw) < 1e-4) st.tw = st.tgt
      dirty = true
    }
    const de = cutTarget - st.ex
    if (Math.abs(de) > 1e-4) {
      st.ex = reduce ? st.ex + de : st.ex + de * .07
      if (Math.abs(cutTarget - st.ex) < .002) st.ex = cutTarget
      dirty = true
    }
    if (dirty) build()
    if (dirty || st.ex > 0) trace.visible = dot.visible = false
    else {
      trace.visible = dot.visible = true
      const speed = state.circle ? (state.golden === TINY ? 9 : state.golden ? 6 : 4) : tracePer / 150
      const step = traceStep(st.p, traceTotal, speed, traceLoops, reduce)
      st.p = step.p
      trace.geometry.setDrawRange(0, step.drawn)
      const pos = trace.geometry.attributes.position
      if (pos) {
        tmp.fromBufferAttribute(pos as BufferAttribute, step.dot)
        dot.position.copy(tmp)
      }
    }
    renderer.render(scene, camera)
    schedule()
  }

  // Frames run only while the canvas is on screen and not paused.
  let frame: number | null = null
  let visible = true
  let disposed = false
  const schedule = () => {
    if (frame === null && visible && !disposed && !state.paused) frame = host.requestFrame(loop)
  }
  const pause = () => {
    if (frame !== null) host.cancelFrame(frame)
    frame = null
    last = null
  }
  const stopVisible = host.observeVisible(canvas, (v) => {
    visible = v
    if (v) schedule()
    else pause()
  })

  // As the old page's apply(): the first state shows at once, later ones
  // twist toward their target.
  const apply = (animate: boolean) => {
    st.tgt = twistTarget()
    if (!animate) st.tw = st.tgt
    build()
    buildTrace()
  }
  apply(false)
  listen(state.interactive)
  if (state.interactive) startDolly()
  schedule()
  // Temporary palette preview for Matt (2026-12-16); remove after he picks.
  const stopFaces = watchFaces((next) => {
    faces = next
    build()
  })

  return {
    update: (next) => {
      const prev = state
      state = next
      if (next.resetView !== prev.resetView) resetView()
      if (next.interactive !== prev.interactive) {
        listen(next.interactive)
        if (next.interactive) startDolly()
      }
      if (next.reduceMotion) {
        velocity = [0, 0, 0]
        dolly = null
      }
      if (
        next.n !== prev.n || next.circle !== prev.circle || next.k !== prev.k || next.deg !== prev.deg ||
        next.golden !== prev.golden
      ) {
        // A new shape rebuilds at once; a new twist on the same shape only
        // moves the target, and the frames twist toward it.
        if (next.n !== prev.n || next.circle !== prev.circle) apply(true)
        else {
          st.tgt = twistTarget()
          buildTrace()
        }
      }
      if (next.paused) pause()
      else schedule()
    },
    dispose: () => {
      disposed = true
      pause()
      stopSize()
      stopVisible()
      stopFaces() // Temporary palette preview for Matt (2026-12-16); remove after he picks.
      listen(false)
      for (const object of [mesh, edges, trace, dot, cutMesh]) object.geometry.dispose()
      for (const material of [mat, edgeMat, traceMat, dotMat, cutMat]) material.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }
}
