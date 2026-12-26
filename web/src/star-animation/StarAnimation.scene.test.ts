import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { Component } from "effect/ui"
import { HtmlCommand } from "effect/ui/html"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import { DURATION, POSTER_TIME } from "#domain/hexagramStar"
import { VisibleTop } from "#components/visibleTop"
import { RenderStar } from "./RenderStar.ts"
import {
  CheckHelpSeen,
  DESCRIPTION,
  FadeOnScroll,
  GESTURES_MOUSE,
  GESTURES_SPOKEN,
  GESTURES_TOUCH,
  RememberHelpSeen,
  StarAnimation,
  StarAnimationMessage
} from "./StarAnimation.ts"

const opening = { variant: "opening" as const, id: "opening" }
const inline = { variant: "inline" as const, id: "i-ching-star" }
// Solid faces start on (Matt, 2026-12-24).
const args = { mode: "opening" as const, playing: true, solid: true, resetView: 0, helpOpen: false, seekTime: POSTER_TIME, seekId: 0, reduced: false }
const button = (name: string) => HtmlLocator.role("button", { name })
const timeline = HtmlLocator.role("slider", { name: "Timeline" })
const focused = { found: true }
const running = { _tag: "Status", status: "Running" } as const
const seen = StarAnimationMessage.CheckedHelpSeen({ seen: true })
const gestures = HtmlLocator.role("note", { name: "Gestures" })

