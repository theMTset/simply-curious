// The recording page's Three.js: the take's ten scenes (videoTimeline.ts) on
// two canvases, stacked.
//
// - Underneath, the site's opening animation itself: `startStar` from
//   star-animation/starScene.ts, unchanged, shown at the opening times the
//   timeline gives (a seek each frame, never its own clock), in the dark
//   theme's gold and green.
// - On top, this file's own scene, in the same look (the opening's rod, halo
//   and glow shaders, imported): the 64 hexagrams, the close up, Qian and
//   Kun, the tetrahedron's six edges, then the two hexagrams exactly as the
//   opening's first frame shows them, so the hand over to the opening
//   doesn't show. From the fold on it's transparent (blended as a screen)
//   and draws only the arrows of "balance" over the star.
//
// Loaded in its own chunk by the PlayVideo mount, like starScene.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  Fog,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Quaternion,
  Scene,
  SphereGeometry,
  Vector3,
  WebGLRenderer
} from "three"
import {
  EDGE_RADIUS,
  EDGES,
  fieldOfView,
  FOLD_YAW,
  LINE_SPACING,
  particleField,
  poseAt,
  QIAN_LINE_EDGES,
  qianVertices,
  scale,
  type Segment,
  tilt,
  type Vec3,
  yaw
} from "#domain/hexagramStar"
import {
  browserHost,
  glowShader,
  HALO_SCALE,
  haloShader,
  PARTICLES,
  rodShader,
  softDot,
  type StarHandle,
  type StarHost,
  type StarState,
  startStar
} from "#star-animation/starScene"
import {
  fitView,
  gridCentre,
  gridLayout,
  type GridLayout,
  HEXAGRAMS,
  hexagramSegments,
  KUN_INDEX,
  mixView,
  OPENING_VIEW,
  QIAN_INDEX,
  type View
} from "./videoGrid.ts"
import { VIDEO_LOOK } from "./videoLook.ts"
import {
  arrowsAt,
  edgeLit,
  holdOf,
  OPENING_START,
  openingTimeAt,
  ramp,
  sceneAt,
  showsOpening,
  titleMode,
  titleReveal,
  TOTAL
} from "./videoTimeline.ts"

export interface VideoParts {
  // The opening animation's canvas (underneath) and this scene's (on top).
  readonly opening: HTMLCanvasElement
  readonly scenes: HTMLCanvasElement
  // The Simply Curious title, shown as the take ends.
  readonly title: HTMLElement
}

export interface VideoHandle {
  // Plays the take from the top (again, if it's playing or has ended).
  readonly play: () => void
  readonly dispose: () => void
}

// The opening animation, with the take's colours, and its solid faces on, as
// the site's now starts (Matt, 2026-12-24), on any renderer (this
// page exists only to be filmed, so a software renderer is let through), and
// always drawn (the canvas fills the screen).
const openingHost: StarHost = {
  ...browserHost,
  createRenderer: (canvas) => new WebGLRenderer({ canvas, antialias: true, alpha: true, stencil: true }),
  readPalette: () => ({ qian: VIDEO_LOOK.qian, kun: VIDEO_LOOK.kun, background: VIDEO_LOOK.background, dark: true }),
  watchPalette: () => () => {},
  observeVisible: (_node, f) => {
    f(true)
    return () => {}
  }
}

// The opening's halos on the dark theme with no glow yet (starScene's
// `0.2 + 0.16 * glow`), and its faint light behind (`0.04 + 0.2 * glow`).
const HALO_OPACITY = 0.2
const GLOW_OPACITY = 0.04

// Rods with round ends and soft halos, as starScene draws them (copied from
// its `placeRod`): a cylinder between two sphere caps, set in by the radius,
// and a camera-facing halo. `brightness` fades a rod into the background
// and its halo with it.
class Rods {
  private readonly rodGeometry = new CylinderGeometry(1, 1, 1, 12, 1, true)
  private readonly capGeometry = new SphereGeometry(1, 12, 8)
  private readonly haloGeometry = new PlaneGeometry(1, 1)
  private readonly rodMaterial = rodShader()
  readonly haloMaterial = haloShader()
  private readonly rods: InstancedMesh
  private readonly caps: InstancedMesh
  private readonly halos: InstancedMesh
  private readonly haloStart: InstancedBufferAttribute
  private readonly haloEnd: InstancedBufferAttribute
  private readonly haloShown: InstancedBufferAttribute
  private readonly matrix = new Matrix4()
  private readonly position = new Vector3()
  private readonly direction = new Vector3()
  private readonly turn = new Quaternion()
  private readonly size = new Vector3()
  private readonly end = new Vector3()
  private readonly colour = new Color()
  private count = 0

