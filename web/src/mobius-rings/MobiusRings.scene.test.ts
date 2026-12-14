import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import { MobiusRings, REDUCED_MOTION, RenderRings, type RingsStatus } from "./MobiusRings.ts"

const props = { id: "rings" }
const args = {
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
const status = HtmlLocator.role("status")
const button = (name: string) => HtmlLocator.role("button", { name })

describe("MobiusRings", () => {
  it.effect("draws the ring with a text alternative and the readout", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(MobiusRings, props)
      s.expectMount(RenderRings(args))
        .expect(HtmlLocator.role("img")).toHaveAttribute(
          "aria-label",
          "A ring with a 3-sided cross-section, twisted 120° before its ends join: its faces merge into 1 face. A pink line runs along one face."
        )
        .expect(status).toHaveText("1 facen = 3 · twist 1 × 120° = 120° · gcd(3, 1) = 1")
        .expect(Locator.text("Loading the 3D ring…")).toExist()
        .mounted(RenderRings, "Running" satisfies RingsStatus)
        .expect(Locator.text("Loading the 3D ring…")).toBeAbsent()
        .expect(Locator.attr("id", "rings-hint")).toHaveText(
          "Drag to rotate · pinch to zoom, or click the ring and scroll · two fingers or right-drag to move. With the ring focused, arrow keys turn it and + and − zoom."
        )
    }))

  it.effect("passes every control to the scene", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(MobiusRings, props)
      s.expectMount(RenderRings(args))
        .click(button("4"))
        .expect(button("4")).toHaveAttribute("aria-pressed", "true")
        .expectMount(RenderRings({ ...args, n: 4 }))
        .fire(HtmlLocator.role("combobox", { name: "Twist in steps" }), "change", { value: "2" })
        .expectMount(RenderRings({ ...args, n: 4, k: 2 }))
        .expect(status).toHaveText("2 facesn = 4 · twist 2 × 90° = 180° · gcd(4, 2) = 2")
        .click(button("Cut it"))
        .expectMount(RenderRings({ ...args, n: 4, k: 2, cut: true }))
        .expect(status).toHaveText("2 piecesn = 4 · twist 2 × 90° = 180° · gcd(4, 2) = 2")
        .expect(button("Rejoin")).toExist()
        .click(button("Auto-rotate"))
        .expect(button("Auto-rotate")).toHaveAttribute("aria-pressed", "false")
        .expectMount(RenderRings({ ...args, n: 4, k: 2, cut: true, autoRotate: false }))
        .click(button("Reset view"))
        .expectMount(RenderRings({ ...args, n: 4, k: 2, cut: true, autoRotate: false, resetView: 1 }))
    }))

  it.effect("turns the ring into a circle with preset twists and no cut", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(MobiusRings, props)
      s.expectMount(RenderRings(args))
        .click(button("Infinite: a circle"))
        .expectMount(RenderRings({ ...args, circle: true, golden: 360 / ((1 + Math.sqrt(5)) / 2 * 100) }))
        .expect(button("Cut it")).toBeAbsent()
        .expect(status).toHaveText("Never closesn = ∞ (circle) · twist 2.22° (irrational)")
        .click(button("120°"))
        .expectMount(RenderRings({ ...args, circle: true }))
        .expect(status).toHaveText("Closes in 3 lapsn = ∞ (circle) · twist 120° = 1/3 turn")
        .type(HtmlLocator.role("slider", { name: "Twist before joining" }), "90")
        .expectMount(RenderRings({ ...args, circle: true, deg: 90 }))
        .expect(HtmlLocator.role("slider")).toHaveAttribute("aria-valuetext", "90°")
    }))

  it.effect("opens and closes the options on a small screen", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(MobiusRings, props)
      const toggle = HtmlLocator.role("button", { name: /Options/ })
      s.expectMount(RenderRings(args))
        .expect(toggle).toHaveAttribute("aria-expanded", "false")
        .expect(toggle).toHaveAttribute("aria-controls", "rings-options")
        .click(toggle)
        .expect(toggle).toHaveAttribute("aria-expanded", "true")
    }))

  it.effect("starts still for reduced motion", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(MobiusRings, props)
      s.expectMount(RenderRings(args))
        .mediaQuery(REDUCED_MOTION, true)
        .expectMount(RenderRings({ ...args, autoRotate: false, reduceMotion: true }))
        .expect(button("Auto-rotate")).toHaveAttribute("aria-pressed", "false")
    }))

  it.effect("explains the ring when the browser has no WebGL, and keeps the readout", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(MobiusRings, props)
      s.expectMount(RenderRings(args))
        .mounted(RenderRings, "NoWebGL" satisfies RingsStatus)
        .expect(HtmlLocator.role("img")).toBeAbsent()
        .expect(HtmlLocator.role("note")).toHaveText(
          "This browser can't draw the 3D ring here. The readout and the notes below still follow every change. A ring with a 3-sided cross-section, twisted 120° before its ends join: its faces merge into 1 face. A pink line runs along one face."
        )
        .click(button("2"))
        .expect(status).toHaveText("1 facen = 2 · twist 1 × 180° = 180° · gcd(2, 1) = 1")
    }))

  it.effect("says so when the 3D ring can't be loaded", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(MobiusRings, props)
      s.expectMount(RenderRings(args))
        .mounted(RenderRings, "LoadFailed" satisfies RingsStatus)
        .expect(HtmlLocator.role("note")).toHaveText(/^The 3D ring couldn't be loaded\./)
    }))
})