describe("StarAnimation, the opening", () => {
  it.effect("sets the words over the still and the animation, behind one large button", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(StarAnimation, opening)
      s.expectMount(RenderStar(args))
        .expectMount(FadeOnScroll())
        .expect(HtmlLocator.role("region", { name: "Simply Curious" })).toExist()
        .expect(HtmlLocator.role("heading", { name: "Simply Curious", level: 1 })).toExist()
        .expect(Locator.text("Life is an Experiment. Let's test it.")).toExist()
        .expect(Locator.text("A community that uses blind muscle testing to explore what's true, build this site, and make decisions together.")).toExist()
        .expect(button("Enter the animation")).toExist()
        .expect(HtmlLocator.role("link", { name: "Scroll" })).toHaveAttribute("href", "#message")
        // The animation is decoration until it's entered: no controls yet.
        .expect(Locator.className("opening-stage")).toHaveAttribute("aria-hidden", "true")
        .expect(Locator.className("star-still")).toExist()
        .expect(Locator.className("star-canvas")).toHaveAttribute("aria-label", DESCRIPTION)
        .expect(button("Pause")).toBeAbsent()
        .expect(button("Close the animation")).toBeAbsent()
    }))

  it.effect("sets a decorative \"Tap here\" on the shape, under the one button, hidden while entered", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(StarAnimation, opening)
      // Shown and hidden by FadeOnScroll as the words scroll past the
      // shape's centre (`showsTapHere`); never a control of its own.
      s.expectMount(FadeOnScroll())
        .expect(Locator.className("opening-tap")).toHaveAttribute("aria-hidden", "true")
        .expect(Locator.className("opening-tap")).toHaveText("Tap here")
        .expect(HtmlLocator.role("button", { name: "Tap here" })).toBeAbsent()
        .mounted(RenderStar, running)
        .click(button("Enter the animation"))
        .expectMount(VisibleTop())
        .resolve(CheckHelpSeen, seen)
        .resolve(HtmlCommand.Focus, focused)
        .expect(Locator.className("opening")).toHaveAttribute("data-open", "")
        .expect(Locator.className("opening-tap")).toHaveAttribute("aria-hidden", "true")
    }))

  it.effect("enters on a press: the animation fills the screen with its controls", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(StarAnimation, opening)
      s.expectMount(FadeOnScroll())
        .mounted(RenderStar, running)
        .click(button("Enter the animation"))
        .expectMount(VisibleTop())
        .resolve(CheckHelpSeen, seen)
        .resolve(HtmlCommand.Focus, focused)
        .expectMount(RenderStar({ ...args, mode: "open" }))
        .expect(HtmlLocator.role("dialog", { name: "The animation" })).toExist()
        .expect(Locator.className("opening")).toHaveAttribute("data-open", "")
        .expect(HtmlLocator.role("group", { name: "Animation controls" })).toExist()
        .expect(button("Pause")).toExist()
        .expect(timeline).toHaveAttribute("aria-valuetext", `The six lines of Qian and of Kun float apart: 4 of ${DURATION} seconds`)
        .expect(button("Reset view")).toExist()
        .expect(button("Spin")).toBeAbsent()
        .expect(button("Show the gestures")).toExist()
        .expect(Locator.className("star-canvas")).toHaveAttribute("tabindex", "0")
        .expect(Locator.className("star-canvas")).toHaveAttribute("aria-describedby", "opening-gestures")
        .expect(Locator.text(GESTURES_SPOKEN)).toExist()
        .click(button("Close the animation"))
        .resolve(HtmlCommand.Focus, focused)
        // Closing also resets the view.
        .expectMount(RenderStar({ ...args, resetView: 1 }))
        .expect(HtmlLocator.role("dialog")).toBeAbsent()
        .expect(button("Close the animation")).toBeAbsent()
    }))

  it.effect("passes play, reset view and the timeline to the scene, and follows its time", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(StarAnimation, opening)
      s.expectMount(FadeOnScroll())
        .mounted(RenderStar, running)
        .click(button("Enter the animation"))
        .expectMount(VisibleTop())
        .resolve(CheckHelpSeen, seen)
        .resolve(HtmlCommand.Focus, focused)
        .click(button("Pause"))
        .expectMount(RenderStar({ ...args, mode: "open", playing: false }))
        .expect(button("Play")).toExist()
        .click(button("Reset view"))
        .expectMount(RenderStar({ ...args, mode: "open", playing: false, resetView: 1 }))
        .fire(timeline, "input", { value: "26" })
        .expectMount(RenderStar({ ...args, mode: "open", playing: false, resetView: 1, seekTime: 26, seekId: 1 }))
        .expect(timeline).toHaveAttribute("aria-valuetext", `They join as the star tetrahedron, turning in soft light: 26 of ${DURATION} seconds`)
        .click(button("Play"))
        .mounted(RenderStar, { _tag: "Time", time: 30.2 })
        .expect(timeline).toHaveAttribute("aria-valuetext", `They join as the star tetrahedron, turning in soft light: 30 of ${DURATION} seconds`)
    }))

  it.effect("toggles solid faces, on by default, and passes the choice to the scene", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(StarAnimation, opening)
      s.expectMount(FadeOnScroll())
        .mounted(RenderStar, running)
        .click(button("Enter the animation"))
        .expectMount(VisibleTop())
        .resolve(CheckHelpSeen, seen)
        .resolve(HtmlCommand.Focus, focused)
        .expect(button("Solid faces")).toHaveAttribute("aria-pressed", "true")
        .expect(button("Solid faces")).toHaveAttribute("type", "button")
        .click(button("Solid faces"))
        .expect(button("Solid faces")).toHaveAttribute("aria-pressed", "false")
        .expectMount(RenderStar({ ...args, mode: "open", solid: false }))
        .click(button("Solid faces"))
        .expect(button("Solid faces")).toHaveAttribute("aria-pressed", "true")
        .expectMount(RenderStar({ ...args, mode: "open" }))
    }))

  it.effect("resets the view on a tap of the shape and toggles the faces on a double tap, once entered", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(StarAnimation, opening)
      s.expectMount(FadeOnScroll())
        .mounted(RenderStar, running)
        .click(button("Enter the animation"))
        .expectMount(VisibleTop())
        .resolve(CheckHelpSeen, seen)
        .resolve(HtmlCommand.Focus, focused)
        .mounted(RenderStar, { _tag: "Tap" })
        .expectMount(RenderStar({ ...args, mode: "open", resetView: 1 }))
        .mounted(RenderStar, { _tag: "DoubleTap" })
        .expectMount(RenderStar({ ...args, mode: "open", resetView: 1, solid: false }))
        .expect(button("Solid faces")).toHaveAttribute("aria-pressed", "false")
    }))

  it.effect("shows the gestures card on entering, puts it away with its X or a press anywhere, and brings it back with ?", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(StarAnimation, opening)
      s.expectMount(FadeOnScroll())
        .mounted(RenderStar, running)
        .click(button("Enter the animation"))
        .expectMount(VisibleTop())
        .resolve(CheckHelpSeen, StarAnimationMessage.CheckedHelpSeen({ seen: false }))
        .resolve(HtmlCommand.Focus, focused)
        .expect(gestures).toExist()
        // While it's up, the scene knows: a press then only puts it away.
        .expectMount(RenderStar({ ...args, mode: "open", helpOpen: true }))
        .expect(Locator.text(GESTURES_TOUCH[1]!)).toExist()
        .expect(Locator.text(GESTURES_TOUCH[2]!)).toExist()
        .expect(Locator.text(GESTURES_MOUSE[2]!)).toExist()
        // Focus goes to "?", not lost with the card.
        .click(button("Close the tips"))
        .resolve(RememberHelpSeen, Component.noop)
        .resolve(HtmlCommand.Focus, focused)
        .expect(gestures).toBeAbsent()
        .expectMount(RenderStar({ ...args, mode: "open" }))
        .click(button("Show the gestures"))
        .expect(gestures).toExist()
        .fire(HtmlLocator.role("dialog", { name: "The animation" }), "pointerdown")
        .resolve(RememberHelpSeen, Component.noop)
        .expect(gestures).toBeAbsent()
    }))

  it.effect("names the last phase the Star of David", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(StarAnimation, inline)
      s.mounted(RenderStar, running)
        .fire(timeline, "input", { value: String(DURATION) })
        .expect(timeline).toHaveAttribute("aria-valuetext", `The star settles, seen along its axis, into the Star of David: ${DURATION} of ${DURATION} seconds`)
    }))

  it.effect("keeps the still where the device can't draw smoothly, and says so once entered", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(StarAnimation, opening)
      s.expectMount(FadeOnScroll())
        .mounted(RenderStar, { _tag: "Status", status: "NoWebGL" })
        .expect(Locator.className("star-canvas")).toBeAbsent()
        .expect(Locator.className("star-still")).toExist()
        .click(button("Enter the animation"))
        .expectMount(VisibleTop())
        .resolve(HtmlCommand.Focus, focused)
        .expect(HtmlLocator.role("status")).toHaveText("This device can't draw the 3D animation smoothly, so its first frame is shown.")
        .expect(button("Close the animation")).toExist()
        .expect(HtmlLocator.role("group", { name: "Animation controls" })).toBeAbsent()
    }))
})

