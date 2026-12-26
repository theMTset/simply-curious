import { describe, expect, it } from "vitest"
import { startVisibleTop, VISIBLE_TOP, visibleTop, type VisualViewportLike } from "./visibleTop.ts"

const fakeViewport = (offsetTop: number) => {
  const listeners = new Set<() => void>()
  const viewport = {
    offsetTop,
    addEventListener: (_: string, l: () => void) => void listeners.add(l),
    removeEventListener: (_: string, l: () => void) => void listeners.delete(l)
  }
  return { viewport: viewport as VisualViewportLike & { offsetTop: number }, listeners }
}

const fakeNode = () => {
  const props = new Map<string, string>()
  return { props, style: { setProperty: (n: string, v: string) => void props.set(n, v), removeProperty: (n: string) => void props.delete(n) } }
}

describe("the visible top of a full screen view", () => {
  it("is how far down the visible part starts, in whole pixels, never negative", () => {
    expect(visibleTop(0)).toBe(0)
    expect(visibleTop(56.4)).toBe(56)
    expect(visibleTop(-3)).toBe(0)
    expect(visibleTop(Number.NaN)).toBe(0)
  })

  it("follows the visual viewport while mounted, and cleans up after", () => {
    const { viewport, listeners } = fakeViewport(0)
    const node = fakeNode()
    const stop = startVisibleTop(node, viewport)
    expect(node.props.get(VISIBLE_TOP)).toBe("0px")
    viewport.offsetTop = 48
    listeners.forEach((l) => l())
    expect(node.props.get(VISIBLE_TOP)).toBe("48px")
    stop()
    expect(listeners.size).toBe(0)
    expect(node.props.has(VISIBLE_TOP)).toBe(false)
  })

  it("does nothing without a visual viewport", () => {
    const node = fakeNode()
    startVisibleTop(node, undefined)()
    expect(node.props.size).toBe(0)
  })
})
