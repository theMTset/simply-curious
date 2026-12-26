import { readFileSync } from "node:fs"
import { assert, describe, it } from "vitest"
import { SHOW_PRESETS } from "./MobiusRings.ts"

// The rules that keep the full-screen ring and its count together, and the
// bar one size, read from the stylesheet (measured in a browser too, Dec 23).
const css = readFileSync(new URL("./MobiusRings.css", import.meta.url), "utf8")
const rule = (selector: string) => {
  const at = css.indexOf(`${selector} {`)
  assert.isAbove(at, -1, selector)
  return css.slice(at, css.indexOf("}", at))
}

describe("MobiusRings.css", () => {
  it("gives the count the canvas's own box on phones: the held height, so it sits on the ring's centre as the toolbar slides", () => {
    const phones = css.slice(css.indexOf("@media (pointer: coarse) {"))
    const shared = rule(".mobius-full-stage .mobius-canvas, .mobius-full-stage .mobius-count")
    assert.include(phones, shared)
    assert.include(shared, "height: calc(var(--stable-lvh, 100lvh) - (100dvh - 100%)); bottom: auto;")
    // Elsewhere both fill the stage, centred the same way.
    assert.include(rule(".mobius-full-stage .mobius-count"), "position: absolute; inset: 0; margin: 0;")
  })

  it("centres that box in the stage in the browser's full screen, which is taller than the held height", () => {
    const phones = css.slice(css.indexOf("@media (pointer: coarse) {"))
    const full = rule(".mobius-full:fullscreen .mobius-full-stage :is(.mobius-canvas, .mobius-count)")
    assert.include(phones, full)
    // Same height (no resize, so no stretched frame), centred: top and
    // bottom set, margins auto.
    assert.include(full, "top: 0; bottom: 0; margin: auto 0;")
    assert.notInclude(full, "height")
  })

  it("keeps the split's place for the circle, so the bar keeps its size and layout", () => {
    const split = rule(".mobius-split")
    const space = rule(".mobius-split-space")
    for (const part of ["min-height: 2.75rem", "min-width: 7rem", "margin-right: auto"]) {
      assert.include(split, part)
      assert.include(space, part)
    }
    // The circle's presets row, which grew the bar, stays hidden for now.
    assert.isFalse(SHOW_PRESETS)
  })
})