describe("StarAnimation, inline", () => {
  it.effect("holds still on the hexagrams, with the controls and no close", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(StarAnimation, inline)
      s.expectMount(RenderStar({ ...args, mode: "inline", playing: false }))
        .expect(HtmlLocator.role("figure")).toExist()
        .expect(HtmlLocator.role("img", { name: DESCRIPTION })).toHaveAttribute("tabindex", "0")
        .expect(button("Play")).toExist()
        .expect(timeline).toExist()
        .expect(button("Reset view")).toExist()
        .expect(button("Spin")).toBeAbsent()
        // The gestures card is the full screen's only.
        .expect(button("Show the gestures")).toBeAbsent()
        .expect(button("Solid faces")).toHaveAttribute("aria-pressed", "true")
        .expect(button("Close the animation")).toBeAbsent()
        .expect(button("Enter the animation")).toBeAbsent()
        .expect(HtmlLocator.role("heading")).toBeAbsent()
        // "Tap here" is Home's opening only.
        .expect(Locator.className("opening-tap")).toBeAbsent()
        .click(button("Play"))
        .expectMount(RenderStar({ ...args, mode: "inline", playing: true }))
    }))

  it.effect("says when the scene couldn't be loaded", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(StarAnimation, inline)
      s.mounted(RenderStar, { _tag: "Status", status: "LoadFailed" })
        .expect(HtmlLocator.role("status")).toHaveText("The 3D animation couldn't be loaded. Check your connection, then reload the page.")
        .expect(button("Play")).toBeAbsent()
    }))
})