  constructor(scene: Scene, private readonly capacity: number) {
    const attribute = (n: number, size: number) => {
      const a = new InstancedBufferAttribute(new Float32Array(n * size), size)
      a.setUsage(DynamicDrawUsage)
      return a
    }
    // The shaders read a lift for lines in a crease; none here.
    this.rodGeometry.setAttribute("rodLift", attribute(capacity, 1))
    this.capGeometry.setAttribute("rodLift", attribute(capacity * 2, 1))
    this.haloStart = attribute(capacity, 3)
    this.haloEnd = attribute(capacity, 3)
    this.haloShown = attribute(capacity, 1)
    this.haloGeometry.setAttribute("haloStart", this.haloStart)
    this.haloGeometry.setAttribute("haloEnd", this.haloEnd)
    this.haloGeometry.setAttribute("haloShown", this.haloShown)
    this.haloGeometry.setAttribute("haloLift", attribute(capacity, 1))
    this.haloMaterial.blending = AdditiveBlending
    this.haloMaterial.uniforms.opacity!.value = HALO_OPACITY
    this.rods = new InstancedMesh(this.rodGeometry, this.rodMaterial, capacity)
    this.caps = new InstancedMesh(this.capGeometry, this.rodMaterial, capacity * 2)
    this.halos = new InstancedMesh(this.haloGeometry, this.haloMaterial, capacity)
    this.halos.renderOrder = 1
    for (const mesh of [this.rods, this.caps, this.halos]) {
      mesh.frustumCulled = false
      // Colours from the start, so the shaders are built with them.
      for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, this.colour)
      scene.add(mesh)
    }
  }

  begin() {
    this.count = 0
  }

  add(s: Segment, radius: number, colour: Color, background: Color, brightness: number) {
    if (brightness <= 0.002 || this.count >= this.capacity) return
    const i = this.count++
    const { direction, position, size, turn, matrix, end } = this
    direction.set(s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2])
    const l = direction.length()
    if (l > 1e-9) turn.setFromUnitVectors(UP, direction.divideScalar(l))
    const inset = Math.min(radius, l / 2)
    position.set((s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2, (s.a[2] + s.b[2]) / 2)
    size.set(radius, Math.max(l - 2 * inset, 1e-6), radius)
    this.rods.setMatrixAt(i, matrix.compose(position, turn, size))
    size.set(radius, radius, radius)
    for (const [k, sign] of [[0, -1], [1, 1]] as const) {
      end.copy(direction).multiplyScalar(sign * (l / 2 - inset)).add(position)
      this.caps.setMatrixAt(2 * i + k, matrix.compose(end, turn, size))
    }
    this.haloStart.setXYZ(i, s.a[0], s.a[1], s.a[2])
    this.haloEnd.setXYZ(i, s.b[0], s.b[1], s.b[2])
    this.haloShown.setX(i, Math.min(1, brightness))
    this.colour.copy(background).lerp(colour, Math.min(1, brightness))
    this.rods.setColorAt(i, this.colour)
    this.caps.setColorAt(2 * i, this.colour)
    this.caps.setColorAt(2 * i + 1, this.colour)
    this.halos.setColorAt(i, colour)
  }

  finish(haloRadius: number) {
    this.rods.count = this.halos.count = this.count
    this.caps.count = 2 * this.count
    for (const mesh of [this.rods, this.caps, this.halos]) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    this.haloStart.needsUpdate = this.haloEnd.needsUpdate = this.haloShown.needsUpdate = true
    this.haloMaterial.uniforms.radius!.value = haloRadius * HALO_SCALE
  }

  dispose() {
    for (const g of [this.rodGeometry, this.capGeometry, this.haloGeometry]) g.dispose()
    this.rodMaterial.dispose()
    this.haloMaterial.dispose()
    for (const m of [this.rods, this.caps, this.halos]) m.dispose()
  }
}
const UP = new Vector3(0, 1, 0)

