import { resizeCanvas, touchViewport } from "#domain/canvasSize"
// The opening animation in Three.js: the poses of domain/hexagramStar.ts as
// gold rods with soft halos, in a faint field of points, fogged toward the
// page's background. It loads in its own chunk (see RenderStar), so three.js
// never reaches the entry chunk.
//
// `startStar` draws on a canvas the view owns and returns a handle that takes
// new state and lets everything go. The browser pieces it uses come in as a
// `StarHost`, so a test can run it without WebGL.
//
// Cheap on phones: 18 round-ended rods and their halos (three instanced
// meshes), a few hundred points, one soft plane of light and, with "Solid
// faces" on, eight opaque triangles in the background colour with a soft
// sheen from one light (and the halos drawn again over them); no
// post-processing. The glow is additive halos on the dark theme and soft
// normal-blended ones on the light, where both tetrahedra are green.
import {
  AdditiveBlending,
  AlwaysStencilFunc,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DataTexture,
  DoubleSide,
  DynamicDrawUsage,
  EqualStencilFunc,
  Fog,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearFilter,
  Matrix4,
  Mesh,
  NormalBlending,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Quaternion,
  ReplaceStencilOp,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  UniformsLib,
  UniformsUtils,
  Vector3,
  WebGLRenderer
} from "three"
import {
  clampTime,
  clockFor,
  DOLLY_MS,
  FACES,
  FAR_DISTANCE,
  fieldOfView,
  lerp3,
  LOOP,
  MAX_CROSSINGS,
  NEAR_DISTANCE,
  particleField,
  poseAt,
  type Segment,
  siteEase,
  timelineAt
} from "#domain/hexagramStar"

// Where the animation is shown: behind the opening's words, filling the
// screen after the visitor enters it, or inline on a page (I Ching).
export type StarMode = "opening" | "open" | "inline"

// What the scene follows, from the component's Model.
export interface StarState {
  readonly mode: StarMode
  readonly playing: boolean
  // The tetrahedra's faces filled ("Solid faces"), or lines only.
  readonly solid: boolean
  // "Reset view": the shape eases back to its starting angle whenever this
  // changes.
  readonly resetView: number
  // The gestures card is up: a press then only puts it away (a drag still
  // turns the shape, but a tap is no tap).
  readonly helpOpen: boolean
  // A scrub: the scene jumps to `seekTime` whenever `seekId` changes.
  readonly seekTime: number
  readonly seekId: number
  readonly reduced: boolean
}

// What the scene tells the component, full screen only: a tap on the shape
// (once the double-tap window has passed) or a double tap.
export type StarGesture = "Tap" | "DoubleTap"

export interface StarHandle {
  readonly update: (state: StarState) => void
  readonly dispose: () => void
}

// The site's colours, read from its CSS tokens.
export interface StarPalette {
  readonly qian: string
  readonly kun: string
  readonly background: string
  readonly dark: boolean
}

// The renderer calls the scene makes. WebGLRenderer has them all.
export interface StarRenderer {
  setPixelRatio(ratio: number): void
  setSize(width: number, height: number, updateStyle?: boolean): void
  setClearColor(color: Color, alpha: number): void
  render(scene: Scene, camera: PerspectiveCamera): void
  dispose(): void
  forceContextLoss(): void
}

export interface StarHost {
  // Throws when the browser can't give a WebGL context.
  readonly createRenderer: (canvas: HTMLCanvasElement) => StarRenderer
  readonly requestFrame: (f: (now: number) => void) => number
  readonly cancelFrame: (id: number) => void
  readonly now: () => number
  // Calls back once after `ms`; returns a function that cancels it.
  readonly after: (ms: number, f: () => void) => () => void
  readonly pixelRatio: () => number
  // Each calls back with the size, or whether the node is on screen, and
  // returns a function that stops watching.
  readonly observeSize: (node: Element, f: (width: number, height: number) => void) => () => void
  readonly observeVisible: (node: Element, f: (visible: boolean) => void) => () => void
  readonly watchPageVisible: (f: (visible: boolean) => void) => () => void
  readonly readPalette: () => StarPalette
  // Calls back when the theme (or the palette preview) changes.
  readonly watchPalette: (f: () => void) => () => void
}

