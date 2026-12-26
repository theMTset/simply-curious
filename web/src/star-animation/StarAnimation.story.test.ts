import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { Component } from "effect/ui"
import { HtmlCommand } from "effect/ui/html"
import { Story } from "effect/ui/testing"
import { POSTER_TIME } from "#domain/hexagramStar"
import { CheckHelpSeen, RememberHelpSeen, StarAnimation, StarAnimationMessage as M } from "./StarAnimation.ts"

const opening = { variant: "opening" as const, id: "opening" }
const inline = { variant: "inline" as const, id: "i-ching-star" }
const focused = { found: true }
// Which ref a pending focus Command aims at.
const focusTarget = (s: { readonly pending: ReadonlyArray<{ readonly command: { readonly name: string; readonly args: unknown } }> }) =>
  JSON.stringify(s.pending.find((p) => p.command.name === HtmlCommand.Focus.name)!.command.args)
const seen = M.CheckedHelpSeen({ seen: true })

describe("StarAnimation", () => {
  it.effect("plays behind the opening, enters with focus on the controls, and closes with focus back", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(StarAnimation, opening)
      assert.deepInclude(s.model, { open: false, playing: true, time: POSTER_TIME, seekId: 0 })
      s.send(M.ClickedEnter()).expectExact(CheckHelpSeen, HtmlCommand.Focus)
      assert.include(focusTarget(s), "StarAnimation.play")
      s.resolve(CheckHelpSeen, seen).resolve(HtmlCommand.Focus, focused)
      assert.isTrue(s.model.open)
      // Entering twice does nothing more.
      s.send(M.ClickedEnter())
      assert.lengthOf(s.pending, 0)
      s.send(M.ClickedPlay())
      assert.isFalse(s.model.playing)
      s.send(M.ClickedClose()).expectExact(HtmlCommand.Focus)
      assert.include(focusTarget(s), "StarAnimation.enter")
      s.resolve(HtmlCommand.Focus, focused)
      // Back on the opening it plays again, with the view reset.
      assert.deepInclude(s.model, { open: false, playing: true, resetView: 1 })
    }))

  it.effect("closes on Escape, and ignores Escape once closed", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(StarAnimation, opening)
      s.send(M.ClickedEnter()).resolve(CheckHelpSeen, seen).resolve(HtmlCommand.Focus, focused)
        .send(M.PressedEscape()).expectExact(HtmlCommand.Focus)
        .resolve(HtmlCommand.Focus, focused)
      assert.deepInclude(s.model, { open: false, resetView: 1 })
      s.send(M.PressedEscape())
      assert.lengthOf(s.pending, 0)
      assert.strictEqual(s.model.resetView, 1)
    }))

  it.effect("pauses and jumps when the timeline is scrubbed, and follows the scene's time", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(StarAnimation, opening)
      s.send(M.MovedScrubber({ time: 20 }))
      assert.deepInclude(s.model, { playing: false, time: 20, seekTime: 20, seekId: 1 })
      s.send(M.MovedScrubber({ time: 21.5 }))
      assert.deepInclude(s.model, { seekTime: 21.5, seekId: 2 })
      s.send(M.ReportedTime({ time: 22 }))
      assert.deepInclude(s.model, { time: 22, seekTime: 21.5, seekId: 2 })
    }))

  it.effect("resets the view on its button, anywhere, and on a tap only once entered", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(StarAnimation, opening)
      s.send(M.ClickedResetView())
      assert.strictEqual(s.model.resetView, 1)
      // Behind the words a tap enters instead (the opening's own button).
      s.send(M.TappedShape())
      assert.strictEqual(s.model.resetView, 1)
      s.send(M.ClickedEnter()).resolve(CheckHelpSeen, seen).resolve(HtmlCommand.Focus, focused)
        .send(M.TappedShape())
      assert.strictEqual(s.model.resetView, 2)
      // Playing on: a reset only turns the shape back.
      assert.isTrue(s.model.playing)
    }))

  it.effect("toggles the solid faces on a double tap, full screen only", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(StarAnimation, opening)
      // Solid faces start on (Matt, 2026-12-24).
      s.send(M.DoubleTappedShape())
      assert.isTrue(s.model.solid)
      s.send(M.ClickedEnter()).resolve(CheckHelpSeen, seen).resolve(HtmlCommand.Focus, focused)
        .send(M.DoubleTappedShape())
      assert.isFalse(s.model.solid)
      s.send(M.DoubleTappedShape())
      assert.isTrue(s.model.solid)
      s.send(M.ClickedSolid())
      assert.isFalse(s.model.solid)
    }))

  it.effect("shows the gestures card on entering until it's dismissed once, and Escape puts it away first", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(StarAnimation, opening)
      s.send(M.ClickedEnter())
        .resolve(CheckHelpSeen, M.CheckedHelpSeen({ seen: false }))
        .resolve(HtmlCommand.Focus, focused)
      assert.deepInclude(s.model, { open: true, helpOpen: true })
      s.send(M.PressedEscape()).resolve(RememberHelpSeen, Component.noop)
      assert.deepInclude(s.model, { open: true, helpOpen: false, helpSeen: true })
      s.send(M.ClickedHelp())
      assert.isTrue(s.model.helpOpen)
      s.send(M.DismissedHelp()).resolve(RememberHelpSeen, Component.noop)
      s.send(M.PressedEscape()).resolve(HtmlCommand.Focus, focused)
      assert.isFalse(s.model.open)
      // Entered again: not shown, and not looked up.
      s.send(M.ClickedEnter()).expectExact(HtmlCommand.Focus).resolve(HtmlCommand.Focus, focused)
      assert.deepInclude(s.model, { open: true, helpOpen: false })
    }))

  it.effect("plays nothing on its own with reduced motion, but play is one press away", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(StarAnimation, opening)
      s.send(M.ChangedReducedMotion({ reduced: true }))
      assert.deepInclude(s.model, { reduced: true, playing: false })
      s.send(M.ClickedEnter()).resolve(CheckHelpSeen, seen).resolve(HtmlCommand.Focus, focused)
      assert.isFalse(s.model.playing)
      s.send(M.ClickedPlay())
      assert.isTrue(s.model.playing)
      // Closing leaves the opening still.
      s.send(M.ClickedClose()).resolve(HtmlCommand.Focus, focused)
      assert.deepInclude(s.model, { open: false, playing: false })
    }))

  it.effect("holds still on the hexagrams inline, and has no opening to enter", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(StarAnimation, inline)
      assert.deepInclude(s.model, { playing: false, time: POSTER_TIME })
      s.send(M.ClickedEnter())
      assert.isFalse(s.model.open)
      assert.lengthOf(s.pending, 0)
    }))
})
