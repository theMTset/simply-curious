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
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  Spherical,
  Vector3,
  WebGLRenderer
} from "three"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"

// What the scene draws, from the component's Model.
export interface RingsState {
  readonly n: number
  readonly k: number
  readonly circle: boolean
  // The circle's rational twist in degrees, and its irrational one (0 for none).
  readonly deg: number
  readonly golden: number
  readonly cut: boolean
  readonly autoRotate: boolean
  readonly reduceMotion: boolean
  // Bumped by "Reset view".
  readonly resetView: number
}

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
const gcd = (a: number, b: number): number => {
  a = Math.abs(a)
  b = Math.abs(b)
  while (b) [a, b] = [b, a % b]
  return a
}

// One frame of the pink line: how far it has run (`p`), how many of its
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

// Keys that turn and zoom the ring while the canvas has focus.
const KEY_TURN = Math.PI / 24
const KEY_ZOOM = 1.12

export const startRings = (canvas: HTMLCanvasElement, initial: RingsState, host: RingsHost): RingsHandle => {
  ColorManagement.enabled = false
  const renderer = host.createRenderer(canvas)
  let state = initial
  const st = { ex: 0, tw: 0, tgt: 0, p: 0 }

  renderer.setPixelRatio(host.pixelRatio())
  const scene = new Scene()
  const camera = new PerspectiveCamera(40, 1, .1, 100)
  const HOME = new Vector3(0, 3.4, 5.4)
  camera.position.copy(HOME)
  // The wheel zooms only while the ring has focus (after a click or Tab), so
  // scrolling the page past the ring keeps scrolling the page. Listening in
  // the capture phase, before the controls, lets it hold their handler back.
  const onWheel = (event: Event) => {
    if (canvas.ownerDocument.activeElement !== canvas) event.stopImmediatePropagation()
  }
  canvas.addEventListener("wheel", onWheel, { capture: true })
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.minDistance = 2.2
  controls.maxDistance = 14
  controls.autoRotate = state.autoRotate
  controls.autoRotateSpeed = 1.4
  const hemi = new HemisphereLight(0xcfeaff, 0x0a2540, .75 * LEGACY_LIGHT)
  scene.add(hemi)
  const key = new DirectionalLight(0xffffff, .9 * LEGACY_LIGHT)
  key.position.set(3, 5, 4)
  scene.add(key)
  const rim = new DirectionalLight(0x8fd3ff, .45 * LEGACY_LIGHT)
  rim.position.set(-4, -2, -3)
  scene.add(rim)

  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .05, side: FrontSide })
  const mesh = new Mesh(new BufferGeometry(), mat)
  scene.add(mesh)
  const edgeMat = new LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .45 })
  const edges = new LineSegments(new BufferGeometry(), edgeMat)
  scene.add(edges)
  const traceMat = new LineBasicMaterial({ color: 0xff5c8a })
  const trace = new Line(new BufferGeometry(), traceMat)
  scene.add(trace)
  const dotMat = new MeshBasicMaterial({ color: 0xff5c8a })
  const dot = new Mesh(new SphereGeometry(.055, 16, 12), dotMat)
  scene.add(dot)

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

  const cutMat = new MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .05, side: DoubleSide })
  const cutMesh = new Mesh(new BufferGeometry(), cutMat)
  cutMesh.visible = false
  scene.add(cutMesh)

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
    if (g === 1) col.setHSL(((m + t) / L) % 1, .78, .56)
    else col.setHSL((.55 + c / g) % 1, .72, .58)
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
            if (!outer) return [1, .86, .9] as const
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
          if (smooth) col.setHSL(.57, .55, .36 + .16 * Math.cos(TAU * (j / n) * 2))
          else if (g === 1) col.setHSL(((m + t) / L) % 1, .78, .56)
          else col.setHSL((.55 + c / g) % 1, .72, .58)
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

  const resetView = () => {
    camera.position.copy(HOME)
    controls.target.set(0, 0, 0)
    controls.update()
  }

  // Arrow keys turn the ring and + and − zoom, as dragging and scrolling do.
  const spherical = new Spherical()
  const offset = new Vector3()
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    offset.copy(camera.position).sub(controls.target)
    spherical.setFromVector3(offset)
    switch (event.key) {
      case "ArrowLeft":
        spherical.theta -= KEY_TURN
        break
      case "ArrowRight":
        spherical.theta += KEY_TURN
        break
      case "ArrowUp":
        spherical.phi -= KEY_TURN
        break
      case "ArrowDown":
        spherical.phi += KEY_TURN
        break
      case "+":
      case "=":
        spherical.radius /= KEY_ZOOM
        break
      case "-":
      case "_":
        spherical.radius *= KEY_ZOOM
        break
      default:
        return
    }
    event.preventDefault()
    spherical.phi = Math.min(Math.max(spherical.phi, .05), Math.PI - .05)
    spherical.radius = Math.min(Math.max(spherical.radius, controls.minDistance), controls.maxDistance)
    camera.position.copy(controls.target).add(offset.setFromSpherical(spherical))
    camera.lookAt(controls.target)
    controls.update()
  }
  canvas.addEventListener("keydown", onKeyDown)

  const stopSize = host.observeSize(canvas.parentElement ?? canvas, (w, h) => {
    if (w === 0 || h === 0) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.position.setLength(w < 520 ? 6.8 : 6.4)
    camera.updateProjectionMatrix()
  })

  const tmp = new Vector3()
  const loop = () => {
    frame = null
    const reduce = state.reduceMotion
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
    controls.update()
    renderer.render(scene, camera)
    schedule()
  }

  // Frames run only while the canvas is on screen.
  let frame: number | null = null
  let visible = true
  let disposed = false
  const schedule = () => {
    if (frame === null && visible && !disposed) frame = host.requestFrame(loop)
  }
  const stopVisible = host.observeVisible(canvas, (v) => {
    visible = v
    if (v) schedule()
    else if (frame !== null) {
      host.cancelFrame(frame)
      frame = null
    }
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
  schedule()

  return {
    update: (next) => {
      const prev = state
      state = next
      controls.autoRotate = next.autoRotate
      if (next.resetView !== prev.resetView) resetView()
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
    },
    dispose: () => {
      disposed = true
      if (frame !== null) host.cancelFrame(frame)
      frame = null
      stopSize()
      stopVisible()
      canvas.removeEventListener("keydown", onKeyDown)
      canvas.removeEventListener("wheel", onWheel, { capture: true })
      controls.dispose()
      for (const object of [mesh, edges, trace, dot, cutMesh]) object.geometry.dispose()
      for (const material of [mat, edgeMat, traceMat, dotMat, cutMat]) material.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }
}