// The hexagram lines' thickness, as the opening's (BAR_RADIUS at the
// start), and the thin lines of the tetrahedron and the arrows.
const BAR = poseAt(OPENING_START).radius
const EDGE = EDGE_RADIUS * 1.7
// Qian and Kun side by side, after the others have gone.
const PAIR_X = 0.95
// The tetrahedron of scene 4: Qian's, a little larger than the folded ones.
const TETRA_SCALE = 1.35
// The arrows: from just off the centre to past the star's apexes.
const ARROW = { gap: 0.12, length: 1.6, head: [0.17, 0.22] as const, radius: EDGE_RADIUS * 1.4 }

export const startVideo = (parts: VideoParts, onEnd: () => void): VideoHandle => {
  const renderer = new WebGLRenderer({ canvas: parts.scenes, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2))

  const background = new Color(VIDEO_LOOK.background)
  const black = new Color(0, 0, 0)
  const qian = new Color(VIDEO_LOOK.qian)
  const kun = new Color(VIDEO_LOOK.kun)

  const scene = new Scene()
  const camera = new PerspectiveCamera(fieldOfView(1), 1, 0.1, 400)
  const fog = new Fog(background.getHex(), 1, 20)
  scene.fog = fog
  // Hexagram lines (at most 64 × 12 halves) and the thin lines.
  const bars = new Rods(scene, 64 * 12)
  const thin = new Rods(scene, 16)

  // The opening's soft light and its field of points, as starScene makes
  // them, so the hand over matches.
  const glowGeometry = new PlaneGeometry(6, 6)
  const glowMaterial = glowShader()
  glowMaterial.blending = AdditiveBlending
  glowMaterial.uniforms.color!.value.copy(qian)
  glowMaterial.uniforms.opacity!.value = GLOW_OPACITY
  const glow = new Mesh(glowGeometry, glowMaterial)
  glow.renderOrder = -1
  scene.add(glow)
  const field = particleField(PARTICLES)
  const positions = new Float32Array(field.length * 3)
  field.forEach((p, i) => positions.set(p, i * 3))
  const pointsGeometry = new BufferGeometry()
  pointsGeometry.setAttribute("position", new BufferAttribute(positions, 3))
  const dotTexture = softDot(32, 1.6)
  const pointsMaterial = new PointsMaterial({
    size: 0.07,
    map: dotTexture,
    transparent: true,
    depthWrite: false,
    sizeAttenuation: true,
    blending: AdditiveBlending,
    color: qian,
    opacity: 0.55
  })
  const points = new Points(pointsGeometry, pointsMaterial)
  scene.add(points)

  // ---- The opening animation, underneath ----
  let seekId = 0
  let openingState: StarState = {
    mode: "inline",
    playing: false,
    solid: true,
    resetView: 0,
    helpOpen: false,
    seekTime: OPENING_START,
    seekId,
    reduced: false
  }
  const opening: StarHandle = startStar(parts.opening, openingState, openingHost, () => {})
  const showOpening = (t: number) => {
    const seekTime = showsOpening(t) ? openingTimeAt(t) : OPENING_START
    const mode = titleMode(t)
    if (seekTime === openingState.seekTime && mode === openingState.mode) return
    openingState = { ...openingState, mode, seekTime, seekId: ++seekId }
    opening.update(openingState)
  }

  // ---- Size ----
  let width = 0, height = 0
  let layout: GridLayout = gridLayout(1)
  const resize = (w: number, h: number) => {
    if (w <= 0 || h <= 0 || (w === width && h === height)) return
    width = w
    height = h
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.fov = fieldOfView(camera.aspect)
    camera.updateProjectionMatrix()
    layout = gridLayout(camera.aspect)
    if (!playing) render()
  }
  const observer = new ResizeObserver(() => resize(parts.scenes.clientWidth, parts.scenes.clientHeight))
  observer.observe(parts.scenes)

  // ---- Scenes 1 to 4 ----
  const setView = (view: View, zoom = 1) => {
    camera.position.set(view.x, view.y, view.z)
    camera.zoom = zoom
    camera.updateProjectionMatrix()
    fog.near = view.z - 1.5
    fog.far = view.z + 9
  }
  const hexagram = (index: number, centre: Vec3, brightness: (line: number) => number) => {
    const { id, side } = HEXAGRAMS[index]!
    for (const { line, segment } of hexagramSegments(id, centre)) {
      bars.add(segment, BAR, side === 1 ? qian : kun, background, brightness(line))
    }
  }
  const pairCentre = (index: number, t: number): Vec3 => {
    const from = gridCentre(layout, index)
    const to: Vec3 = [index === QIAN_INDEX ? PAIR_X : -PAIR_X, 0, 0]
    const m = ramp(t, 2.0, 4.2)
    return [from[0] + (to[0] - from[0]) * m, from[1] + (to[1] - from[1]) * m, 0]
  }
  const views = () => {
    const aspect = camera.aspect
    const grid = fitView([0, 0], layout.halfWidth, layout.halfHeight, aspect, 0.05)
    const k = gridCentre(layout, KUN_INDEX), q = gridCentre(layout, QIAN_INDEX)
    const top = k[1] + 2.5 * LINE_SPACING
    const close = fitView([(k[0] + q[0]) / 2, top], Math.abs(q[0] - k[0]) / 2 + 0.55, 0.3, aspect, 0.3)
    const pair = fitView([0, 0], PAIR_X + 0.55, 0.5, aspect, 0.9)
    return { grid, close, pair }
  }
  const featured = (index: number, line: number) => (index === KUN_INDEX || index === QIAN_INDEX) && line === 5

  const drawScenes = (t: number) => {
    const { id, local } = sceneAt(t)
    const v = views()
    bars.begin()
    thin.begin()
    // The light and the points come up with the first hexagrams.
    const fadeIn = ramp(t, 0, 1.2)
    pointsMaterial.opacity = 0.55 * fadeIn
    glowMaterial.uniforms.opacity!.value = GLOW_OPACITY * fadeIn
    if (id === "grid") {
      setView({ ...v.grid, z: v.grid.z * (1.04 - 0.04 * ramp(local, 0, holdOf("grid"))) })
      // The 64 come in one after another, in the 64-hexagram animation's order.
      HEXAGRAMS.forEach((_, i) => {
        const b = ramp(local, 0.2 + (1.8 * i) / 63, 0.8 + (1.8 * i) / 63)
        hexagram(i, gridCentre(layout, i), () => b)
      })
    } else if (id === "lines") {
      // In close on Kun's top line, broken, and Qian's, solid; the rest dim.
      setView(mixView(v.grid, v.close, ramp(local, 0, 1.8)))
      const dim = 1 - 0.84 * ramp(local, 0.2, 1.4)
      HEXAGRAMS.forEach((_, i) => hexagram(i, gridCentre(layout, i), (line) => (featured(i, line) ? 1 : dim)))
    } else if (id === "qianKun") {
      // Back out to the 64; the others fade, and Qian and Kun, side by side,
      // come to the centre.
      setView(mixView(mixView(v.close, v.grid, ramp(local, 0, 1.6)), v.pair, ramp(local, 2.0, 4.4)))
      const others = (0.16 + 0.39 * ramp(local, 0, 1.4)) * (1 - ramp(local, 1.6, 3.2))
      const pair = 0.16 + 0.84 * ramp(local, 0.2, 1.4)
      HEXAGRAMS.forEach((_, i) => {
        if (i === KUN_INDEX || i === QIAN_INDEX) hexagram(i, pairCentre(i, local), (line) => (featured(i, line) ? 1 : pair))
        else hexagram(i, gridCentre(layout, i), () => others)
      })
    } else {
      // A tetrahedron, its six edges lighting one by one (in the order
      // Qian's lines become them), then Qian and Kun as the opening starts.
      setView(mixView(v.pair, OPENING_VIEW, ramp(local, 0, 1.2)))
      const out = 1 - ramp(local, 0, 0.7)
      for (const i of [KUN_INDEX, QIAN_INDEX]) hexagram(i, pairCentre(i, 99), () => out)
      const spin = FOLD_YAW - 0.45 + 0.9 * (local / holdOf("edges"))
      const corners = qianVertices.map((p) => tilt(yaw(scale(p, TETRA_SCALE), spin), 0.32))
      const faint = 0.14 * ramp(local, 0.2, 0.8)
      const gone = 1 - ramp(local, 3.6, 4.2)
      QIAN_LINE_EDGES.forEach((edge, k) => {
        const [a, b] = EDGES[edge]!
        thin.add({ a: corners[a]!, b: corners[b]! }, EDGE, qian, background, Math.max(faint, edgeLit(local, k)) * gone)
      })
      const pose = poseAt(OPENING_START)
      const back = ramp(local, 3.9, 4.6)
      pose.qian.forEach((s) => bars.add(s, BAR, qian, background, back))
      pose.kun.forEach((s) => bars.add(s, BAR, kun, background, back))
    }
    bars.finish(BAR)
    thin.finish(EDGE)
  }

  // ---- Scene 7's arrows, over the opening ----
  const drawArrows = (t: number) => {
    const { reach, shown } = arrowsAt(t)
    setView(OPENING_VIEW, poseAt(openingTimeAt(t)).zoom)
    bars.begin()
    thin.begin()
    for (const [dir, colour] of [[1, qian], [-1, kun]] as const) {
      const from: Vec3 = [0, dir * ARROW.gap, 0]
      const tipY = dir * (ARROW.gap + ARROW.length * reach)
      const tip: Vec3 = [0, tipY, 0]
      thin.add({ a: from, b: tip }, ARROW.radius, colour, black, shown)
      const head = ramp(reach, 0.5, 1)
      for (const side of [-1, 1]) {
        const wing: Vec3 = [side * ARROW.head[0] * head, tipY - dir * ARROW.head[1] * head, 0]
        thin.add({ a: wing, b: tip }, ARROW.radius, colour, black, shown * head)
      }
    }
    bars.finish(BAR)
    thin.finish(ARROW.radius)
  }

  // ---- Frames ----
  let time = 0
  let playing = false
  let started = false
  let frame: number | null = null
  let last: number | null = null
  let overlay: boolean | null = null
  let titleShown = -1

  const setOverlay = (on: boolean) => {
    if (on === overlay) return
    overlay = on
    // Over the opening: a black canvas blended as a screen adds only its
    // lines and their glow.
    parts.scenes.style.mixBlendMode = on ? "screen" : "normal"
    renderer.setClearColor(on ? black : background, 1)
    fog.color.copy(on ? black : background)
    glow.visible = points.visible = !on
  }
  const setTitle = (r: number) => {
    if (r === titleShown) return
    titleShown = r
    const s = parts.title.style
    s.opacity = r.toFixed(3)
    s.filter = r >= 1 ? "none" : `blur(${(14 * (1 - r)).toFixed(2)}px)`
    s.transform = r >= 1 ? "none" : `scale(${(1.12 - 0.12 * r).toFixed(4)})`
  }

  function render() {
    const t = time
    showOpening(t)
    setTitle(started ? titleReveal(t) : 0)
    if (!started) {
      // Waiting: a plain dark screen.
      setOverlay(false)
      bars.begin()
      thin.begin()
      bars.finish(BAR)
      thin.finish(EDGE)
      glow.visible = points.visible = false
    } else if (!showsOpening(t)) {
      setOverlay(false)
      drawScenes(t)
    } else {
      setOverlay(true)
      const arrows = arrowsAt(t).shown > 0
      parts.scenes.style.opacity = arrows ? "1" : "0"
      if (!arrows) return
      drawArrows(t)
    }
    if (!showsOpening(t)) parts.scenes.style.opacity = "1"
    renderer.render(scene, camera)
  }

  const tick = (now: number) => {
    frame = null
    const dt = last === null ? 0 : Math.min(Math.max((now - last) / 1000, 0), 0.1)
    last = now
    time = Math.min(TOTAL, time + dt)
    render()
    if (time >= TOTAL) {
      playing = false
      last = null
      onEnd()
    } else frame = requestAnimationFrame(tick)
  }

  resize(parts.scenes.clientWidth, parts.scenes.clientHeight)
  render()

  return {
    play: () => {
      if (frame !== null) cancelAnimationFrame(frame)
      time = 0
      last = null
      started = true
      playing = true
      overlay = null
      frame = requestAnimationFrame(tick)
    },
    dispose: () => {
      if (frame !== null) cancelAnimationFrame(frame)
      frame = null
      playing = false
      observer.disconnect()
      opening.dispose()
      bars.dispose()
      thin.dispose()
      glowGeometry.dispose()
      glowMaterial.dispose()
      pointsGeometry.dispose()
      pointsMaterial.dispose()
      dotTexture.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }
}
