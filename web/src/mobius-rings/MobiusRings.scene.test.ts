import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { irrationalDegrees, sideChoices } from "#domain/mobius"
import { VisibleTop } from "#components/visibleTop"
import { SidesScroll } from "./sidesScroll.ts"
import { Component } from "effect/ui"
import { HtmlCommand } from "effect/ui/html"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import {
  CheckHelpSeen,
  MobiusRings,
  MobiusRingsEvents,
  MobiusRingsMessage,
  REDUCED_MOTION,
  RememberHelpSeen,
  RenderRings,
  RequestFullscreen,
  type RingsReport,
  WaitForClose
} from "./MobiusRings.ts"

const props = { id: "rings" }
const inline = {
  n: 4,
  k: 3,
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
// Full screen: the full-screen scene's args, and the inline one resting.
const open = { ...inline, interactive: true }
const resting = { ...inline, paused: true }
const running: RingsReport = { _tag: "Status", status: "Running" }
const button = (name: string | RegExp) => HtmlLocator.role("button", { name })
const openButton = button("Open the Möbius rings full screen")
const dialog = HtmlLocator.role("dialog", { name: "The Möbius rings" })
const focused = { found: true }
// The full-screen ring, apart from the one on the page.
const fullRing = Locator.attr("aria-describedby", "rings-gestures")
const DESCRIPTION =
  "A ring with a 4-sided cross-section, twisted 270° before its ends join: its faces merge into 1 face. A gold line runs along one face."

describe("MobiusRings, on the page", () => {
  it.effect("is display only: the ring, \"Tap here\", one button, and no readouts or controls", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(MobiusRings, props)
      s.expectMount(RenderRings(inline))
        .mounted(RenderRings, running)
        .expect(HtmlLocator.role("img")).toHaveAttribute("aria-label", DESCRIPTION)
        .expect(Locator.text("Tap here")).toExist()
        .expect(openButton).toHaveAttribute("type", "button")
        // No face count until it's opened, and none of the old readouts.
        .expect(Locator.className("mobius-count")).toBeAbsent()
        .expect(Locator.text("n = ")).toBeAbsent()
        .expect(HtmlLocator.role("status")).toBeAbsent()
        .expect(HtmlLocator.role("slider")).toBeAbsent()
        .expect(button("Split")).toBeAbsent()
        .expect(dialog).toBeAbsent()
    }))

  it.effect("starts still for reduced motion", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(MobiusRings, props)
      s.expectMount(RenderRings(inline))
        .mediaQuery(REDUCED_MOTION, true)
        .expectMount(RenderRings({ ...inline, autoRotate: false, reduceMotion: true }))
    }))

  it.effect("says so when the 3D ring can't be drawn, and still opens", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(MobiusRings, props)
      s.mounted(RenderRings, { _tag: "Status", status: "NoWebGL" })
        .expect(HtmlLocator.role("img")).toBeAbsent()
        .expect(HtmlLocator.role("note")).toHaveText(`This browser can't draw the 3D ring here. ${DESCRIPTION}`)
        .expect(openButton).toExist()
    }))
})

