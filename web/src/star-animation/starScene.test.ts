import { readFileSync } from "node:fs"
import { type BufferGeometry, EqualStencilFunc, type PerspectiveCamera, type Scene } from "three"
import { describe, expect, it } from "vitest"
import {
  add,
  cross,
  dot,
  DOLLY_MS,
  DURATION,
  FACES,
  FAR_DISTANCE,
  NEAR_DISTANCE,
  poseAt,
  POSTER_TIME,
  scale,
  sub,
  type Vec3
} from "#domain/hexagramStar"
import {
  CROSSING_HALO,
  DOUBLE_MS,
  isDark,
  isSoftware,
  lineColours,
  RESET_MS,
  SHEEN,
  sheenAt,
  sheenFor,
  type StarGesture,
  type StarHost,
  type StarRenderer,
  type StarState,
  startStar
} from "./starScene.ts"

// A canvas that keeps track of the listeners on it.
class FakeCanvas extends EventTarget {
  readonly attached = new Set<unknown>()
  style: Record<string, string> = {}
  override addEventListener(...args: Parameters<EventTarget["addEventListener"]>) {
    this.attached.add(args[1])
    super.addEventListener(...args)
  }
  override removeEventListener(...args: Parameters<EventTarget["removeEventListener"]>) {
    this.attached.delete(args[1])
    super.removeEventListener(...args)
  }
  closest() {
    return null
  }
  setPointerCapture() {}
}

const state: StarState = { mode: "opening", playing: true, solid: false, resetView: 0, helpOpen: false, seekTime: POSTER_TIME, seekId: 0, reduced: false }