const token = (style: CSSStyleDeclaration, name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback

// Dark or light, by the background's lightness.
export const isDark = (hex: string): boolean => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return false
  const n = parseInt(m[1]!, 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128
}

// Chrome hands out SwiftShader without the performance caveat, so the
// renderer's name is checked too.
export const isSoftware = (gl: WebGLRenderingContext | WebGL2RenderingContext): boolean => {
  const info = gl.getExtension("WEBGL_debug_renderer_info")
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
  return /swiftshader|llvmpipe|softpipe|software/i.test(name)
}

const softwareAllowed = () => {
  try {
    return localStorage.getItem("star-software") === "allow"
  } catch {
    return false
  }
}

export const browserHost: StarHost = {
  // A software renderer (no GPU, or a GPU the browser blocks) draws each
  // frame on the CPU and makes the page stutter: refuse it, so the still is
  // shown instead. Setting localStorage "star-software" to "allow" lets it
  // run anyway, for checking the scene in headless browsers.
  createRenderer: (canvas) => {
    const allowed = softwareAllowed()
    // A stencil buffer for the solid faces (see `faceMaterialFor`).
    const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, stencil: true, failIfMajorPerformanceCaveat: !allowed })
    if (!allowed && isSoftware(renderer.getContext())) {
      renderer.dispose()
      renderer.forceContextLoss()
      throw new Error("software renderer")
    }
    return renderer
  },
  requestFrame: (f) => requestAnimationFrame(f),
  cancelFrame: (id) => cancelAnimationFrame(id),
  now: () => performance.now(),
  after: (ms, f) => {
    const timer = setTimeout(f, ms)
    return () => clearTimeout(timer)
  },
  pixelRatio: () => Math.min(devicePixelRatio || 1, 2),
  observeSize: (node, f) => {
    const observer = new ResizeObserver(() => f(node.clientWidth, node.clientHeight))
    observer.observe(node)
    return () => observer.disconnect()
  },
  observeVisible: (node, f) => {
    if (typeof IntersectionObserver === "undefined") return () => {}
    // Drawn while at least a third of the node shows: the opening's still
    // fades out as it scrolls away.
    const observer = new IntersectionObserver((entries) => f(entries.some((e) => e.intersectionRatio > 0.33)), {
      threshold: [0, 0.33, 0.34, 1]
    })
    observer.observe(node)
    return () => observer.disconnect()
  },
  watchPageVisible: (f) => {
    const onChange = () => f(document.visibilityState === "visible")
    document.addEventListener("visibilitychange", onChange)
    return () => document.removeEventListener("visibilitychange", onChange)
  },
  readPalette: () => {
    const style = getComputedStyle(document.documentElement)
    const background = token(style, "--bg", "#f4f1ec")
    return {
      qian: token(style, "--gold", "#8b6914"),
      kun: token(style, "--mark-color", "#2d4a3e"),
      background,
      dark: isDark(background)
    }
  },
  watchPalette: (f) => {
    const observer = new MutationObserver(f)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-palette"] })
    const scheme = matchMedia("(prefers-color-scheme: dark)")
    scheme.addEventListener("change", f)
    return () => {
      observer.disconnect()
      scheme.removeEventListener("change", f)
    }
  }
}

// The colours of the lines, their halos and the soft light. On the dark
// theme Qian is gold and Kun the mark colour (gold too, unless previewed);
// on the light theme both tetrahedra are the same green, Kun's (Matt,
// 2026-12-18: "they should both be that green colour"), halos included. The
// light behind and the points stay gold.
export const lineColours = (palette: StarPalette) => ({
  qian: palette.dark ? palette.qian : palette.kun,
  kun: palette.kun,
  light: palette.qian
})

// The solid faces' sheen (Matt, 2026-12-18: "light reflecting off the
// surfaces to show its 3D-ness"): one soft key light, up and to the left,
// in front of the shape, in the camera's space. Each face is flat, so it
// takes its own amount of light by how it faces the lamp (`lift`, and
// `shade` on the side away from it), and a broad highlight (`gloss`,
// spread by `shininess`) slides across it, so every face shows a gentle
// gradient and no two faces match. The base is the page's background, so
// the faces stay dark on the dark theme and cream on the light one.
export const SHEEN = {
  position: [-2.2, 2.8, -4.2] as const,
  shininess: 6,
  // Wrapped light: a face turned a little away from the lamp still takes
  // some, so it too shows a gradient.
  wrap: 0.6,
  onDark: { lift: 0.045, shade: 0, gloss: 0.1 },
  onLight: { lift: 0, shade: 0.1, gloss: 0.22 }
} as const
type Sheen = { readonly lift: number; readonly shade: number; readonly gloss: number }
export const sheenFor = (dark: boolean): Sheen => (dark ? SHEEN.onDark : SHEEN.onLight)