describe("MobiusRings, full screen", () => {
  const opened = () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(MobiusRings, props)
      s.mounted(RenderRings, running)
        .click(openButton)
        .resolve(CheckHelpSeen, MobiusRingsMessage.CheckedHelpSeen({ seen: false }))
        .resolve(HtmlCommand.Focus, focused)
        .resolve(RequestFullscreen, MobiusRingsMessage.CompletedFullscreen({ entered: false, supported: false }))
        .expectMount(RenderRings(resting))
        .expectMount(VisibleTop())
        .expectMount(SidesScroll())
        .mounted(fullRing, RenderRings, running)
      return s
    })

  it.effect("opens on a press: a dialog with the ring to turn, the count, the gestures and the bar", () =>
    Effect.gen(function*() {
      const s = yield* opened()
      s.expect(dialog).toExist()
        .expect(Locator.className("mobius")).toHaveAttribute("data-view", "Open")
        // The count: one plain number of faces, announced.
        .expect(HtmlLocator.role("status")).toHaveText("1 face")
        .expect(Locator.className("mobius-count")).toHaveText("1face")
        .expect(HtmlLocator.role("note", { name: "Gestures" })).toHaveText(/Drag to turn/)
        .expect(HtmlLocator.role("group", { name: "Ring controls" })).toExist()
        .expect(fullRing).toHaveAttribute("tabindex", "0")
        .expect(fullRing).toHaveAttribute("aria-label", DESCRIPTION)
        .expect(button("Close the Möbius rings")).toExist()
        // No technical readouts: the bar shows only its labels and choices.
        .expect(Locator.className("mobius-bar")).toHaveText("Sides2–1223456789101112∞TwistSplit")
        .expect(Locator.text("n = ")).toBeAbsent()
    }))

  it.effect("passes every control to the scene, and counts the faces", () =>
    Effect.gen(function*() {
      const s = yield* opened()
      // The first press anywhere also puts the gestures card away.
      s.click(button("4"))
        .resolve(RememberHelpSeen, Component.noop)
        .expect(HtmlLocator.role("note", { name: "Gestures" })).toBeAbsent()
        .expect(button("4")).toHaveAttribute("aria-pressed", "true")
        .fire(HtmlLocator.role("slider", { name: "Twist" }), "input", { value: "2" })
        .expectMount(RenderRings({ ...open, k: 2 }))
        .expect(HtmlLocator.role("slider", { name: "Twist" })).toHaveAttribute("aria-valuetext", "2 steps · 180°")
        .expect(HtmlLocator.role("status")).toHaveText("2 faces")
        .click(button("Split"))
        .expectMount(RenderRings({ ...open, k: 2, cut: true }))
        .expect(HtmlLocator.role("status")).toHaveText("2 pieces")
        .expect(button("Rejoin")).toHaveAttribute("aria-pressed", "true")
        .click(button("Spin"))
        .expect(button("Spin")).toHaveAttribute("aria-pressed", "false")
        .expectMount(RenderRings({ ...open, k: 2, cut: true, autoRotate: false }))
        .click(button("Reset view"))
        .expectMount(RenderRings({ ...open, k: 2, cut: true, autoRotate: false, resetView: 1 }))
    }))

  it.effect("splits and rejoins on a double tap", () =>
    Effect.gen(function*() {
      const s = yield* opened()
      s.mounted(fullRing, RenderRings, { _tag: "DoubleTap" })
        .expect(button("Rejoin")).toExist()
        .expect(HtmlLocator.role("status")).toHaveText("1 piece")
        .mounted(fullRing, RenderRings, { _tag: "DoubleTap" })
        .expect(button("Split")).toExist()
    }))

  it.effect("turns into the circle with the same bar: no split (its place kept), and the presets hidden for now", () =>
    Effect.gen(function*() {
      const s = yield* opened()
      s.click(button("Infinite: a circle"))
        .resolve(RememberHelpSeen, Component.noop)
        .expectMount(RenderRings({ ...open, circle: true, golden: irrationalDegrees("Tiny") }))
        .expect(button("Split")).toBeAbsent()
        .expect(Locator.className("mobius-split-space")).toHaveAttribute("aria-hidden", "true")
        .expect(HtmlLocator.role("status")).toHaveText("1 face")
        // No extra row: the bar holds the same rows as for the polygons.
        .expect(HtmlLocator.role("group", { name: "Twist presets" })).toBeAbsent()
        .expect(button("A third of a turn, 120°")).toBeAbsent()
        .expect(Locator.className("mobius-bar")).toHaveText("Sides2–1223456789101112∞Twist")
    }))

  it.effect("keeps the bar the same in every case, ∞ included: the same rows, and the split's place", () =>
    Effect.gen(function*() {
      const s = yield* opened()
      s.click(button("Close the tips")).resolve(RememberHelpSeen, Component.noop)
      for (const side of sideChoices) {
        s.click(side === "∞" ? button("Infinite: a circle") : button(String(side)))
          .expect(Locator.className("mobius-bar")).toHaveText(`Sides2–1223456789101112∞Twist${side === "∞" ? "" : "Split"}`)
          .expect(HtmlLocator.role("group", { name: "Twist presets" })).toBeAbsent()
          .expect(Locator.className(side === "∞" ? "mobius-split-space" : "mobius-split")).toExist()
      }
    }))

  it.effect("offers the browser's full screen with a button when the tap's request was refused", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(MobiusRings, props)
      s.mounted(RenderRings, running)
        .click(openButton)
        .resolve(CheckHelpSeen, MobiusRingsMessage.CheckedHelpSeen({ seen: true }))
        .resolve(HtmlCommand.Focus, focused)
        .resolve(RequestFullscreen, MobiusRingsMessage.CompletedFullscreen({ entered: false, supported: true }))
        .expectMount(RenderRings(resting))
        .expectMount(VisibleTop())
        .expectMount(SidesScroll())
        .mounted(fullRing, RenderRings, running)
        .expect(button("Full screen")).toExist()
        .click(button("Full screen"))
        .resolve(RequestFullscreen, MobiusRingsMessage.CompletedFullscreen({ entered: true, supported: true }))
        .resolve(HtmlCommand.Focus, focused)
        .expect(button("Full screen")).toBeAbsent()
    }))

  it.effect("closes the gestures card with its X, and brings it back with ?", () =>
    Effect.gen(function*() {
      const s = yield* opened()
      const card = HtmlLocator.role("note", { name: "Gestures" })
      s.click(button("Close the tips"))
        .resolve(RememberHelpSeen, Component.noop)
        .expect(card).toBeAbsent()
        .click(button("Show the gestures"))
        .expect(card).toExist()
    }))

  it.effect("closes with the X: fades back to the page and puts focus on the ring", () =>
    Effect.gen(function*() {
      const s = yield* opened()
      s.click(button("Close the Möbius rings"))
        .emitted(MobiusRingsEvents.Closed())
        .resolve(HtmlCommand.Focus, focused)
        .expect(Locator.className("mobius")).toHaveAttribute("data-view", "Closing")
        .expect(Locator.className("mobius-full")).toHaveAttribute("data-closing", "")
        // Both rings draw again, the full-screen one no longer taking gestures.
        .expect(fullRing).toExist()
        .resolve(RememberHelpSeen, Component.noop)
        .resolve(WaitForClose, MobiusRingsMessage.CompletedClose({ run: 1 }))
        .expect(dialog).toBeAbsent()
        .expect(Locator.className("mobius")).toHaveAttribute("data-view", "Inline")
    }))
})