const fakeHost = () => {
  const log: Array<string> = []
  const frames = new Map<number, (now: number) => void>()
  const cameraZ: Array<number> = []
  let lastScene: Scene | null = null
  let next = 1
  let clock = 0
  // Timers (`after`), run by `advance`.
  const timers = new Map<number, { at: number; f: () => void }>()
  const watching = { size: 0, visible: 0, page: 0, palette: 0 }
  let visibility: (visible: boolean) => void = () => {}
  let page: (visible: boolean) => void = () => {}
  let paletteChanged: () => void = () => {}
  let palettes = 0
  let palette = { qian: "#c9a84c", kun: "#c9a84c", background: "#0f1115", dark: true }
  const renderer: StarRenderer = {
    setPixelRatio: () => {},
    setSize: (w, h) => log.push(`setSize ${w}×${h}`),
    setClearColor: () => {},
    render: (scene: Scene, camera: PerspectiveCamera) => {
      log.push("render")
      lastScene = scene
      cameraZ.push(camera.position.z)
    },
    dispose: () => log.push("dispose renderer"),
    forceContextLoss: () => log.push("lose context")
  }
  const host: StarHost = {
    createRenderer: () => renderer,
    requestFrame: (f) => {
      frames.set(next, f)
      return next++
    },
    cancelFrame: (id) => frames.delete(id),
    now: () => clock,
    after: (ms, f) => {
      const id = next++
      timers.set(id, { at: clock + ms, f })
      return () => timers.delete(id)
    },
    pixelRatio: () => 1,
    observeSize: (_, f) => {
      watching.size++
      f(800, 500)
      return () => watching.size--
    },
    observeVisible: (_, f) => {
      watching.visible++
      visibility = f
      return () => watching.visible--
    },
    watchPageVisible: (f) => {
      watching.page++
      page = f
      return () => watching.page--
    },
    readPalette: () => {
      palettes++
      return palette
    },
    watchPalette: (f) => {
      watching.palette++
      paletteChanged = f
      return () => watching.palette--
    }
  }
  // Runs the pending frame `ms` after the last one.
  const runFrame = (ms = 16) => {
    clock += ms
    const entry = [...frames][0]
    if (entry === undefined) return false
    frames.delete(entry[0])
    entry[1](clock)
    return true
  }
  // Moves the clock on without a frame, running any timers that come due.
  const advance = (ms: number) => {
    clock += ms
    for (const [id, timer] of [...timers]) {
      if (timer.at <= clock) {
        timers.delete(id)
        timer.f()
      }
    }
  }
  return {
    host,
    log,
    frames,
    timers,
    advance,
    cameraZ,
    watching,
    runFrame,
    setVisible: (v: boolean) => visibility(v),
    setPage: (v: boolean) => page(v),
    changePalette: () => paletteChanged(),
    setPalette: (next: typeof palette) => {
      palette = next
    },
    // The scene's fog colour: the page's background.
    fogHex: () => (lastScene?.fog as { color: { getHexString: () => string } } | null)?.color.getHexString(),
    // The solid faces' mesh, drawn after the halos.
    faces: () => {
      let found: { visible: boolean } | null = null
      lastScene?.traverse((o) => {
        if (o.renderOrder === 1.5) found = o
      })
      return found as {
        visible: boolean
        material: {
          depthWrite: boolean
          stencilWrite: boolean
          uniforms: Record<string, { value: number & { getHexString: () => string } }>
        }
      } | null
    },
    // The halos drawn again where a face is, after the faces.
    frontHalos: () => {
      let found: { visible: boolean } | null = null
      lastScene?.traverse((o) => {
        if (o.renderOrder === 2) found = o
      })
      return found as {
        visible: boolean
        geometry: BufferGeometry
        material: { stencilWrite: boolean; stencilFunc: number; stencilRef: number; uniforms: Record<string, { value: number }> }
      } | null
    },
    // The halos' mesh, for its per-rod attributes.
    halos: () => {
      let found: { geometry: BufferGeometry } | null = null
      lastScene?.traverse((o) => {
        if (o.renderOrder === 1 && "geometry" in o) found = o as unknown as { geometry: BufferGeometry }
      })
      return found as { geometry: BufferGeometry; material: { uniforms: Record<string, { value: number }> } } | null
    },
    palettes: () => palettes,
    // The shape's turn, as a quaternion's parts.
    turn: () => {
      let found: { quaternion: { x: number; y: number; z: number; w: number } } | null = null
      lastScene?.traverse((o) => {
        if (o.type === "Group") found = o
      })
      const q = (found as { quaternion: { x: number; y: number; z: number; w: number } } | null)!.quaternion
      return [q.x, q.y, q.z, q.w]
    }
  }
}

const start = (initial: StarState = state) => {
  const fake = fakeHost()
  const canvas = new FakeCanvas()
  const reports: Array<number> = []
  const gestures: Array<StarGesture> = []
  const handle = startStar(canvas as unknown as HTMLCanvasElement, initial, fake.host, (t) => reports.push(t), (g) => gestures.push(g))
  return { ...fake, canvas, handle, reports, gestures }
}

