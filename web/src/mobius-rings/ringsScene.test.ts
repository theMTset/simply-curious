import { describe, expect, it } from "vitest"
import { type RingsHost, type RingsRenderer, type RingsState, startRings, traceStep } from "./ringsScene.ts"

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
  const host: RingsHost = {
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
  return { host, log, frames, watching, runFrame, setVisible: (v: boolean) => visibility(v) }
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
  resetView: 0
}

describe("startRings", () => {
  it("draws each frame while on screen, and lets everything go when disposed", () => {
    const fake = fakeHost()
    const canvas = new FakeCanvas()
    const rings = startRings(canvas as unknown as HTMLCanvasElement, state, fake.host)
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

    rings.update({ ...state, n: 6, k: 3, cut: true, resetView: 1 })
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

  it("turns and zooms with the keyboard while focused", () => {
    const fake = fakeHost()
    const canvas = new FakeCanvas()
    const rings = startRings(canvas as unknown as HTMLCanvasElement, { ...state, autoRotate: false }, fake.host)
    const key = (k: string) => {
      const event = new Event("keydown", { cancelable: true }) as Event & { key: string }
      Object.assign(event, { key: k, altKey: false, ctrlKey: false, metaKey: false })
      canvas.dispatchEvent(event)
      return event.defaultPrevented
    }
    expect(key("ArrowLeft")).toBe(true)
    expect(key("+")).toBe(true)
    expect(key("Tab")).toBe(false)
    rings.dispose()
  })

  it("zooms with the wheel only while focused, so the page scrolls past it", () => {
    const fake = fakeHost()
    const canvas = new FakeCanvas()
    const rings = startRings(canvas as unknown as HTMLCanvasElement, { ...state, autoRotate: false }, fake.host)
    const wheel = () => {
      const event = new Event("wheel", { cancelable: true })
      Object.assign(event, { deltaY: 100, deltaMode: 0, clientX: 0, clientY: 0 })
      canvas.dispatchEvent(event)
      return event.defaultPrevented
    }
    expect(wheel()).toBe(false)
    canvas.ownerDocument.activeElement = canvas
    expect(wheel()).toBe(true)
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
