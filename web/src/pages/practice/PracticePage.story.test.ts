import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlCommand } from "effect/ui/html"
import { Component } from "effect/ui"
import { Story } from "effect/ui/testing"
import { baselineItems } from "#domain/practice"
import { isMemberReading, type Reading } from "#domain/Reading"
import { RefreshReadings } from "#readings/queries/MyReadings"
import { SaveSessionDefaults } from "#account/queries/Profile"
import { EXACT } from "#domain/narrowing"
import { type SessionDefaults, SITE_SESSION_DEFAULTS } from "#domain/sessionDefaults"
import { EndSession, OpenSession, PracticeMessage, PracticePageNoDeps } from "./PracticePage.ts"

const focused = { found: true }
// Baseline answers with the first one not matching.
const wrong = baselineItems.map((item, i) => (i === 0 ? (item.expected === "strong" ? "weak" : "strong") : item.expected))
const reading = (thing: string): Reading => ({ thing, reference: "200", lo: 175, hi: 225, answered: 5 })
const thingOf = (r: Reading) => (isMemberReading(r) ? "a member" : r.thing)

const saved: SessionDefaults = { precision: 100, length: 5, reveal: "each", blind: false, animate: false, withBaseline: false }

describe("PracticePage", () => {
  it.effect("starts at exact, takes the member's saved defaults until they change the setup, and saves the setup as their default", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(PracticePageNoDeps, { kind: "practice" })
      // Exact by default (Matt, 2026-12-18), with the site's other settings.
      assert.deepInclude(s.model, SITE_SESSION_DEFAULTS)
      assert.strictEqual(s.model.precision, EXACT)
      // The member's saved defaults arrive and apply.
      s.send(PracticeMessage.LoadedDefaults({ defaults: saved }))
      assert.deepInclude(s.model, saved)
      // Once the tester changes something, a late arrival doesn't undo it.
      s.send(PracticeMessage.ClickedPrecision({ precision: 10 }))
        .send(PracticeMessage.LoadedDefaults({ defaults: { ...saved, length: 1 } }))
      assert.deepInclude(s.model, { precision: 10, length: 5 })
      // Saving sends the setup as it stands, once.
      s.send(PracticeMessage.ClickedSaveDefaults())
        .keepPending(SaveSessionDefaults)
        .send(PracticeMessage.ClickedSaveDefaults())
        .expectExact(SaveSessionDefaults)
      assert.deepStrictEqual(s.pending[0]!.command.args, { payload: { ...saved, precision: 10 } })
      assert.strictEqual(s.model.defaultsStatus, "saving")
      s.resolve(SaveSessionDefaults, { defaults: null, approvedCalibrator: false, admin: false })
      assert.strictEqual(s.model.defaultsStatus, "saved")
      // A new change means the shown setup is no longer the saved one.
      s.send(PracticeMessage.ClickedLength({ length: 3 }))
      assert.strictEqual(s.model.defaultsStatus, "idle")
    }))

  it.effect("runs a session: baseline, permission, readings, then the reveal", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(PracticePageNoDeps, { kind: "practice" })
      s.send(PracticeMessage.ClickedLength({ length: 3 }))
        .send(PracticeMessage.ClickedBegin())
        .resolve(HtmlCommand.Focus, focused)
      assert.deepStrictEqual(s.model.phase, { _tag: "Baseline", answers: [] })

      // A baseline answer that doesn't match: the tester retries.
      for (const response of wrong) s.send(PracticeMessage.ClickedBaselineAnswer({ response })).resolve(HtmlCommand.Focus, focused)
      assert.strictEqual(s.model.phase._tag, "BaselineReview")
      s.send(PracticeMessage.ClickedRetryBaseline()).resolve(HtmlCommand.Focus, focused)
      for (const item of baselineItems) {
        s.send(PracticeMessage.ClickedBaselineAnswer({ response: item.expected })).resolve(HtmlCommand.Focus, focused)
      }
      s.send(PracticeMessage.ClickedContinueBaseline()).resolve(HtmlCommand.Focus, focused)
      assert.strictEqual(s.model.phase._tag, "Permission")

      // Permission is noted either way. Then the server opens the session.
      s.send(PracticeMessage.ClickedPermissionAnswer({ response: "weak" }))
      assert.deepStrictEqual(s.model.phase, { _tag: "Opening", failed: null })
      assert.strictEqual(s.model.permission, "weak")
      assert.deepStrictEqual(s.pending[0]!.command.args, {
        session: 1,
        settings: { kind: "practice", mode: "calibration", precision: 1, itemCount: 3, reveal: "end", blind: true, baseline: "passed", permission: "weak" }
      })
      s.resolve(OpenSession, PracticeMessage.SucceededOpenSession({ session: 1, id: "s1" }))
      assert.deepStrictEqual(s.model.phase, { _tag: "Reading", index: 0 })
      assert.strictEqual(s.model.sessionId, "s1")

      // Revealed at the end: each reading finishes sealed.
      s.send(PracticeMessage.FinishedReading({ index: 0, reading: null }))
        .expectExact(RefreshReadings, HtmlCommand.Focus)
        .resolve(RefreshReadings, Component.noop)
        .resolve(HtmlCommand.Focus, focused)
      assert.deepStrictEqual(s.model.phase, { _tag: "Pause", next: 1 })
      assert.strictEqual(s.model.finished, 1)
      // A late result for a reading already counted changes nothing.
      s.send(PracticeMessage.FinishedReading({ index: 0, reading: null }))
      assert.strictEqual(s.model.finished, 1)

      s.send(PracticeMessage.ClickedBeginNext())
      assert.deepStrictEqual(s.model.phase, { _tag: "Reading", index: 1 })
      s.send(PracticeMessage.FinishedReading({ index: 1, reading: null }))
        .resolve(RefreshReadings, Component.noop).resolve(HtmlCommand.Focus, focused)
        .send(PracticeMessage.ClickedBeginNext())
        .send(PracticeMessage.FinishedReading({ index: 2, reading: null }))
      assert.deepStrictEqual(s.model.results, [])
      // The last reading ends the session; only then are the readings revealed.
      assert.deepStrictEqual(s.model.phase, { _tag: "Closing", failed: null })
      assert.deepStrictEqual(s.pending.find((p) => p.command.name === "practice/EndSession")!.command.args, { session: 1, id: "s1" })
      s.resolve(HtmlCommand.Focus, focused)
        .resolve(EndSession, PracticeMessage.FailedEndSession({ session: 1, reason: "Offline" }))
        .resolve(HtmlCommand.Focus, focused)
      assert.deepStrictEqual(s.model.phase, { _tag: "Closing", failed: "Offline" })
      s.send(PracticeMessage.ClickedRetryEnd())
        .resolve(HtmlCommand.Focus, focused)
        .resolve(EndSession, PracticeMessage.SucceededEndSession({ session: 1, readings: ["one", "two", "three"].map(reading) }))
        .resolve(RefreshReadings, Component.noop).resolve(HtmlCommand.Focus, focused)
      assert.strictEqual(s.model.phase._tag, "Summary")
      assert.deepStrictEqual(s.model.results.map(thingOf), ["one", "two", "three"])
    }))

  it.effect("reveals each reading as it finishes, when the tester chooses that", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(PracticePageNoDeps, { kind: "practice" })
      s.send(PracticeMessage.ClickedLength({ length: 1 }))
        .send(PracticeMessage.ClickedReveal({ reveal: "each" }))
        .send(PracticeMessage.ToggledAnimation())
        .send(PracticeMessage.ToggledBaseline())
        .send(PracticeMessage.ClickedBegin())
        .resolve(HtmlCommand.Focus, focused)
        .send(PracticeMessage.ClickedPermissionAnswer({ response: "strong" }))
      assert.isFalse(s.model.animate)
      assert.deepStrictEqual(s.pending[0]!.command.args, {
        session: 1,
        settings: { kind: "practice", mode: "calibration", precision: 1, itemCount: 1, reveal: "each", blind: true, baseline: "skipped", permission: "strong" }
      })
      s.resolve(OpenSession, PracticeMessage.SucceededOpenSession({ session: 1, id: "s1" }))
        .send(PracticeMessage.FinishedReading({ index: 0, reading: reading("one") }))
      assert.deepStrictEqual(s.model.results.map(thingOf), ["one"])
      assert.deepStrictEqual(s.model.phase, { _tag: "Closing", failed: null })
      // An answer for a session left behind changes nothing.
      s.resolve(HtmlCommand.Focus, focused).keepPending(EndSession).send(PracticeMessage.SucceededEndSession({ session: 0, readings: [] }))
      assert.deepStrictEqual(s.model.phase, { _tag: "Closing", failed: null })
      s.resolve(EndSession, PracticeMessage.SucceededEndSession({ session: 1, readings: [reading("one")] }))
        .resolve(RefreshReadings, Component.noop).resolve(HtmlCommand.Focus, focused)
      assert.strictEqual(s.model.phase._tag, "Summary")
    }))

  it.effect("calibrates a conversation's proposals, naming the thread and never a proposal", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(PracticePageNoDeps, { kind: "real", thread: "t1" })
      assert.strictEqual(s.model.thread, "t1")
      s.send(PracticeMessage.ClickedLength({ length: 1 }))
        .send(PracticeMessage.ToggledBaseline())
        .send(PracticeMessage.ClickedBegin())
        .resolve(HtmlCommand.Focus, focused)
        .send(PracticeMessage.ClickedPermissionAnswer({ response: "strong" }))
      assert.deepStrictEqual(s.pending[0]!.command.args, {
        session: 1,
        settings: {
          kind: "real",
          mode: "calibration",
          precision: 1,
          itemCount: 1,
          reveal: "end",
          blind: true,
          baseline: "skipped",
          permission: "strong",
          thread: "t1"
        }
      })
      s.resolve(OpenSession, PracticeMessage.SucceededOpenSession({ session: 1, id: "s1" }))
      assert.deepStrictEqual(s.model.phase, { _tag: "Reading", index: 0 })
    }))

  it.effect("never carries a thread into practice", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(PracticePageNoDeps, { kind: "practice", thread: "t1" })
      assert.strictEqual(s.model.thread, null)
    }))

  it.effect("opens a real session on catalog topics, and tries again when opening fails", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(PracticePageNoDeps, { kind: "real" })
      // A real session is always blind.
      s.send(PracticeMessage.ClickedBlind({ blind: false }))
      assert.isTrue(s.model.blind)
      s.send(PracticeMessage.ClickedPrecision({ precision: 100 }))
        .send(PracticeMessage.ClickedLength({ length: 1 }))
        .send(PracticeMessage.ToggledBaseline())
        .send(PracticeMessage.ClickedBegin())
        .resolve(HtmlCommand.Focus, focused)
        .send(PracticeMessage.ClickedPermissionAnswer({ response: "strong" }))
      // A session names no deck or item: the server picks from the catalog.
      assert.deepStrictEqual(s.pending[0]!.command.args, {
        session: 1,
        settings: { kind: "real", mode: "calibration", precision: 100, itemCount: 1, reveal: "end", blind: true, baseline: "skipped", permission: "strong" }
      })
      s.resolve(OpenSession, PracticeMessage.FailedOpenSession({ session: 1, reason: "Offline" }))
        .resolve(HtmlCommand.Focus, focused)
      assert.deepStrictEqual(s.model.phase, { _tag: "Opening", failed: "Offline" })
      s.send(PracticeMessage.ClickedRetryOpen())
      assert.deepStrictEqual(s.model.phase, { _tag: "Opening", failed: null })
      // An answer for a session left behind changes nothing.
      s.keepPending(OpenSession).send(PracticeMessage.SucceededOpenSession({ session: 0, id: "old" }))
      assert.strictEqual(s.model.sessionId, null)
      s.resolve(OpenSession, PracticeMessage.SucceededOpenSession({ session: 1, id: "s2" }))
      assert.deepStrictEqual(s.model.phase, { _tag: "Reading", index: 0 })
      assert.strictEqual(s.model.sessionId, "s2")
      assert.strictEqual(s.model.permission, "strong")
    }))

  it.effect("asks before ending a session, and keeps the finished readings", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(PracticePageNoDeps, { kind: "practice" })
      s.given((m) => ({ ...m, phase: { _tag: "Reading", index: 1 }, sessionId: "s1", finished: 1 }))
        .send(PracticeMessage.ClickedEndSession())
      assert.isTrue(s.model.confirmingEnd)
      // While the dialog is open, the session doesn't move on.
      s.send(PracticeMessage.ClickedKeepGoing())
      assert.isFalse(s.model.confirmingEnd)
      assert.deepStrictEqual(s.model.phase, { _tag: "Reading", index: 1 })
      // Ending reveals the finished readings: the server ends the session.
      s.send(PracticeMessage.ClickedEndSession())
        .send(PracticeMessage.ConfirmedEndSession())
        .resolve(HtmlCommand.Focus, focused)
        .resolve(EndSession, PracticeMessage.SucceededEndSession({ session: 0, readings: [reading("one")] }))
        .resolve(RefreshReadings, Component.noop)
        .resolve(HtmlCommand.Focus, focused)
      assert.strictEqual(s.model.phase._tag, "Summary")
      assert.strictEqual(s.model.results.length, 1)
    }))

  it.effect("goes back to the setup when a session ends before any reading", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(PracticePageNoDeps, { kind: "practice" })
      s.send(PracticeMessage.ToggledBaseline())
        .send(PracticeMessage.ClickedBegin())
        .resolve(HtmlCommand.Focus, focused)
      assert.strictEqual(s.model.phase._tag, "Permission")
      s.send(PracticeMessage.ClickedEndSession())
        .send(PracticeMessage.ConfirmedEndSession())
        .resolve(HtmlCommand.Focus, focused)
      assert.strictEqual(s.model.phase._tag, "Setup")
    }))

  it.effect("lets the tester choose how many items, from one up to ten, and keeps it to the choices offered", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(PracticePageNoDeps, { kind: "practice" })
      s.send(PracticeMessage.ClickedLength({ length: 10 }))
      assert.strictEqual(s.model.length, 10)
      s.send(PracticeMessage.ClickedLength({ length: 7 }))
      assert.strictEqual(s.model.length, 10)
      s.send(PracticeMessage.ClickedLength({ length: 1 }))
        .send(PracticeMessage.ToggledBaseline())
        .send(PracticeMessage.ClickedBegin())
        .resolve(HtmlCommand.Focus, focused)
        .send(PracticeMessage.ClickedPermissionAnswer({ response: "strong" }))
      assert.deepStrictEqual(s.pending[0]!.command.args, {
        session: 1,
        settings: { kind: "practice", mode: "calibration", precision: 1, itemCount: 1, reveal: "end", blind: true, baseline: "skipped", permission: "strong" }
      })
      s.resolve(OpenSession, PracticeMessage.SucceededOpenSession({ session: 1, id: "s1" }))
    }))

  it.effect("goes on after a failed baseline and a Weak permission, and tags the session with both", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(PracticePageNoDeps, { kind: "real" })
      s.send(PracticeMessage.ClickedLength({ length: 1 }))
        .send(PracticeMessage.ClickedBegin())
        .resolve(HtmlCommand.Focus, focused)
      for (const response of wrong) s.send(PracticeMessage.ClickedBaselineAnswer({ response })).resolve(HtmlCommand.Focus, focused)
      s.send(PracticeMessage.ClickedContinueBaseline()).resolve(HtmlCommand.Focus, focused)
      assert.strictEqual(s.model.phase._tag, "Permission")
      assert.strictEqual(s.model.baseline, "failed")
      s.send(PracticeMessage.ClickedPermissionAnswer({ response: "weak" }))
      assert.deepStrictEqual(s.pending[0]!.command.args, {
        session: 1,
        settings: {
          kind: "real",
          mode: "calibration",
          precision: 1,
          itemCount: 1,
          reveal: "end",
          blind: true,
          baseline: "failed",
          permission: "weak"
        }
      })
      s.resolve(OpenSession, PracticeMessage.SucceededOpenSession({ session: 1, id: "s1" }))
      assert.deepStrictEqual(s.model.phase, { _tag: "Reading", index: 0 })
    }))

  it.effect("practices not blind when the tester chooses, and starts each session's baseline afresh", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(PracticePageNoDeps, { kind: "practice" })
      s.given((m) => ({ ...m, baseline: "failed" }))
        .send(PracticeMessage.ClickedBlind({ blind: false }))
        .send(PracticeMessage.ClickedLength({ length: 1 }))
        .send(PracticeMessage.ToggledBaseline())
        .send(PracticeMessage.ClickedBegin())
        .resolve(HtmlCommand.Focus, focused)
        .send(PracticeMessage.ClickedPermissionAnswer({ response: "strong" }))
      assert.deepStrictEqual(s.pending[0]!.command.args, {
        session: 1,
        settings: {
          kind: "practice",
          mode: "calibration",
          precision: 1,
          itemCount: 1,
          reveal: "end",
          blind: false,
          baseline: "skipped",
          permission: "strong"
        }
      })
      s.resolve(OpenSession, PracticeMessage.SucceededOpenSession({ session: 1, id: "s1" }))
    }))
})