describe("startStar", () => {
  it("draws its first frame at once, and lets everything go on dispose", () => {
    const s = start()
    expect(s.log).toEqual(["setSize 800×500", "render"])
    expect(s.cameraZ[0]).toBeCloseTo(FAR_DISTANCE, 9)
    expect(s.canvas.attached.size).toBeGreaterThan(0)
    s.handle.dispose()
    expect(s.canvas.attached.size).toBe(0)
    expect(s.watching).toEqual({ size: 0, visible: 0, page: 0, palette: 0 })
    expect(s.frames.size).toBe(0)
    expect(s.log.slice(-2)).toEqual(["dispose renderer", "lose context"])
  })

  it("plays the timeline, but reports where it is only once it's entered", () => {
    const s = start()
    for (let i = 0; i < 20; i++) s.runFrame(100)
    expect(s.reports).toEqual([])
    s.handle.update({ ...state, mode: "open" })
    expect(s.reports).toHaveLength(1)
    const at = s.reports[0]!
    expect(at).toBeGreaterThan(POSTER_TIME + 1.5)
    // Frames 130ms apart: each moves the timeline at most 0.1s, so a stall
    // never makes it jump.
    for (let i = 0; i < 10; i++) s.runFrame(130)
    expect(s.reports.length).toBeGreaterThan(5)
    expect(s.reports[s.reports.length - 1]!).toBeCloseTo(at + 1, 6)
  })

  it("holds still when paused: one frame for a change, then none", () => {
    const s = start({ ...state, mode: "inline", playing: false })
    s.runFrame()
    expect(s.frames.size).toBe(0)
    s.handle.update({ ...state, mode: "inline", playing: false, seekTime: 20, seekId: 1 })
    expect(s.reports).toEqual([20])
    expect(s.frames.size).toBe(1)
    s.runFrame()
    expect(s.frames.size).toBe(0)
  })

  it("stops drawing off screen and in a hidden tab, but not while it fills the screen", () => {
    const s = start()
    s.setVisible(false)
    expect(s.frames.size).toBe(0)
    s.setVisible(true)
    expect(s.frames.size).toBe(1)
    s.setPage(false)
    expect(s.frames.size).toBe(0)
    s.setPage(true)
    s.handle.update({ ...state, mode: "open" })
    s.setVisible(false)
    expect(s.frames.size).toBe(1)
    s.handle.dispose()
  })

  it("moves the camera in over DOLLY_MS on entering, and back out on closing", () => {
    const s = start()
    s.handle.update({ ...state, mode: "open" })
    s.runFrame(DOLLY_MS / 2)
    const mid = s.cameraZ[s.cameraZ.length - 1]!
    expect(mid).toBeLessThan(FAR_DISTANCE)
    expect(mid).toBeGreaterThan(NEAR_DISTANCE)
    s.runFrame(DOLLY_MS)
    expect(s.cameraZ[s.cameraZ.length - 1]!).toBeCloseTo(NEAR_DISTANCE, 9)
    s.handle.update({ ...state, mode: "opening" })
    s.runFrame(DOLLY_MS + 10)
    expect(s.cameraZ[s.cameraZ.length - 1]!).toBeCloseTo(FAR_DISTANCE, 9)
  })

  it("cuts straight to the full screen with reduced motion", () => {
    const s = start({ ...state, playing: false, reduced: true })
    s.handle.update({ ...state, mode: "open", playing: false, reduced: true })
    s.runFrame()
    expect(s.cameraZ[s.cameraZ.length - 1]!).toBeCloseTo(NEAR_DISTANCE, 9)
    expect(s.frames.size).toBe(0)
  })

  it("turns with the arrow keys once entered, not behind the words", () => {
    const s = start({ ...state, playing: false })
    s.runFrame()
    const key = (k: string) => {
      const event = new Event("keydown", { cancelable: true }) as Event & { key: string }
      Object.assign(event, { key: k, altKey: false, ctrlKey: false, metaKey: false })
      s.canvas.dispatchEvent(event)
      return event.defaultPrevented
    }
    expect(key("ArrowLeft")).toBe(false)
    s.handle.update({ ...state, mode: "open", playing: false })
    s.runFrame(DOLLY_MS + 10)
    expect(key("ArrowLeft")).toBe(true)
    expect(s.frames.size).toBe(1)
    expect(key("a")).toBe(false)
  })

  it("plays to the Star of David, then back the way it came, never jumping", () => {
    const s = start({ ...state, mode: "inline", seekTime: DURATION - 1, seekId: 1 })
    for (let i = 0; i < 30; i++) s.runFrame(100)
    // Up to the end, then back: about 1s forward and 2s back.
    expect(Math.max(...s.reports)).toBeGreaterThan(DURATION - 0.15)
    expect(Math.max(...s.reports)).toBeLessThanOrEqual(DURATION)
    const last = s.reports[s.reports.length - 1]!
    expect(last).toBeGreaterThan(DURATION - 2.1)
    expect(last).toBeLessThan(DURATION - 1.6)
    s.reports.slice(1).forEach((t, i) => expect(Math.abs(t - s.reports[i]!)).toBeLessThanOrEqual(0.2 + 1e-9))
    // A scrub keeps it going back.
    s.handle.update({ ...state, mode: "inline", seekTime: 10, seekId: 2 })
    for (let i = 0; i < 10; i++) s.runFrame(100)
    expect(s.reports[s.reports.length - 1]!).toBeLessThan(9.3)
    expect(s.reports[s.reports.length - 1]!).toBeGreaterThan(8.9)
    s.handle.dispose()
  })

  it("draws one halo along each of Kun's joined edges in the Star of David, never two overlapping", () => {
    const s = start({ ...state, mode: "inline", playing: false, seekTime: DURATION, seekId: 1 })
    s.runFrame()
    const geometry = s.halos()!.geometry
    const [shown, end] = [geometry.getAttribute("haloShown")!, geometry.getAttribute("haloEnd")!]
    const pose = poseAt(DURATION)
    for (let i = 6; i < 18; i += 2) {
      if (pose.shown[i] === 0) continue
      expect(shown.getX(i)).toBe(1)
      expect(shown.getX(i + 1)).toBe(0)
      const far = pose.kun[i - 6 + 1]!.b
      ;[end.getX(i), end.getY(i), end.getZ(i)].forEach((v, k) => expect(v).toBeCloseTo(far[k]!, 5))
    }
    // Before it joins up, each half has its own.
    s.handle.update({ ...state, mode: "inline", playing: false, seekTime: 30, seekId: 2 })
    s.runFrame()
    for (let i = 6; i < 18; i++) expect(shown.getX(i)).toBe(1)
    s.handle.dispose()
  })

  it("fills the tetrahedra's faces only with Solid faces on, and only once the lines are edges", () => {
    const s = start({ ...state, mode: "inline", playing: false, seekTime: 30, seekId: 1 })
    expect(s.faces()?.visible).toBe(false)
    s.handle.update({ ...state, mode: "inline", playing: false, solid: true, seekTime: 30, seekId: 1 })
    s.runFrame()
    expect(s.faces()?.visible).toBe(true)
    // Solid as Matt asked: the background colour as the base, opaque once
    // folded, and hiding what's behind (it writes depth).
    expect(s.faces()?.material.uniforms.opacity!.value).toBe(1)
    expect(s.faces()?.material.depthWrite).toBe(true)
    expect(s.faces()?.material.uniforms.base!.value.getHexString()).toBe(s.fogHex())
    s.handle.update({ ...state, mode: "inline", playing: false, solid: true, seekTime: POSTER_TIME, seekId: 2 })
    s.runFrame()
    expect(s.faces()?.visible).toBe(false)
    expect(s.frontHalos()?.visible).toBe(false)
    s.handle.dispose()
  })

  it("draws the lines where the faces cross with Solid faces on, brought forward out of the crease", () => {
    const s = start({ ...state, mode: "inline", playing: false, seekTime: 30, seekId: 1 })
    s.runFrame()
    const halos = s.halos() as unknown as { count: number; geometry: BufferGeometry }
    // Lines only: the eighteen rods, no crossings (the wireframe as it was).
    expect(halos.count).toBe(18)
    s.handle.update({ ...state, mode: "inline", playing: false, solid: true, seekTime: 30, seekId: 1 })
    s.runFrame()
    const pose = poseAt(30)
    expect(pose.crossings).toHaveLength(12)
    expect(halos.count).toBe(18 + 12)
    const starts = halos.geometry.getAttribute("haloStart")!, lift = halos.geometry.getAttribute("haloLift")!
    const shown = halos.geometry.getAttribute("haloShown")!
    pose.crossings.forEach((c, k) => {
      ;[starts.getX(18 + k), starts.getY(18 + k), starts.getZ(18 + k)].forEach((v, j) => expect(v).toBeCloseTo(c.a[j]!, 5))
      expect(lift.getX(18 + k)).toBe(1)
      expect(shown.getX(18 + k)).toBeCloseTo(CROSSING_HALO, 6)
    })
    for (let i = 0; i < 18; i++) expect(lift.getX(i)).toBe(0)
    // Apart, there are none; nor in the flat Star of David.
    for (const [t, id] of [[18, 2], [DURATION, 3]] as const) {
      s.handle.update({ ...state, mode: "inline", playing: false, solid: true, seekTime: t, seekId: id })
      s.runFrame()
      expect(halos.count).toBe(18)
    }
    s.handle.dispose()
  })

  it("keeps the faces in the background colour after a theme change", () => {
    const s = start({ ...state, mode: "inline", playing: false, solid: true, seekTime: 30, seekId: 1 })
    s.runFrame()
    const uniforms = s.faces()!.material.uniforms
    expect(uniforms.base!.value.getHexString()).toBe("0f1115")
    // A gold sheen on the dark theme.
    expect(uniforms.lightColor!.value.getHexString()).toBe("c9a84c")
    expect(uniforms.gloss!.value).toBe(SHEEN.onDark.gloss)
    s.setPalette({ qian: "#8b6914", kun: "#2d4a3e", background: "#f4f1ec", dark: false })
    s.changePalette()
    s.runFrame()
    expect(s.fogHex()).toBe("f4f1ec")
    expect(uniforms.base!.value.getHexString()).toBe("f4f1ec")
    // A white one on the light theme.
    expect(uniforms.lightColor!.value.getHexString()).toBe("ffffff")
    expect(uniforms.shade!.value).toBe(SHEEN.onLight.shade)
    s.handle.dispose()
  })

  it("fades the halos behind the faces with the faces, and keeps those in front whole", () => {
    // Halfway through the faces' fade-in, as the last line folds.
    let t = 6
    while (poseAt(t).faces < 0.5) t += 0.01
    const s = start({ ...state, mode: "inline", playing: false, solid: true, seekTime: t, seekId: 1 })
    s.runFrame()
    const faces = s.faces()!, front = s.frontHalos()!, halos = s.halos()!
    const opacity = faces.material.uniforms.opacity!.value
    expect(opacity).toBeGreaterThan(0.4)
    expect(opacity).toBeLessThan(0.6)
    // The faces mark the stencil, and the halos are drawn again only there,
    // over the faces, at the faces' opacity, on the same per-rod attributes.
    expect(faces.material.stencilWrite).toBe(true)
    expect(front.visible).toBe(true)
    expect(front.material.stencilWrite).toBe(true)
    expect(front.material.stencilFunc).toBe(EqualStencilFunc)
    expect(front.material.stencilRef).toBe(1)
    expect(front.geometry).toBe(halos.geometry)
    expect(front.material.uniforms.opacity!.value).toBeCloseTo(halos.material.uniforms.opacity!.value * opacity, 9)
    expect(front.material.uniforms.radius!.value).toBe(halos.material.uniforms.radius!.value)
    s.handle.dispose()
  })

  // A press and release on the canvas, `ms` apart.
  const pointer = (canvas: EventTarget, type: string, x: number, y: number, pointerId = 1) => {
    const event = new Event(type) as Event & Record<string, unknown>
    Object.assign(event, { pointerId, isPrimary: pointerId === 1, pointerType: "touch", button: 0, clientX: x, clientY: y })
    canvas.dispatchEvent(event)
  }
  const openStill = () => {
    const s = start({ ...state, mode: "open", playing: false })
    s.runFrame(DOLLY_MS + 10)
    return s
  }
  const tap = (s: ReturnType<typeof start>, x = 100, y = 100) => {
    pointer(s.canvas, "pointerdown", x, y)
    s.advance(60)
    pointer(s.canvas, "pointerup", x, y)
  }

  it("reports a tap once the double-tap window has passed, and a double tap alone", () => {
    const s = openStill()
    tap(s)
    expect(s.gestures).toEqual([])
    s.advance(DOUBLE_MS - 10)
    expect(s.gestures).toEqual([])
    s.advance(20)
    expect(s.gestures).toEqual(["Tap"])
    // Two quick taps: a double tap, and no single tap after it.
    tap(s)
    s.advance(120)
    tap(s, 110, 104)
    s.advance(DOUBLE_MS * 3)
    expect(s.gestures).toEqual(["Tap", "DoubleTap"])
    // A second press inside the window that's held past it still counts.
    tap(s)
    s.advance(DOUBLE_MS - 80)
    pointer(s.canvas, "pointerdown", 100, 100)
    s.advance(200)
    pointer(s.canvas, "pointerup", 100, 100)
    expect(s.gestures).toEqual(["Tap", "DoubleTap", "DoubleTap"])
    s.handle.dispose()
  })

  it("never takes a drag for a tap, and a tap then a drag is just the drag", () => {
    const s = openStill()
    pointer(s.canvas, "pointerdown", 100, 100)
    pointer(s.canvas, "pointermove", 140, 100)
    pointer(s.canvas, "pointerup", 140, 100)
    s.advance(DOUBLE_MS * 2)
    expect(s.gestures).toEqual([])
    tap(s)
    s.advance(100)
    pointer(s.canvas, "pointerdown", 100, 100)
    pointer(s.canvas, "pointermove", 160, 120)
    pointer(s.canvas, "pointerup", 160, 120)
    // The tap would undo the turn just made.
    s.advance(DOUBLE_MS * 2)
    expect(s.gestures).toEqual([])
    expect(Math.abs(s.turn()[3]!)).toBeLessThan(1 - 1e-6)
    s.handle.dispose()
  })

  it("never takes two fingers (a pinch) for a tap, and drops a waiting tap", () => {
    const s = openStill()
    pointer(s.canvas, "pointerdown", 100, 100, 1)
    pointer(s.canvas, "pointerdown", 200, 200, 2)
    pointer(s.canvas, "pointerup", 200, 200, 2)
    pointer(s.canvas, "pointerup", 100, 100, 1)
    s.advance(DOUBLE_MS * 2)
    expect(s.gestures).toEqual([])
    tap(s)
    s.advance(60)
    pointer(s.canvas, "pointerdown", 100, 100, 1)
    pointer(s.canvas, "pointerdown", 200, 200, 2)
    pointer(s.canvas, "pointerup", 200, 200, 2)
    pointer(s.canvas, "pointerup", 100, 100, 1)
    s.advance(DOUBLE_MS * 2)
    expect(s.gestures).toEqual([])
    expect(s.timers.size).toBe(0)
    s.handle.dispose()
  })

  it("takes the press that puts the gestures card away for no tap, though a drag still turns", () => {
    const s = start({ ...state, mode: "open", playing: false, helpOpen: true })
    s.runFrame(DOLLY_MS + 10)
    tap(s)
    s.advance(DOUBLE_MS * 2)
    expect(s.gestures).toEqual([])
    pointer(s.canvas, "pointerdown", 100, 100)
    pointer(s.canvas, "pointermove", 160, 100)
    pointer(s.canvas, "pointerup", 160, 100)
    s.runFrame()
    expect(Math.abs(s.turn()[3]!)).toBeLessThan(1 - 1e-6)
    // The page hears the press first, so the card can be gone by the time
    // the canvas hears it: that press is still no tap.
    s.handle.update({ ...state, mode: "open", playing: false })
    tap(s)
    s.advance(DOUBLE_MS * 2)
    expect(s.gestures).toEqual([])
    // Once it's away, a tap is a tap.
    s.advance(200)
    tap(s)
    s.advance(DOUBLE_MS * 2)
    expect(s.gestures).toEqual(["Tap"])
    s.handle.dispose()
  })

  it("takes no taps behind the opening's words or on a page, and drops a waiting one on closing", () => {
    for (const mode of ["opening", "inline"] as const) {
      const s = start({ ...state, mode, playing: false })
      tap(s)
      s.advance(DOUBLE_MS * 2)
      expect(s.gestures).toEqual([])
      s.handle.dispose()
    }
    const s = openStill()
    tap(s)
    s.handle.update({ ...state, mode: "opening", playing: false })
    s.advance(DOUBLE_MS * 2)
    expect(s.gestures).toEqual([])
    expect(s.timers.size).toBe(0)
    s.handle.dispose()
  })

  it("eases back to the starting angle on Reset view, over RESET_MS", () => {
    const s = openStill()
    const key = (k: string) => {
      const event = new Event("keydown", { cancelable: true }) as Event & { key: string }
      Object.assign(event, { key: k, altKey: false, ctrlKey: false, metaKey: false })
      s.canvas.dispatchEvent(event)
    }
    key("ArrowLeft")
    key("ArrowUp")
    s.runFrame()
    const turned = s.turn()
    expect(Math.abs(turned[3]!)).toBeLessThan(0.99)
    s.handle.update({ ...state, mode: "open", playing: false, resetView: 1 })
    s.runFrame(RESET_MS / 2)
    const mid = s.turn()
    expect(Math.abs(mid[3]!)).toBeGreaterThan(Math.abs(turned[3]!))
    expect(Math.abs(mid[3]!)).toBeLessThan(1 - 1e-6)
    s.runFrame(RESET_MS)
    const [x, y, z, w] = s.turn()
    ;[x!, y!, z!].forEach((v) => expect(v).toBeCloseTo(0, 9))
    expect(w).toBeCloseTo(1, 9)
    // Then it rests.
    expect(s.frames.size).toBe(0)
    s.handle.dispose()
  })

  it("resets at once with reduced motion", () => {
    const s = start({ ...state, mode: "open", playing: false, reduced: true })
    s.runFrame()
    const event = new Event("keydown", { cancelable: true }) as Event & { key: string }
    Object.assign(event, { key: "ArrowRight", altKey: false, ctrlKey: false, metaKey: false })
    s.canvas.dispatchEvent(event)
    s.handle.update({ ...state, mode: "open", playing: false, reduced: true, resetView: 1 })
    s.runFrame()
    expect(s.turn()[3]).toBeCloseTo(1, 9)
    s.handle.dispose()
  })

  it("re-reads the site's colours when the theme changes", () => {
    const s = start({ ...state, playing: false })
    s.runFrame()
    expect(s.palettes()).toBe(1)
    s.changePalette()
    expect(s.palettes()).toBe(2)
    expect(s.frames.size).toBe(1)
  })
})

