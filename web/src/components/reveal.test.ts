import { readFileSync } from "node:fs"
import { assert, describe, it } from "vitest"
import { IN_VIEW_SHARE, REVEAL_CLASS, REVEALED_CLASS, type RevealEnv, startReveal } from "./reveal.ts"

// A section at `top` px, recording the classes added to it.
const section = (top: number) => {
  const classes: Array<string> = []
  return { classes, node: { classList: { add: (name: string) => void classes.push(name) }, getBoundingClientRect: () => ({ top }) } }
}

// An IntersectionObserver stand-in: `enter()` brings the observed node into view.
const fakeObserver = () => {
  let onEnter: (() => void) | undefined
  let observing = 0
  let stopped = 0
  const observe: RevealEnv["observe"] = (_node, f) => {
    onEnter = f
    observing++
    return () => void stopped++
  }
  return { observe, enter: () => onEnter?.(), observing: () => observing, stopped: () => stopped }
}

const env = (over: Partial<RevealEnv> = {}): RevealEnv => ({ reducedMotion: false, viewportHeight: 800, observe: fakeObserver().observe, ...over })

describe("reveal on scroll", () => {
  it("hides a section below the fold until it enters the screen, then shows it for good", () => {
    const { classes, node } = section(1200)
    const io = fakeObserver()
    const stop = startReveal(node, env({ observe: io.observe }))
    assert.deepStrictEqual(classes, [REVEAL_CLASS])
    io.enter()
    assert.deepStrictEqual(classes, [REVEAL_CLASS, REVEALED_CLASS])
    assert.strictEqual(io.stopped(), 1)
    // Once: entering again changes nothing.
    io.enter()
    assert.deepStrictEqual(classes, [REVEAL_CLASS, REVEALED_CLASS])
    stop()
  })

  it("adds no class at all with reduced motion", () => {
    const { classes, node } = section(1200)
    const io = fakeObserver()
    startReveal(node, env({ reducedMotion: true, observe: io.observe }))
    assert.deepStrictEqual(classes, [])
    assert.strictEqual(io.observing(), 0)
  })

  it("leaves content shown where IntersectionObserver is missing", () => {
    const { classes, node } = section(1200)
    startReveal(node, env({ observe: undefined }))
    assert.deepStrictEqual(classes, [])
  })

  it("never hides a section already in view when the page loads", () => {
    const { classes, node } = section(800 * IN_VIEW_SHARE - 1)
    startReveal(node, env())
    assert.deepStrictEqual(classes, [])
  })

  it("stops watching when the section goes away", () => {
    const { classes, node } = section(1200)
    const io = fakeObserver()
    const stop = startReveal(node, env({ observe: io.observe }))
    stop()
    assert.strictEqual(io.stopped(), 1)
    io.enter()
    assert.deepStrictEqual(classes, [REVEAL_CLASS])
  })
})

describe("reveal styles", () => {
  it("hide a section only on screen and without reduced motion, so printing shows everything", () => {
    const css = readFileSync(new URL("../pages/Home.css", import.meta.url), "utf8")
    const hiding = css.indexOf(".home-section.reveal {")
    assert.isAbove(hiding, -1)
    const media = css.lastIndexOf("@media", hiding)
    assert.strictEqual(css.slice(media, css.indexOf("{", media)).trim(), "@media screen and (prefers-reduced-motion: no-preference)")
  })
})
