import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { Component } from "effect/ui"
import { HtmlCommand } from "effect/ui/html"
import { Story } from "effect/ui/testing"
import {
  CheckFullscreen,
  CheckHelpSeen,
  CLOSE_MS,
  ExitFullscreen,
  CLOSE_REDUCED_MS,
  MobiusRings,
  MobiusRingsEvents,
  MobiusRingsMessage,
  RememberHelpSeen,
  RequestFullscreen,
  WaitForClose
} from "./MobiusRings.ts"

const props = { id: "rings" }
const focused = { found: true }
const closed = MobiusRingsEvents.Closed()
// The browser said no (or has no Fullscreen API): the CSS full screen stays.
const refused = MobiusRingsMessage.CompletedFullscreen({ entered: false, supported: false })
const entered = MobiusRingsMessage.CompletedFullscreen({ entered: true, supported: true })
const requested = (s: { readonly pending: ReadonlyArray<{ readonly command: { readonly name: string; readonly args: unknown } }> }) =>
  s.pending.find((p) => p.command.name === RequestFullscreen.name)?.command.args

describe("MobiusRings", () => {
  it.effect("opens full screen, closes after the fade, and ignores a stale close", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(MobiusRings, props)
      s.send(MobiusRingsMessage.ClickedOpen())
        .resolve(CheckHelpSeen, MobiusRingsMessage.CheckedHelpSeen({ seen: false }))
        .resolve(HtmlCommand.Focus, focused)
        .resolve(RequestFullscreen, refused)
      assert.deepInclude(s.model, { view: "Open", helpOpen: true, fullscreen: false })
      // Escape closes the gestures card first, then the view.
      s.send(MobiusRingsMessage.PressedEscape()).resolve(RememberHelpSeen, Component.noop)
      assert.deepInclude(s.model, { view: "Open", helpOpen: false, helpSeen: true })
      s.send(MobiusRingsMessage.PressedEscape()).emitted(closed).keepPending(WaitForClose).resolve(HtmlCommand.Focus, focused)
      assert.deepInclude(s.model, { view: "Closing" })
      assert.strictEqual((s.pending.find((p) => p.command.name === WaitForClose.name)?.command.args as { ms: number } | undefined)?.ms, CLOSE_MS)
      // Opened again before the fade ends: the old wait changes nothing.
      s.send(MobiusRingsMessage.ClickedOpen()).resolve(HtmlCommand.Focus, focused).resolve(RequestFullscreen, refused)
      assert.deepInclude(s.model, { view: "Open", helpOpen: false })
      s.resolve(WaitForClose, MobiusRingsMessage.CompletedClose({ run: 1 }))
      assert.deepInclude(s.model, { view: "Open" })
      s.send(MobiusRingsMessage.ClickedClose()).emitted(closed).resolve(HtmlCommand.Focus, focused)
        .resolve(WaitForClose, MobiusRingsMessage.CompletedClose({ run: 2 }))
      assert.deepInclude(s.model, { view: "Inline" })
      assert.lengthOf(s.pending, 0)
    }))

  it.effect("doesn't show the gestures card again once dismissed this session", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(MobiusRings, props)
      s.send(MobiusRingsMessage.ClickedOpen())
        .resolve(CheckHelpSeen, MobiusRingsMessage.CheckedHelpSeen({ seen: true }))
        .resolve(HtmlCommand.Focus, focused)
        .resolve(RequestFullscreen, refused)
      assert.deepInclude(s.model, { helpOpen: false, helpSeen: true })
      // A tap anywhere closes it, when it shows.
      s.send(MobiusRingsMessage.ClickedHelp())
      assert.isTrue(s.model.helpOpen)
      s.send(MobiusRingsMessage.DismissedHelp()).resolve(RememberHelpSeen, Component.noop)
      assert.isFalse(s.model.helpOpen)
    }))

  it.effect("splits on a double tap only full screen, and never the circle", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(MobiusRings, props)
      s.send(MobiusRingsMessage.DoubleTappedRing())
      assert.isFalse(s.model.rings.cut)
      s.send(MobiusRingsMessage.ClickedOpen())
        .resolve(CheckHelpSeen, MobiusRingsMessage.CheckedHelpSeen({ seen: true }))
        .resolve(HtmlCommand.Focus, focused)
        .resolve(RequestFullscreen, refused)
        .send(MobiusRingsMessage.DoubleTappedRing())
      assert.isTrue(s.model.rings.cut)
      s.send(MobiusRingsMessage.ClickedSides({ side: "∞" })).send(MobiusRingsMessage.DoubleTappedRing())
      assert.deepInclude(s.model.rings, { circle: true, cut: true })
      s.send(MobiusRingsMessage.ClickedSplit())
      assert.isTrue(s.model.rings.cut)
    }))

  it.effect("turns the spin off for reduced motion, and closes with a crossfade", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(MobiusRings, props)
      assert.isTrue(s.model.autoRotate)
      s.send(MobiusRingsMessage.ChangedReducedMotion({ reduced: true }))
      assert.deepInclude(s.model, { autoRotate: false, reduceMotion: true })
      s.send(MobiusRingsMessage.ClickedOpen())
        .resolve(CheckHelpSeen, MobiusRingsMessage.CheckedHelpSeen({ seen: true }))
        .resolve(HtmlCommand.Focus, focused)
        .resolve(RequestFullscreen, refused)
        .send(MobiusRingsMessage.ClickedClose()).emitted(closed)
        .keepPending(WaitForClose)
        .resolve(HtmlCommand.Focus, focused)
      assert.strictEqual((s.pending.find((p) => p.command.name === WaitForClose.name)?.command.args as { ms: number } | undefined)?.ms, CLOSE_REDUCED_MS)
      s.resolve(WaitForClose, MobiusRingsMessage.CompletedClose({ run: 1 }))
    }))

  it.effect("asks for the browser's full screen once the tapped view is drawn, on its own container", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(MobiusRings, props)
      s.send(MobiusRingsMessage.ClickedOpen())
        .resolve(CheckHelpSeen, MobiusRingsMessage.CheckedHelpSeen({ seen: true }))
        .resolve(HtmlCommand.Focus, focused)
      assert.deepStrictEqual(requested(s), { id: "rings" })
      s.resolve(RequestFullscreen, entered).resolve(HtmlCommand.Focus, focused)
      assert.deepInclude(s.model, { view: "Open", fullscreen: true, canFullscreen: true })
      // The X leaves the browser's full screen too, then puts focus back.
      s.send(MobiusRingsMessage.ClickedClose()).emitted(closed)
        .keepPending(WaitForClose)
        .resolve(HtmlCommand.Focus, focused)
        .resolve(ExitFullscreen, MobiusRingsMessage.CompletedExitFullscreen())
        .resolve(HtmlCommand.Focus, focused)
      assert.deepInclude(s.model, { view: "Closing", fullscreen: false })
      s.resolve(WaitForClose, MobiusRingsMessage.CompletedClose({ run: 1 }))
      assert.lengthOf(s.pending, 0)
    }))

  it.effect("refused or missing, it stays in the CSS full screen and nothing else changes", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(MobiusRings, props)
      s.send(MobiusRingsMessage.ClickedOpen())
        .resolve(CheckHelpSeen, MobiusRingsMessage.CheckedHelpSeen({ seen: true }))
        .resolve(HtmlCommand.Focus, focused)
        .resolve(RequestFullscreen, refused)
      assert.deepInclude(s.model, { view: "Open", fullscreen: false, canFullscreen: false })
      // Closing asks nothing of the browser.
      s.send(MobiusRingsMessage.ClickedClose()).emitted(closed).resolve(HtmlCommand.Focus, focused)
        .resolve(WaitForClose, MobiusRingsMessage.CompletedClose({ run: 1 }))
      assert.lengthOf(s.pending, 0)
    }))

  it.effect("closes when the browser's full screen ends (Escape or Back there)", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(MobiusRings, props)
      s.send(MobiusRingsMessage.ClickedOpen())
        .resolve(CheckHelpSeen, MobiusRingsMessage.CheckedHelpSeen({ seen: true }))
        .resolve(HtmlCommand.Focus, focused)
        .resolve(RequestFullscreen, entered)
        .resolve(HtmlCommand.Focus, focused)
      // A change that is still full screen changes nothing.
      s.send(MobiusRingsMessage.ChangedFullscreen())
        .resolve(CheckFullscreen, MobiusRingsMessage.CheckedFullscreen({ active: true, supported: true }))
      assert.deepInclude(s.model, { view: "Open", fullscreen: true })
      s.send(MobiusRingsMessage.ChangedFullscreen())
        .resolve(CheckFullscreen, MobiusRingsMessage.CheckedFullscreen({ active: false, supported: true }))
        .emitted(closed)
        .resolve(HtmlCommand.Focus, focused)
        .resolve(WaitForClose, MobiusRingsMessage.CompletedClose({ run: 1 }))
      // Already out: it doesn't ask the browser to leave again.
      assert.deepInclude(s.model, { view: "Inline", fullscreen: false })
      assert.lengthOf(s.pending, 0)
    }))

  it.effect("closed before the browser answered: leaves its full screen again", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(MobiusRings, props)
      s.send(MobiusRingsMessage.ClickedOpen())
        .resolve(CheckHelpSeen, MobiusRingsMessage.CheckedHelpSeen({ seen: true }))
        .resolve(HtmlCommand.Focus, focused)
        .keepPending(RequestFullscreen)
        .send(MobiusRingsMessage.ClickedClose()).emitted(closed)
        .keepPending(WaitForClose)
        .resolve(HtmlCommand.Focus, focused)
        .resolve(RequestFullscreen, entered)
        .resolve(ExitFullscreen, MobiusRingsMessage.CompletedExitFullscreen())
        .resolve(HtmlCommand.Focus, focused)
        .resolve(WaitForClose, MobiusRingsMessage.CompletedClose({ run: 1 }))
      assert.deepInclude(s.model, { view: "Inline", fullscreen: false })
      assert.lengthOf(s.pending, 0)
    }))

  it.effect("opens full screen from the start for the animation link, with a button for the browser's", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(MobiusRings, { id: "rings", opensFull: true })
      s.resolve(CheckHelpSeen, MobiusRingsMessage.CheckedHelpSeen({ seen: false }))
        .resolve(CheckFullscreen, MobiusRingsMessage.CheckedFullscreen({ active: false, supported: true }))
        .resolve(HtmlCommand.Focus, focused)
      // No tap yet: it doesn't ask the browser (it would refuse).
      assert.deepInclude(s.model, { view: "Open", helpOpen: true, fullscreen: false, canFullscreen: true })
      assert.lengthOf(s.pending, 0)
      // The button is a tap: now it asks.
      s.send(MobiusRingsMessage.ClickedFullscreen()).resolve(RequestFullscreen, entered).resolve(HtmlCommand.Focus, focused)
      assert.deepInclude(s.model, { fullscreen: true })
    }))
})
