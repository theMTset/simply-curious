import { afterEach, expect, it, vi } from "vitest"
import { holdViewportHeight, resizeCanvas, STABLE_LVH, stableViewportHeight } from "./canvasSize.ts"

it("ignores mobile toolbar movement but honors rotation and large changes", () => {
  expect(resizeCanvas(390, 820, 390, 740, true)).toBe(false)
  expect(resizeCanvas(390, 820, 390, 530, true)).toBe(true)
  expect(resizeCanvas(390, 820, 820, 390, true)).toBe(true)
  expect(resizeCanvas(390, 820, 390, 818, false)).toBe(true)
  expect(resizeCanvas(390, 820, 0, 0, true)).toBe(false)
})

// A phone, as far as `holdViewportHeight` looks: a coarse pointer, a probe
// whose height is 100lvh, and the window's resize event.
const phone = (coarse: boolean) => {
  const screen = { width: 390, lvh: 844 }
  const vars = new Map<string, string>()
  const listeners: Array<() => void> = []
  const probe = { style: { cssText: "" }, setAttribute: () => {}, remove: vi.fn(), get offsetHeight() { return screen.lvh } }
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: coarse && q === "(pointer: coarse)" }))
  vi.stubGlobal("document", {
    createElement: () => probe,
    body: { appendChild: () => {} },
    documentElement: {
      style: { setProperty: (k: string, v: string) => vars.set(k, v), removeProperty: (k: string) => vars.delete(k) }
    }
  })
  vi.stubGlobal("window", {
    get innerWidth() { return screen.width },
    innerHeight: 700,
    addEventListener: (_: string, f: () => void) => listeners.push(f),
    removeEventListener: () => {}
  })
  const resize = (width: number, lvh: number) => {
    screen.width = width
    screen.lvh = lvh
    listeners.forEach((f) => f())
  }
  return { vars, probe, resize }
}

afterEach(() => vi.unstubAllGlobals())

it("holds the large viewport's height while a phone's toolbar slides, and measures again on rotation", () => {
  const { vars, probe, resize } = phone(true)
  const stop = holdViewportHeight()
  expect(probe.style.cssText).toContain("height:100lvh")
  expect(vars.get(STABLE_LVH)).toBe("844px")
  expect(stableViewportHeight()).toBe(844)
  resize(390, 774)
  expect(vars.get(STABLE_LVH)).toBe("844px")
  resize(844, 390)
  expect(vars.get(STABLE_LVH)).toBe("390px")
  expect(stableViewportHeight()).toBe(390)
  stop()
  expect(vars.has(STABLE_LVH)).toBe(false)
  expect(probe.remove).toHaveBeenCalled()
  expect(stableViewportHeight()).toBe(700)
})

it("leaves desktops to the CSS, so their resizes are real", () => {
  const { vars } = phone(false)
  holdViewportHeight()()
  expect(vars.size).toBe(0)
  expect(stableViewportHeight()).toBe(700)
})
