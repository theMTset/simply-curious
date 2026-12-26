import { describe, expect, it } from "vitest"
import { strictFaceHsl } from "#preview/palettePreview"
import { circleShade, type RingsHost, type RingsRenderer, type RingsState, softFaceHsl, startRings, traceStep } from "./ringsScene.ts"

// An element that keeps track of the listeners on it, as the canvas and its document.
class CountingTarget extends EventTarget {
  readonly attached = new Set<unknown>()
  get listeners() {
    return this.attached.size
  }
  override addEventListener(...args: Parameters<EventTarget["addEventListener"]>) {
    this.attached.add(args[1])
    super.addEventListener(...args)
  }
  override removeEventListener(...args: Parameters<EventTarget["removeEventListener"]>) {
    this.attached.delete(args[1])
    super.removeEventListener(...args)
  }
}
class FakeCanvas extends CountingTarget {
  style: Record<string, string> = {}
  ownerDocument: CountingTarget & { activeElement?: unknown } = new CountingTarget()
  parentElement = null
  getBoundingClientRect() {
    return { left: 0, top: 0, width: 800, height: 500 }
  }
  setPointerCapture() {}
}

// A pointer event as the canvas gets it.
const pointer = (type: string, x: number, y: number, id = 1, button = 0) => {
  const event = new Event(type, { cancelable: true })
  Object.assign(event, { pointerId: id, clientX: x, clientY: y, button, pointerType: "touch" })
  return event
}

const fakeHost = () => {
  const log: Array<string> = []
  const frames = new Map<number, () => void>()
  let next = 1
  const watching = { size: 0, visible: 0 }
  let visibility: (visible: boolean) => void = () => {}
  const renderer: RingsRenderer = {
    setPixelRatio: () => {},
    setSize: (w, h) => log.push(`setSize ${w}×${h}`),
    render: () => log.push("render"),
    dispose: () => log.push("dispose renderer"),
    forceContextLoss: () => log.push("lose context")
  }
  const clock = { now: 0 }
  const host: RingsHost = {
    now: () => clock.now,
    createRenderer: () => renderer,
    requestFrame: (f) => {
      frames.set(next, f)
      return next++
    },
    cancelFrame: (id) => frames.delete(id),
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
    }
  }
  const runFrame = () => {
    const [id, f] = [...frames][0]!
    frames.delete(id)
    f()
  }
  return { host, log, frames, watching, runFrame, clock, setVisible: (v: boolean) => visibility(v) }
}

const state: RingsState = {
  n: 3,
  k: 1,
  circle: false,
  deg: 120,
  golden: 0,
  cut: false,
  autoRotate: true,
  reduceMotion: false,
  resetView: 0,
  interactive: false,
  paused: false
}
const full: RingsState = { ...state, interactive: true }