describe("the camera's move", () => {
  it("takes as long as the words take to dissolve (--dur-dolly in styles.css)", () => {
    const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8")
    expect(css).toContain(`--dur-dolly: ${DOLLY_MS}ms;`)
  })
})

describe("lineColours", () => {
  it("makes both tetrahedra Kun's green on the light theme, and leaves the dark theme as it was", () => {
    const light = { qian: "#8b6914", kun: "#2d4a3e", background: "#f4f1ec", dark: false }
    expect(lineColours(light)).toEqual({ qian: "#2d4a3e", kun: "#2d4a3e", light: "#8b6914" })
    const dark = { qian: "#c9a84c", kun: "#5bc4a0", background: "#0f1115", dark: true }
    expect(lineColours(dark)).toEqual({ qian: "#c9a84c", kun: "#5bc4a0", light: "#c9a84c" })
  })
})

describe("the faces' sheen", () => {
  // The faces of the joined star, turned as it turns, in the camera's space,
  // and whether each faces the camera (its outside toward the viewer).
  const facesAt = (t: number) => {
    const pose = poseAt(t)
    const toCamera = (v: Vec3): Vec3 => [v[0], v[1], v[2] - NEAR_DISTANCE]
    return [pose.qianCorners, pose.kunCorners].flatMap((all) => {
      const corners = all.map(toCamera)
      const middle = scale(corners.reduce(add), 1 / 4)
      return FACES.map((face) => {
        const [pa, pb, pc] = face.map((k) => corners[k]!) as [Vec3, Vec3, Vec3]
        const normal = cross(sub(pb, pa), sub(pc, pa))
        const centre = scale(add(add(pa, pb), pc), 1 / 3)
        const outward = dot(normal, sub(centre, middle)) > 0 ? normal : scale(normal, -1)
        return { normal, centre, corners: [pa, pb, pc], visible: dot(outward, scale(centre, -1)) > 0 }
      })
    })
  }

  it("lights each face differently, so the shape reads in 3D", () => {
    for (const dark of [true, false]) {
      const values = facesAt(30).filter((f) => f.visible).map(({ centre, normal }) => sheenAt(normal, centre, sheenFor(dark)))
      const amounts = values.map((v) => v.add - v.darken)
      const distinct = new Set(amounts.map((a) => a.toFixed(3)))
      expect(distinct.size).toBe(values.length)
      expect(values.length).toBeGreaterThanOrEqual(3)
    }
  })

  it("shows a gradient across the faces turned to the light, not one flat shade", () => {
    for (const t of [26, 30, 34, DURATION]) {
      const visible = facesAt(t).filter((f) => f.visible)
      const spreads = visible.map(({ normal, corners }) => {
        const at = corners.map((p) => sheenAt(normal, p, SHEEN.onDark).add)
        return Math.max(...at) - Math.min(...at)
      })
      // At least half of them, the ones turned toward the light (a face
      // turned away rests darker and nearly even).
      expect(spreads.filter((d) => d > 2e-3).length).toBeGreaterThanOrEqual(visible.length / 2)
    }
  })

  it("stays subtle: the faces stay dark on the dark theme and pale on the light", () => {
    for (const { normal, centre, corners } of facesAt(30)) {
      for (const p of [centre, ...corners]) {
        const dark = sheenAt(normal, p, SHEEN.onDark)
        expect(dark.add).toBeLessThanOrEqual(SHEEN.onDark.lift + SHEEN.onDark.gloss)
        expect(dark.darken).toBe(0)
        const light = sheenAt(normal, p, SHEEN.onLight)
        expect(light.darken).toBeLessThanOrEqual(SHEEN.onLight.shade)
      }
    }
    // Lit from whichever side faces the camera.
    expect(sheenAt([0, 0, 1], [0, 0, -7], SHEEN.onDark)).toEqual(sheenAt([0, 0, -1], [0, 0, -7], SHEEN.onDark))
  })
})

describe("isDark", () => {
  it("tells the dark theme's background from the light one's", () => {
    expect(isDark("#0f1115")).toBe(true)
    expect(isDark("#f4f1ec")).toBe(false)
    expect(isDark("not a colour")).toBe(false)
  })
})

describe("isSoftware", () => {
  const gl = (name: string, withInfo = true) =>
    ({
      RENDERER: 1,
      getExtension: () => (withInfo ? { UNMASKED_RENDERER_WEBGL: 2 } : null),
      getParameter: (p: number) => (p === 2 ? name : "WebKit WebGL")
    }) as unknown as WebGLRenderingContext

  it("spots renderers that draw on the CPU", () => {
    expect(isSoftware(gl("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)"))).toBe(true)
    expect(isSoftware(gl("llvmpipe (LLVM 15.0.7, 256 bits)"))).toBe(true)
    expect(isSoftware(gl("ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)"))).toBe(false)
    expect(isSoftware(gl("Adreno (TM) 610"))).toBe(false)
    expect(isSoftware(gl("anything", false))).toBe(false)
  })
})