// The sheen at a point of a face (both in the camera's space), as the
// shader works it out: how much of the light colour is added (`add`), and
// how much the base is darkened (`darken`, 0 to `shade`).
export const sheenAt = (
  normal: readonly [number, number, number],
  point: readonly [number, number, number],
  sheen: Sheen
): { readonly add: number; readonly darken: number } => {
  const norm = (v: readonly [number, number, number]) => {
    const l = Math.hypot(v[0], v[1], v[2]) || 1
    return [v[0] / l, v[1] / l, v[2] / l] as const
  }
  const dot = (a: readonly number[], b: readonly number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!
  const view = norm([-point[0], -point[1], -point[2]])
  // Lit from whichever side faces the camera.
  let n = norm(normal)
  if (dot(n, view) < 0) n = [-n[0], -n[1], -n[2]]
  const l = norm([SHEEN.position[0] - point[0], SHEEN.position[1] - point[1], SHEEN.position[2] - point[2]])
  const h = norm([l[0] + view[0], l[1] + view[1], l[2] + view[2]])
  const diffuse = Math.max((dot(n, l) + SHEEN.wrap) / (1 + SHEEN.wrap), 0)
  const spec = Math.pow(Math.max(dot(n, h), 0), SHEEN.shininess)
  return { add: sheen.lift * diffuse + sheen.gloss * spec, darken: sheen.shade * (1 - diffuse) }
}

// HALO_SCALE, PARTICLES, the rod, halo and glow shaders and softDot are
// exported, unchanged, for the recording page (pages/video), which draws its
// own scenes in the same look.
export const HALO_SCALE = 4.5
// A crossing's halo, against an edge's: softer, as the crossings meet the
// edges and each other at their ends, where full halos would pile up into
// bright beads.
export const CROSSING_HALO = 0.45
export const PARTICLES = 240
// "Reset view": how long the shape takes to ease back to its starting angle.
export const RESET_MS = 700
// A press that moves less than this (px) is a tap, not a turn; two taps
// this close (px), the second pressed within DOUBLE_MS of the first letting
// go, are a double tap (as the Möbius rings count them). A single tap waits
// out DOUBLE_MS, so it never fires as well as a double tap.
export const TAP_SLOP = 6
export const DOUBLE_MS = 300
export const DOUBLE_PX = 40
// See `helpClosedAt`.
const HELP_PRESS_MS = 100
const DRAG_SPEED = 0.008 // rad per pixel
const INERTIA_DECAY = 3.2 // per second
const KEY_TURN = Math.PI / 12
const REPORT_MS = 120
// How far up (px) the full-screen shape moves, clear of the controls.
const CONTROLS_SHIFT = 36

// The rods: a cylinder for each segment and a small sphere at each end, so
// lines and edges have round ends. Unlit, but a little brighter where the
// surface faces the viewer, so they read as round rods rather than flat
// bars. Drawn opaque. (The timeline never fades them: it plays forward and
// back; a rod that goes away, a spoke of the Star of David, thins away.)
export const rodShader = () =>
  new ShaderMaterial({
    uniforms: UniformsUtils.clone(UniformsLib.fog),
    vertexShader: `
      #include <common>
      #include <fog_pars_vertex>
      attribute float rodLift;
      varying float vFacing;
      varying vec3 vColor;
      void main() {
        vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        // A line where the faces cross lies in a crease, half sunk in the
        // faces either side: it is brought toward the viewer by its radius,
        // so it shows whole (the faces' own polygon offset is too small).
        mvPosition.xyz += normalize(-mvPosition.xyz) * rodLift;
        vec3 n = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        vFacing = abs(dot(n, normalize(-mvPosition.xyz)));
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0);
        #endif
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <fog_pars_fragment>
      varying float vFacing;
      varying vec3 vColor;
      void main() {
        vec3 color = vColor * (0.74 + 0.34 * sqrt(vFacing));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    // In the transparent pass (still opaque), so the soft light behind can
    // be drawn first, by render order.
    transparent: true,
    fog: true
  })

// The halo round each rod: a flat quad turned to face the viewer, along the
// rod as seen on screen, whose alpha falls off with the distance from the
// rod's axis (a capsule: round at the ends, never boxy). The ends, and how
// much the rod shows, come in as per-instance attributes; the colour is each
// rod's.
export const haloShader = () =>
  new ShaderMaterial({
    uniforms: { ...UniformsUtils.clone(UniformsLib.fog), opacity: { value: 0 }, radius: { value: 0.1 } },
    vertexShader: `
      attribute vec3 haloStart;
      attribute vec3 haloEnd;
      attribute float haloShown;
      attribute float haloLift;
      uniform float radius;
      #include <common>
      #include <fog_pars_vertex>
      varying vec2 vAcross;
      varying float vHalf;
      varying float vShown;
      varying vec3 vColor;
      void main() {
        vShown = haloShown;
        vec3 s = (modelViewMatrix * vec4(haloStart, 1.0)).xyz;
        vec3 e = (modelViewMatrix * vec4(haloEnd, 1.0)).xyz;
        vec2 d = e.xy - s.xy;
        float l = length(d);
        vec2 u = l > 1e-5 ? d / l : vec2(1.0, 0.0);
        vec2 n = vec2(-u.y, u.x);
        float h = 0.5 * l;
        // position is a 1 by 1 quad round the origin.
        vec2 local = vec2(position.x * 2.0 * (h + radius), position.y * 2.0 * radius);
        float along = l > 1e-5 ? clamp(local.x / l + 0.5, 0.0, 1.0) : 0.5;
        vec3 p = vec3(0.5 * (s.xy + e.xy) + u * local.x + n * local.y, mix(s.z, e.z, along));
        vAcross = local / radius;
        vHalf = h / radius;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0);
        #endif
        // Brought forward as its rod is (a line where the faces cross).
        p += normalize(-p) * haloLift * radius;
        vec4 mvPosition = vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float opacity;
      #include <common>
      #include <fog_pars_fragment>
      varying vec2 vAcross;
      varying float vHalf;
      varying float vShown;
      varying vec3 vColor;
      void main() {
        float d = length(vec2(max(abs(vAcross.x) - vHalf, 0.0), vAcross.y));
        float a = 1.0 - smoothstep(0.0, 1.0, d);
        gl_FragColor = vec4(vColor, a * a * opacity * vShown);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    fog: true
  })

// The soft light behind the shape: a disc whose alpha falls off smoothly
// from the centre, worked out per pixel with a little noise so the faint
// gradient never shows rings.
export const glowShader = () =>
  new ShaderMaterial({
    uniforms: { opacity: { value: 0 }, color: { value: new Color() } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float opacity;
      uniform vec3 color;
      varying vec2 vUv;
      void main() {
        float d = min(1.0, length(vUv));
        float a = pow(1.0 - d, 2.2) * opacity;
        float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        a = max(0.0, a + (noise - 0.5) * (2.0 / 255.0) * step(0.0005, a));
        gl_FragColor = vec4(color, a);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    depthTest: false
  })

// The solid faces (Matt, 2026-12-18: "as if they're solid, so you can't
// see the lines that behind ... even though they're the black color"):
// triangles in the page's own background colour with a soft sheen (`SHEEN`,
// `sheenAt`, which this shader follows; the normal is each face's own, from
// the screen-space derivatives of its position), opaque once the fold is
// done, writing depth so the rods and halos behind them are hidden. Pushed
// back a little (polygon offset) so a rod lying on a face's edge, or in the
// flat Star of David, always wins over the face.
//
// They are drawn after the halos, over everything behind them, so while they
// fade in, the rods and the halos behind fade out together (no halo pops
// off). Each pixel a face covers is marked in the stencil, and the halos are
// drawn a second time there only (`frontHaloMaterialFor`), at the faces'
// opacity: the halos in front of a face, which it painted over, come back
// whole, and those behind it fail the depth test.
const faceMaterialFor = () =>
  new ShaderMaterial({
    uniforms: {
      ...UniformsUtils.clone(UniformsLib.fog),
      opacity: { value: 0 },
      base: { value: new Color() },
      lightColor: { value: new Color() },
      lightPosition: { value: new Vector3(...SHEEN.position) },
      shininess: { value: SHEEN.shininess },
      wrap: { value: SHEEN.wrap },
      lift: { value: 0 },
      shade: { value: 0 },
      gloss: { value: 0 }
    },
    vertexShader: `
      #include <common>
      #include <fog_pars_vertex>
      varying vec3 vViewPosition;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPosition = mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float opacity;
      uniform vec3 base;
      uniform vec3 lightColor;
      uniform vec3 lightPosition;
      uniform float shininess;
      uniform float wrap;
      uniform float lift;
      uniform float shade;
      uniform float gloss;
      varying vec3 vViewPosition;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        vec3 view = normalize(-vViewPosition);
        vec3 n = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
        if (dot(n, view) < 0.0) n = -n;
        vec3 l = normalize(lightPosition - vViewPosition);
        vec3 h = normalize(l + view);
        float diffuse = max((dot(n, l) + wrap) / (1.0 + wrap), 0.0);
        float spec = pow(max(dot(n, h), 0.0), shininess);
        vec3 color = base * (1.0 - shade * (1.0 - diffuse)) + lightColor * (lift * diffuse + gloss * spec);
        gl_FragColor = vec4(color, opacity);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    side: DoubleSide,
    transparent: true,
    depthWrite: true,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    stencilWrite: true,
    stencilRef: 1,
    stencilFunc: AlwaysStencilFunc,
    stencilZPass: ReplaceStencilOp,
    fog: true
  })

const frontHaloMaterialFor = () => {
  const material = haloShader()
  material.stencilWrite = true
  material.stencilRef = 1
  material.stencilFunc = EqualStencilFunc
  return material
}

// A soft round dot, white, for the points and the glow: alpha falls off
// from the centre. No canvas needed, so it builds in tests too.
export const softDot = (size: number, power: number) => {
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5) / size * 2 - 1, dy = (y + 0.5) / size * 2 - 1
      const d = Math.min(1, Math.hypot(dx, dy))
      const i = (y * size + x) * 4
      data[i] = data[i + 1] = data[i + 2] = 255
      data[i + 3] = Math.round(255 * Math.pow(1 - d, power))
    }
  }
  const texture = new DataTexture(data, size, size)
  texture.magFilter = texture.minFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}

export const startStar = (
  canvas: HTMLCanvasElement,
  initial: StarState,
  host: StarHost,
  report: (time: number) => void,
  gesture: (g: StarGesture) => void = () => {}
): StarHandle => {
  const renderer = host.createRenderer(canvas)
  renderer.setPixelRatio(host.pixelRatio())

  let state = initial
  // The clock runs on; the timeline shown goes forward and back on it
  // (`timelineAt`).
  let clock = clampTime(initial.seekTime)
  let time = timelineAt(clock)
  const distanceFor = (mode: StarMode) => (mode === "opening" ? FAR_DISTANCE : NEAR_DISTANCE)

  const scene = new Scene()
  const camera = new PerspectiveCamera(fieldOfView(1), 1, 0.1, 60)
  camera.position.set(0, 0, distanceFor(initial.mode))
  const fog = new Fog(0x000000, 1, 20)
  scene.fog = fog

  // The rods: Qian's six lines and Kun's twelve halves, each a unit cylinder
  // placed, turned and stretched onto its segment, with a sphere at each end.
  // After them, with Solid faces on, the lines where Qian's faces cross
  // Kun's (`pose.crossings`, up to MAX_CROSSINGS), in the same rods and
  // halos: each mesh draws only as many instances as there are lines.
  const SEGMENTS = 18
  const INSTANCES = SEGMENTS + MAX_CROSSINGS
  const rodGeometry = new CylinderGeometry(1, 1, 1, 12, 1, true)
  const capGeometry = new SphereGeometry(1, 12, 8)
  // How far each rod is brought toward the viewer: 0, or its radius for a
  // crossing (see `rodShader`); the caps take their rod's.
  const rodLift = new InstancedBufferAttribute(new Float32Array(INSTANCES), 1)
  const capLift = new InstancedBufferAttribute(new Float32Array(INSTANCES * 2), 1)
  rodLift.setUsage(DynamicDrawUsage)
  capLift.setUsage(DynamicDrawUsage)
  rodGeometry.setAttribute("rodLift", rodLift)
  capGeometry.setAttribute("rodLift", capLift)
  const haloGeometry = new PlaneGeometry(1, 1)
  const haloStart = new InstancedBufferAttribute(new Float32Array(INSTANCES * 3), 3)
  const haloEnd = new InstancedBufferAttribute(new Float32Array(INSTANCES * 3), 3)
  haloStart.setUsage(DynamicDrawUsage)
  haloEnd.setUsage(DynamicDrawUsage)
  haloGeometry.setAttribute("haloStart", haloStart)
  haloGeometry.setAttribute("haloEnd", haloEnd)
  const haloShown = new InstancedBufferAttribute(new Float32Array(INSTANCES).fill(1), 1)
  haloShown.setUsage(DynamicDrawUsage)
  haloGeometry.setAttribute("haloShown", haloShown)
  // In halo radii: 1 for a crossing's halo, so it clears the crease too.
  const haloLift = new InstancedBufferAttribute(new Float32Array(INSTANCES), 1)
  haloLift.setUsage(DynamicDrawUsage)
  haloGeometry.setAttribute("haloLift", haloLift)
  const rodMaterial = rodShader()
  const haloMaterial = haloShader()
  const rods = new InstancedMesh(rodGeometry, rodMaterial, INSTANCES)
  const caps = new InstancedMesh(capGeometry, rodMaterial, INSTANCES * 2)
  const halos = new InstancedMesh(haloGeometry, haloMaterial, INSTANCES)
  rods.frustumCulled = caps.frustumCulled = halos.frustumCulled = false
  // The light first, then the rods, then their halos (tested against the
  // rods' depth, so a halo never lies over a rod in front of it).
  halos.renderOrder = 1
  // The solid faces: the four of each tetrahedron, eight triangles whose
  // corners move with the pose, drawn after the halos, then the halos again
  // where a face is (see `faceMaterialFor`).
  const FACE_VERTICES = 2 * FACES.length * 3
  const facePositions = new BufferAttribute(new Float32Array(FACE_VERTICES * 3), 3)
  facePositions.setUsage(DynamicDrawUsage)
  const faceGeometry = new BufferGeometry()
  faceGeometry.setAttribute("position", facePositions)
  const faceMaterial = faceMaterialFor()
  const faces = new Mesh(faceGeometry, faceMaterial)
  faces.frustumCulled = false
  faces.renderOrder = 1.5
  faces.visible = false
  const frontHaloMaterial = frontHaloMaterialFor()
  const frontHalos = new InstancedMesh(haloGeometry, frontHaloMaterial, INSTANCES)
  frontHalos.frustumCulled = false
  frontHalos.renderOrder = 2
  frontHalos.visible = false
  const shape = new Group()
  shape.add(rods, caps, halos, faces, frontHalos)
  scene.add(shape)

  // The soft light behind the shape: a plane facing the camera (which only
  // moves along z).
  const glowGeometry = new PlaneGeometry(6, 6)
  const glowMaterial = glowShader()
  const glow = new Mesh(glowGeometry, glowMaterial)
  glow.renderOrder = -1
  scene.add(glow)

  // A faint, slow field of points.
  const field = particleField(PARTICLES)
  const positions = new Float32Array(field.length * 3)
  field.forEach((p, i) => positions.set(p, i * 3))
  const pointsGeometry = new BufferGeometry()
  pointsGeometry.setAttribute("position", new BufferAttribute(positions, 3))
  const dotTexture = softDot(32, 1.6)
  const pointsMaterial = new PointsMaterial({ size: 0.07, map: dotTexture, transparent: true, depthWrite: false, sizeAttenuation: true })
  const points = new Points(pointsGeometry, pointsMaterial)
  scene.add(points)

  let dark = false
  const qianColor = new Color()
  const kunColor = new Color()
  const lightColor = new Color()
  const applyPalette = () => {
    const palette = host.readPalette()
    dark = palette.dark
    const colours = lineColours(palette)
    qianColor.setStyle(colours.qian)
    kunColor.setStyle(colours.kun)
    lightColor.setStyle(colours.light)
    fog.color.setStyle(palette.background)
    // An opaque canvas in the page's own background: blending onto it is
    // exact, where a transparent canvas would lighten the soft halos.
    renderer.setClearColor(fog.color, 1)
    // The crossings belong to both; they take Qian's colour (the same as
    // Kun's but for a previewed palette on the dark theme).
    for (let i = 0; i < INSTANCES; i++) {
      const color = i < 6 || i >= SEGMENTS ? qianColor : kunColor
      rods.setColorAt(i, color)
      caps.setColorAt(2 * i, color)
      caps.setColorAt(2 * i + 1, color)
      halos.setColorAt(i, color)
      frontHalos.setColorAt(i, color)
    }
    for (const mesh of [rods, caps, halos, frontHalos]) if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    // The faces: the background, lit by the gold light on the dark theme
    // and by plain white on the light one (a gold sheen on cream reads as a
    // stain).
    const sheen = sheenFor(dark)
    faceMaterial.uniforms.base!.value.copy(fog.color)
    faceMaterial.uniforms.lightColor!.value.set(dark ? lightColor : 0xffffff)
    faceMaterial.uniforms.lift!.value = sheen.lift
    faceMaterial.uniforms.shade!.value = sheen.shade
    faceMaterial.uniforms.gloss!.value = sheen.gloss
    const blending = dark ? AdditiveBlending : NormalBlending
    haloMaterial.blending = frontHaloMaterial.blending = glowMaterial.blending = pointsMaterial.blending = blending
    haloMaterial.needsUpdate = frontHaloMaterial.needsUpdate = glowMaterial.needsUpdate = pointsMaterial.needsUpdate = true
    glowMaterial.uniforms.color!.value.copy(lightColor)
    pointsMaterial.color.copy(lightColor)
    pointsMaterial.opacity = dark ? 0.55 : 0.4
  }
  applyPalette()

  const matrix = new Matrix4()
  const position = new Vector3()
  const direction = new Vector3()
  const turn = new Quaternion()
  const size = new Vector3()
  const end = new Vector3()
  const UP = new Vector3(0, 1, 0)
  // A rod: its cylinder between the centres of its two end caps, set in by
  // the radius, so the rounded rod spans the segment exactly.
  const placeRod = (i: number, s: Segment, radius: number, shown: number, lift = 0) => {
    direction.set(s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2])
    const l = direction.length()
    if (l > 1e-9) turn.setFromUnitVectors(UP, direction.divideScalar(l))
    radius = Math.max(radius * shown, 1e-6)
    const inset = Math.min(radius, l / 2)
    position.set((s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2, (s.a[2] + s.b[2]) / 2)
    size.set(radius, Math.max(l - 2 * inset, 1e-6), radius)
    rods.setMatrixAt(i, matrix.compose(position, turn, size))
    size.set(radius, radius, radius)
    for (const [k, sign] of [[0, -1], [1, 1]] as const) {
      end.copy(direction).multiplyScalar(sign * (l / 2 - inset)).add(position)
      caps.setMatrixAt(2 * i + k, matrix.compose(end, turn, size))
    }
    haloStart.setXYZ(i, s.a[0], s.a[1], s.a[2])
    haloEnd.setXYZ(i, s.b[0], s.b[1], s.b[2])
    haloShown.setX(i, shown)
    rodLift.setX(i, lift * radius)
    capLift.setX(2 * i, lift * radius)
    capLift.setX(2 * i + 1, lift * radius)
    haloLift.setX(i, lift)
  }

  const drawPose = () => {
    const pose = poseAt(time)
    const segments = [...pose.qian, ...pose.kun]
    segments.forEach((s, i) => placeRod(i, s, pose.radius, pose.shown[i]!))
    // As the Star of David joins up, each of Kun's edges takes one halo, the
    // first half's run on to the second's far end, and the second half's
    // fades, so no doubled glow sits where the halves overlap.
    if (pose.joined > 0) {
      for (let i = 6; i < SEGMENTS; i += 2) {
        const [first, second] = [segments[i]!, segments[i + 1]!]
        const t = pose.joined
        haloEnd.setXYZ(i, ...lerp3(first.b, second.b, t))
        haloShown.setX(i + 1, pose.shown[i + 1]! * (1 - t))
      }
    }
    // The lines where the faces cross, with the solid faces only (lines
    // only, the shape stays see-through, as Matt likes it).
    const crossings = state.solid && pose.faces > 0 ? pose.crossings.length : 0
    for (let k = 0; k < crossings; k++) {
      placeRod(SEGMENTS + k, pose.crossings[k]!, pose.radius, pose.crossingShown, 1)
      haloShown.setX(SEGMENTS + k, pose.crossingShown * CROSSING_HALO)
    }
    const count = SEGMENTS + crossings
    rods.count = halos.count = frontHalos.count = count
    caps.count = 2 * count
    rods.instanceMatrix.needsUpdate = true
    caps.instanceMatrix.needsUpdate = true
    haloStart.needsUpdate = haloEnd.needsUpdate = haloShown.needsUpdate = true
    rodLift.needsUpdate = capLift.needsUpdate = haloLift.needsUpdate = true
    haloMaterial.uniforms.radius!.value = pose.radius * HALO_SCALE
    haloMaterial.uniforms.opacity!.value = dark ? 0.2 + 0.16 * pose.glow : 0.1 + 0.08 * pose.glow
    glowMaterial.uniforms.opacity!.value = dark ? 0.04 + 0.2 * pose.glow : 0.14 * pose.glow
    faces.visible = frontHalos.visible = state.solid && pose.faces > 0
    if (faces.visible) {
      let v = 0
      for (const corners of [pose.qianCorners, pose.kunCorners]) {
        for (const face of FACES) for (const k of face) facePositions.setXYZ(v++, ...corners[k]!)
      }
      facePositions.needsUpdate = true
      faceMaterial.uniforms.opacity!.value = pose.faces
      frontHaloMaterial.uniforms.radius!.value = haloMaterial.uniforms.radius!.value
      frontHaloMaterial.uniforms.opacity!.value = haloMaterial.uniforms.opacity!.value * pose.faces
    }
    camera.zoom = pose.zoom
  }

  // ---- Size ----
  let width = 1, height = 1
  const resize = (w: number, h: number) => {
    if (!resizeCanvas(width, height, w, h, touchViewport())) return
    width = w
    height = h
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.fov = fieldOfView(camera.aspect)
    camera.updateProjectionMatrix()
    invalidate()
  }

  // Full screen, the shape sits a little higher, clear of the controls at the
  // bottom edge; the shift grows with the camera's move in.
  function frameCamera() {
    const inward = state.mode === "inline" ? 0 : (FAR_DISTANCE - camera.position.z) / (FAR_DISTANCE - NEAR_DISTANCE)
    const shift = Math.round(Math.min(1, Math.max(0, inward)) * Math.min(CONTROLS_SHIFT, height * 0.05))
    if (shift > 0) camera.setViewOffset(width, height, 0, shift, width, height)
    else camera.clearViewOffset()
    camera.updateProjectionMatrix()
  }

  // ---- The camera's move between the opening and the full screen ----
  let dolly: { from: number; to: number; start: number } | null = null
  const startDolly = (to: number) => {
    const from = camera.position.z
    if (Math.abs(from - to) < 1e-6) return
    if (state.reduced) {
      camera.position.z = to
      dolly = null
    } else dolly = { from, to, start: host.now() }
  }

  // ---- Turning it: drag (with inertia) and keys; "Reset view" eases it
  // back. Full screen, a tap resets the view and a double tap reports
  // itself (Solid faces). ----
  const velocity = { x: 0, y: 0 } // rad/s about the screen's y and x axes
  // `noTap`: a press that can't be a tap (a second finger, as in a pinch,
  // or the press that puts the gestures card away).
  let drag: {
    id: number; x: number; y: number; t: number
    down: { x: number; y: number; t: number }; moved: boolean; noTap: boolean
  } | null = null
  const qx = new Quaternion(), qy = new Quaternion()
  const AXIS_X = new Vector3(1, 0, 0), AXIS_Y = new Vector3(0, 1, 0)
  const rotate = (aroundY: number, aroundX: number) => {
    qy.setFromAxisAngle(AXIS_Y, aroundY)
    qx.setFromAxisAngle(AXIS_X, aroundX)
    shape.quaternion.premultiply(qx).premultiply(qy).normalize()
  }
  // The ease back to the starting angle (the identity: the timeline's own
  // turn is in the pose).
  let reset: { from: Quaternion; start: number } | null = null
  const START = new Quaternion()
  const resetView = () => {
    velocity.x = velocity.y = 0
    if (state.reduced) {
      shape.quaternion.identity()
      reset = null
    } else if (shape.quaternion.angleTo(START) > 1e-4) reset = { from: shape.quaternion.clone(), start: host.now() }
    invalidate()
  }
  // A tap waits out DOUBLE_MS for a second one (`pendingTap`); a second
  // press inside it holds the first (`held`) until it lets go: a tap there
  // makes a double tap, a drag lets the first count as a single tap.
  let pendingTap: { x: number; y: number; t: number } | null = null
  let stopTapTimer: (() => void) | null = null
  let held = false
  // When the gestures card last went away. The page hears a press before the
  // canvas does, so the press that puts the card away can reach the scene
  // just after the card has gone: a press this soon after is no tap either.
  let helpClosedAt = -Infinity
  const clearTap = () => {
    stopTapTimer?.()
    stopTapTimer = null
    pendingTap = null
    held = false
  }
  const fireTap = () => {
    clearTap()
    gesture("Tap")
  }
  const interactive = () => state.mode !== "opening"
  const tappable = () => state.mode === "open"
  const onPointerDown = (event: PointerEvent) => {
    if (!interactive() || (event.pointerType === "mouse" && event.button !== 0)) return
    const now = host.now()
    // Another finger already down (a pinch is never a tap).
    const multi = event.isPrimary === false || drag !== null
    drag = {
      id: event.pointerId, x: event.clientX, y: event.clientY, t: now,
      down: { x: event.clientX, y: event.clientY, t: now }, moved: false,
      noTap: multi || state.helpOpen || now - helpClosedAt < HELP_PRESS_MS
    }
    velocity.x = velocity.y = 0
    reset = null
    // A second finger: no tap, nor the one waiting.
    if (multi) clearTap()
    else if (pendingTap !== null && now - pendingTap.t < DOUBLE_MS) {
      stopTapTimer?.()
      stopTapTimer = null
      held = true
    }
    canvas.setPointerCapture?.(event.pointerId)
    invalidate()
  }
  const onPointerMove = (event: PointerEvent) => {
    if (drag === null || event.pointerId !== drag.id) return
    const now = host.now()
    if (!drag.moved) {
      // Under the slop it's still a tap: nothing turns.
      if (Math.hypot(event.clientX - drag.down.x, event.clientY - drag.down.y) < TAP_SLOP) return
      drag.moved = true
    }
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y
    const dt = Math.max((now - drag.t) / 1000, 1 / 240)
    rotate(dx * DRAG_SPEED, dy * DRAG_SPEED)
    // Smoothed, so the release throws at the speed of the last moves.
    velocity.y = velocity.y * 0.5 + (dx * DRAG_SPEED / dt) * 0.5
    velocity.x = velocity.x * 0.5 + (dy * DRAG_SPEED / dt) * 0.5
    drag = { ...drag, x: event.clientX, y: event.clientY, t: now }
    invalidate()
  }
  const onPointerUp = (event: PointerEvent) => {
    if (drag === null || event.pointerId !== drag.id) return
    const now = host.now()
    // A pause before letting go means no throw.
    if (now - drag.t > 80 || state.reduced) velocity.x = velocity.y = 0
    const tap = !drag.moved && !drag.noTap && event.type === "pointerup" && tappable()
    if (held) {
      const first = pendingTap!
      if (!tap) clearTap() // A drag after a tap: the drag wins, no reset.
      else if (Math.hypot(event.clientX - first.x, event.clientY - first.y) < DOUBLE_PX) {
        clearTap()
        gesture("DoubleTap")
      } else fireTap()
    } else if (tap) {
      clearTap()
      pendingTap = { x: event.clientX, y: event.clientY, t: now }
      stopTapTimer = host.after(DOUBLE_MS, fireTap)
    }
    drag = null
    invalidate()
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (!interactive() || event.altKey || event.ctrlKey || event.metaKey) return
    const turns: Record<string, readonly [number, number]> = {
      ArrowLeft: [-KEY_TURN, 0],
      ArrowRight: [KEY_TURN, 0],
      ArrowUp: [0, -KEY_TURN],
      ArrowDown: [0, KEY_TURN]
    }
    const t = turns[event.key]
    if (t === undefined) return
    event.preventDefault()
    reset = null
    rotate(t[0], t[1])
    invalidate()
  }
  canvas.addEventListener("pointerdown", onPointerDown)
  canvas.addEventListener("pointermove", onPointerMove)
  canvas.addEventListener("pointerup", onPointerUp)
  canvas.addEventListener("pointercancel", onPointerUp)
  canvas.addEventListener("keydown", onKeyDown)

  // ---- Frames ----
  let frame: number | null = null
  let last: number | null = null
  let lastReport = -Infinity
  let onScreen = true
  let pageVisible = true
  let disposed = false

  const reporting = () => state.mode !== "opening"
  const sendTime = (now: number) => {
    lastReport = now
    report(time)
  }
  const moving = () =>
    state.playing || dolly !== null || drag !== null || reset !== null ||
    Math.abs(velocity.x) > 1e-3 || Math.abs(velocity.y) > 1e-3
  const active = () => !disposed && pageVisible && (onScreen || state.mode === "open")

  const loop = (now: number) => {
    frame = null
    const dt = last === null ? 0 : Math.min(Math.max((now - last) / 1000, 0), 0.1)
    last = now
    if (state.playing) {
      clock = (clock + dt) % LOOP
      time = timelineAt(clock)
      if (reporting() && now - lastReport >= REPORT_MS) sendTime(now)
    }
    if (dolly !== null) {
      const t = Math.min(1, (host.now() - dolly.start) / DOLLY_MS)
      camera.position.z = dolly.from + (dolly.to - dolly.from) * siteEase(t)
      if (t >= 1) dolly = null
    }
    if (drag === null && (velocity.x !== 0 || velocity.y !== 0)) {
      rotate(velocity.y * dt, velocity.x * dt)
      const decay = Math.exp(-INERTIA_DECAY * dt)
      velocity.x *= decay
      velocity.y *= decay
      if (Math.abs(velocity.x) < 1e-3 && Math.abs(velocity.y) < 1e-3) velocity.x = velocity.y = 0
    }
    if (reset !== null) {
      const t = Math.min(1, (host.now() - reset.start) / RESET_MS)
      shape.quaternion.slerpQuaternions(reset.from, START, siteEase(t))
      if (t >= 1) reset = null
    }
    if (!state.reduced) points.rotation.y += dt * 0.012
    fog.near = camera.position.z - 1.5
    fog.far = camera.position.z + 9
    drawPose()
    frameCamera()
    renderer.render(scene, camera)
    if (moving()) schedule()
    else last = null
  }
  const schedule = () => {
    if (frame === null && active()) frame = host.requestFrame(loop)
  }
  // Draw at least one frame for a change, even when nothing moves.
  function invalidate() {
    schedule()
  }
  const pause = () => {
    if (frame !== null) host.cancelFrame(frame)
    frame = null
    last = null
  }

  const anchor = (typeof canvas.closest === "function" ? canvas.closest("[data-star-anchor]") : null) ?? canvas
  const stopSize = host.observeSize(canvas, resize)
  const stopVisible = host.observeVisible(anchor, (visible) => {
    onScreen = visible
    if (active()) schedule()
    else pause()
  })
  const stopPage = host.watchPageVisible((visible) => {
    pageVisible = visible
    if (active()) schedule()
    else pause()
  })
  const stopPalette = host.watchPalette(() => {
    applyPalette()
    invalidate()
  })

  // The first frame at once, so it can take over from the still image.
  drawPose()
  frameCamera()
  renderer.render(scene, camera)
  schedule()

  return {
    update: (next) => {
      const previous = state
      state = next
      if (next.seekId !== previous.seekId) {
        clock = clockFor(next.seekTime, clock)
        time = timelineAt(clock)
        report(time)
      }
      if (next.mode !== previous.mode) {
        startDolly(distanceFor(next.mode))
        clearTap()
        if (next.mode === "opening") {
          drag = null
          velocity.x = velocity.y = 0
        } else report(time)
      }
      if (next.resetView !== previous.resetView) resetView()
      if (previous.helpOpen && !next.helpOpen) helpClosedAt = host.now()
      if (previous.playing && !next.playing && reporting()) report(time)
      if (next.reduced) velocity.x = velocity.y = 0
      invalidate()
    },
    dispose: () => {
      disposed = true
      pause()
      clearTap()
      stopSize()
      stopVisible()
      stopPage()
      stopPalette()
      canvas.removeEventListener("pointerdown", onPointerDown)
      canvas.removeEventListener("pointermove", onPointerMove)
      canvas.removeEventListener("pointerup", onPointerUp)
      canvas.removeEventListener("pointercancel", onPointerUp)
      canvas.removeEventListener("keydown", onKeyDown)
      for (const geometry of [rodGeometry, capGeometry, haloGeometry, faceGeometry, glowGeometry, pointsGeometry]) geometry.dispose()
      for (const material of [rodMaterial, haloMaterial, faceMaterial, frontHaloMaterial, glowMaterial, pointsMaterial]) material.dispose()
      dotTexture.dispose()
      rods.dispose()
      caps.dispose()
      halos.dispose()
      frontHalos.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }
}