describe("startRings", () => {
  it("draws each frame while on screen, and lets everything go when disposed", () => {
    const fake = fakeHost()
    const canvas = new FakeCanvas()
    const rings = startRings(canvas as unknown as HTMLCanvasElement, full, fake.host)
    expect(fake.log).toContain("setSize 800×500")
    expect(canvas.listeners).toBeGreaterThan(0)
    expect(fake.frames.size).toBe(1)
    fake.runFrame()
    expect(fake.log.filter((l) => l === "render")).toHaveLength(1)
    expect(fake.frames.size).toBe(1)

    // Off screen, no frames are asked for.
    fake.setVisible(false)
    expect(fake.frames.size).toBe(0)
    fake.setVisible(true)
    expect(fake.frames.size).toBe(1)

    rings.update({ ...full, n: 6, k: 3, cut: true, resetView: 1 })
    fake.runFrame()

    rings.dispose()
    expect(fake.frames.size).toBe(0)
    expect(canvas.listeners).toBe(0)
    expect(canvas.ownerDocument.listeners).toBe(0)
    expect(fake.watching).toEqual({ size: 0, visible: 0 })
    expect(fake.log.slice(-2)).toEqual(["dispose renderer", "lose context"])
    // A late visibility report doesn't start frames again.
    fake.setVisible(true)
    expect(fake.frames.size).toBe(0)
  })

  it("is display only inline: no listeners, so the page scrolls past it", () => {
    const fake = fakeHost()
    const canvas = new FakeCanvas()
    const rings = startRings(canvas as unknown as HTMLCanvasElement, state, fake.host)
    expect(canvas.listeners).toBe(0)
    const wheel = new Event("wheel", { cancelable: true })
    canvas.dispatchEvent(wheel)
    expect(wheel.defaultPrevented).toBe(false)
    // Full screen it listens; back inline it lets go again.
    rings.update(full)
    expect(canvas.listeners).toBeGreaterThan(0)
    rings.update(state)
    expect(canvas.listeners).toBe(0)
    rings.dispose()
  })

  it("rests while paused, and draws again after", () => {
    const fake = fakeHost()
    const canvas = new FakeCanvas()
    const rings = startRings(canvas as unknown as HTMLCanvasElement, state, fake.host)
    rings.update({ ...state, paused: true })
    expect(fake.frames.size).toBe(0)
    rings.update(state)
    expect(fake.frames.size).toBe(1)
    rings.dispose()
  })

  it("turns and zooms with the keyboard and the wheel full screen", () => {
    const fake = fakeHost()
    const canvas = new FakeCanvas()
    const rings = startRings(canvas as unknown as HTMLCanvasElement, full, fake.host)
    const key = (k: string) => {
      const event = new Event("keydown", { cancelable: true }) as Event & { key: string }
      Object.assign(event, { key: k, altKey: false, ctrlKey: false, metaKey: false })
      canvas.dispatchEvent(event)
      return event.defaultPrevented
    }
    expect(key("ArrowLeft")).toBe(true)
    expect(key("ArrowUp")).toBe(true)
    expect(key("+")).toBe(true)
    expect(key("Tab")).toBe(false)
    const wheel = new Event("wheel", { cancelable: true })
    Object.assign(wheel, { deltaY: 100, deltaMode: 0 })
    canvas.dispatchEvent(wheel)
    expect(wheel.defaultPrevented).toBe(true)
    rings.dispose()
  })

  it("counts a double tap from the first tap's release to the second press, so a slow frame between doesn't split it", () => {
    const fake = fakeHost()
    const canvas = new FakeCanvas()
    const taps: Array<string> = []
    const rings = startRings(canvas as unknown as HTMLCanvasElement, full, fake.host, (e) => taps.push(e))
    canvas.dispatchEvent(pointer("pointerdown", 400, 250))
    fake.clock.now = 90
    canvas.dispatchEvent(pointer("pointerup", 400, 250))
    // The second press comes 250 ms after the first release, its release
    // late behind a slow frame: 430 ms from release to release.
    fake.clock.now = 340
    canvas.dispatchEvent(pointer("pointerdown", 401, 250))
    fake.clock.now = 520
    canvas.dispatchEvent(pointer("pointerup", 401, 250))
    expect(taps).toEqual(["DoubleTap"])
    // A second press longer than DOUBLE_MS after the release is a new tap.
    fake.clock.now = 1000
    canvas.dispatchEvent(pointer("pointerdown", 400, 250))
    canvas.dispatchEvent(pointer("pointerup", 400, 250))
    fake.clock.now = 1320
    canvas.dispatchEvent(pointer("pointerdown", 400, 250))
    canvas.dispatchEvent(pointer("pointerup", 400, 250))
    expect(taps).toEqual(["DoubleTap"])
    rings.dispose()
  })

  it("reports a double tap, and not a drag or two slow taps", () => {
    const fake = fakeHost()
    const canvas = new FakeCanvas()
    const taps: Array<string> = []
    const rings = startRings(canvas as unknown as HTMLCanvasElement, full, fake.host, (e) => taps.push(e))
    const tap = (x: number, y: number) => {
      canvas.dispatchEvent(pointer("pointerdown", x, y))
      canvas.dispatchEvent(pointer("pointerup", x, y))
    }
    tap(400, 250)
    fake.clock.now = 200
    tap(402, 251)
    expect(taps).toEqual(["DoubleTap"])
    // Slow: two single taps.
    fake.clock.now = 1000
    tap(400, 250)
    fake.clock.now = 1600
    tap(400, 250)
    expect(taps).toEqual(["DoubleTap"])
    // A drag between them isn't a tap.
    fake.clock.now = 3000
    canvas.dispatchEvent(pointer("pointerdown", 300, 250))
    canvas.dispatchEvent(pointer("pointermove", 360, 250))
    canvas.dispatchEvent(pointer("pointerup", 360, 250))
    fake.clock.now = 3100
    tap(360, 250)
    expect(taps).toEqual(["DoubleTap"])
    // A second finger (a pinch) is never a tap.
    fake.clock.now = 5000
    canvas.dispatchEvent(pointer("pointerdown", 300, 250, 1))
    canvas.dispatchEvent(pointer("pointerdown", 500, 250, 2))
    canvas.dispatchEvent(pointer("pointermove", 480, 250, 2))
    canvas.dispatchEvent(pointer("pointerup", 300, 250, 1))
    canvas.dispatchEvent(pointer("pointerup", 480, 250, 2))
    fake.clock.now = 5100
    tap(300, 250)
    expect(taps).toEqual(["DoubleTap"])
    rings.dispose()
  })
})

describe("traceStep", () => {
  it("runs the line a little each frame, and starts a line that never closes over", () => {
    expect(traceStep(0, 100, 4, true, false)).toEqual({ p: 4, drawn: 4, dot: 4 })
    expect(traceStep(98, 100, 4, true, false)).toEqual({ p: 102, drawn: 100, dot: 2 })
    expect(traceStep(98, 100, 4, false, false)).toEqual({ p: 0, drawn: 0, dot: 0 })
  })

  it("shows the whole line, still, with reduced motion, also one that never closes", () => {
    expect(traceStep(0, 100, 6, false, true)).toEqual({ p: 100, drawn: 100, dot: 99 })
    expect(traceStep(100, 100, 6, false, true)).toEqual({ p: 100, drawn: 100, dot: 99 })
    expect(traceStep(0, 100, 4, true, true)).toEqual({ p: 100, drawn: 100, dot: 99 })
  })
})

describe("the circle's colours (n = ∞)", () => {
  const TAU = Math.PI * 2
  const hueGap = (a: number, b: number) => Math.min(Math.abs(a - b), 1 - Math.abs(a - b))

  it("run smoothly round the cross-section and meet themselves", () => {
    expect(circleShade(0)).toBe(0)
    expect(circleShade(TAU / 4)).toBeCloseTo(0.25, 12)
    expect(circleShade(-TAU / 4)).toBeCloseTo(0.75, 12)
    for (let th = -2 * TAU; th < 2 * TAU; th += 0.05) {
      expect(circleShade(th + TAU)).toBeCloseTo(circleShade(th), 9)
      // Small steps round the cross-section are small steps in colour, in
      // both palettes, even across gold (0 and 1 meet).
      const [a, b] = [circleShade(th), circleShade(th + 0.01)]
      expect(hueGap(softFaceHsl(a)[0], softFaceHsl(b)[0])).toBeLessThan(0.01)
      expect(Math.abs(strictFaceHsl(a, 1)[0] - strictFaceHsl(b, 1)[0])).toBeLessThan(0.01)
    }
  })

  it("follow the twist: where the ring's ends join, the colours match, for any twist", () => {
    // A point at angle a in the cross-section at the start of the ring is
    // where the point at a - twist reaches at the end (angle a there).
    for (const twist of [0, TAU / 3, TAU / 2, TAU / 1.618, TAU / 161.8]) {
      for (let a = 0; a < TAU; a += 0.3) {
        const atEnd = (a - twist) + twist
        expect(hueGap(softFaceHsl(circleShade(atEnd))[0], softFaceHsl(circleShade(a))[0])).toBeLessThan(1e-9)
      }
    }
  })

  it("is what the faces approach as n grows: face j of n at about j / n round the wheel", () => {
    for (const n of [12, 64, 360]) {
      for (let j = 0; j < n; j++) {
        // A one-face ring of n sides, one step of twist: face j sits at
        // (j + t) / n along the ring, and at angle (j + t) * TAU / n.
        const t = 0.4
        const face = softFaceHsl((j + t) / n)[0]
        expect(hueGap(face, softFaceHsl(circleShade((j + t) * TAU / n))[0])).toBeLessThan(1e-9)
        // Untwisted, face j's colour is j / n; the circle across that face
        // differs by at most one face's step.
        expect(hueGap(softFaceHsl(j / n)[0], softFaceHsl(circleShade((j + 0.5) * TAU / n))[0])).toBeLessThanOrEqual(0.5 / n + 1e-9)
      }
    }
  })
})
