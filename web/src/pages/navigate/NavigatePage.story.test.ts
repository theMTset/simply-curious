import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlCommand } from "effect/ui/html"
import { Story } from "effect/ui/testing"
import { EndRun, LoadColumn, NavigateMessage, NavigatePageNoDeps, OpenRun, SendAnswer } from "./NavigatePage.ts"

const focused = { found: true }
const article = { id: "sc-patience", title: "Patience" }

describe("NavigatePage", () => {
  it.effect("runs a navigation: the issue, sealed columns step by step, then the article", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(NavigatePageNoDeps, {})
      // An empty issue asks for a few words and opens nothing.
      s.send(NavigateMessage.SubmittedIssue()).resolve(HtmlCommand.Focus, focused)
      assert.deepStrictEqual(s.model.phase, { _tag: "Setup", error: "Write a few words about your issue to begin." })
      s.send(NavigateMessage.UpdatedIssue({ issue: "  Finding patience at work  " }))
        .send(NavigateMessage.SubmittedIssue())
      assert.deepStrictEqual(s.model.phase, { _tag: "Opening", failed: null })
      // The issue is all a run is opened with: no category, column or article.
      assert.deepStrictEqual(s.pending[0]!.command.args, { run: 1, issue: "Finding patience at work" })
      s.resolve(OpenRun, NavigateMessage.SucceededOpenRun({ run: 1, runId: "r1" }))
      assert.deepStrictEqual(s.model.phase, { _tag: "Testing", runId: "r1", step: 0, sending: false, a: null, b: null, unsent: null })
      assert.deepStrictEqual(
        s.pending.filter((p) => p.command.name === "navigate/LoadColumn").map((p) => p.command.args),
        [{ runId: "r1", step: 0, column: "A" }, { runId: "r1", step: 0, column: "B" }]
      )

      // No answer until both envelopes are in.
      s.resolve(HtmlCommand.Focus, focused)
        .resolve(LoadColumn, NavigateMessage.SucceededLoadColumn({ runId: "r1", step: 0, column: "A", url: "data:a" }))
        .keepPending(LoadColumn)
        .send(NavigateMessage.ClickedStrong())
      assert.isFalse(s.model.phase._tag === "Testing" && s.model.phase.sending)
      s.resolve(LoadColumn, NavigateMessage.SucceededLoadColumn({ runId: "r1", step: 0, column: "B", url: "data:b" }))
        .send(NavigateMessage.ClickedStrong())
      assert.deepStrictEqual(s.pending[0]!.command.args, { runId: "r1", step: 0, strong: true })
      // A second click while sending sends nothing more.
      s.keepPending(SendAnswer).send(NavigateMessage.ClickedWeak())
      assert.strictEqual(s.pending.length, 1)
      s.resolve(SendAnswer, NavigateMessage.SucceededSendAnswer({ runId: "r1", step: 0, result: { _tag: "Next", step: 1 } }))
      assert.deepStrictEqual(s.model.phase, { _tag: "Testing", runId: "r1", step: 1, sending: false, a: null, b: null, unsent: null })
      // A late picture for the step before changes nothing.
      s.keepPending(LoadColumn).send(NavigateMessage.SucceededLoadColumn({ runId: "r1", step: 0, column: "A", url: "data:old" }))
      assert.deepStrictEqual(s.model.phase, { _tag: "Testing", runId: "r1", step: 1, sending: false, a: null, b: null, unsent: null })

      // Weak keeps column B; the last answer names the article.
      s.resolve(LoadColumn, NavigateMessage.SucceededLoadColumn({ runId: "r1", step: 1, column: "A", url: "data:a" }))
        .resolve(LoadColumn, NavigateMessage.SucceededLoadColumn({ runId: "r1", step: 1, column: "B", url: "data:b" }))
        .send(NavigateMessage.ClickedWeak())
      assert.deepStrictEqual(s.pending[0]!.command.args, { runId: "r1", step: 1, strong: false })
      s.resolve(SendAnswer, NavigateMessage.SucceededSendAnswer({ runId: "r1", step: 1, result: { _tag: "Found", article, issueKept: false } }))
        .resolve(HtmlCommand.Focus, focused)
      assert.deepStrictEqual(s.model.phase, { _tag: "Found", article, issueKept: false })

      // Another issue starts from an empty field.
      s.send(NavigateMessage.ClickedNewIssue()).resolve(HtmlCommand.Focus, focused)
      assert.deepStrictEqual(s.model, { issue: "", run: 1, phase: { _tag: "Setup", error: null } })
    }))

  it.effect("sends the same answer again when its response is lost, and never a changed one", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(NavigatePageNoDeps, {})
      s.send(NavigateMessage.UpdatedIssue({ issue: "Rest" })).send(NavigateMessage.SubmittedIssue())
        .resolve(OpenRun, NavigateMessage.SucceededOpenRun({ run: 1, runId: "r1" }))
        .resolve(HtmlCommand.Focus, focused)
        .resolve(LoadColumn, NavigateMessage.SucceededLoadColumn({ runId: "r1", step: 0, column: "A", url: "data:a" }))
        .resolve(LoadColumn, NavigateMessage.SucceededLoadColumn({ runId: "r1", step: 0, column: "B", url: "data:b" }))
        .send(NavigateMessage.ClickedWeak())
        .resolve(
          SendAnswer,
          NavigateMessage.FailedSendAnswer({ runId: "r1", step: 0, strong: false, reason: "Offline", resend: true })
        )
        .resolve(HtmlCommand.Focus, focused)
      // The step stays, with its envelopes, holding the answer that may be lost.
      assert.deepStrictEqual(s.model.phase, {
        _tag: "Testing",
        runId: "r1",
        step: 0,
        sending: false,
        a: "data:a",
        b: "data:b",
        unsent: { strong: false }
      })
      // Strong or Weak can't change it.
      s.send(NavigateMessage.ClickedStrong())
      assert.strictEqual(s.pending.length, 0)
      s.send(NavigateMessage.ClickedSendAgain())
      assert.deepStrictEqual(s.pending[0]!.command.args, { runId: "r1", step: 0, strong: false })
      s.resolve(SendAnswer, NavigateMessage.SucceededSendAnswer({ runId: "r1", step: 0, result: { _tag: "Found", article, issueKept: true } }))
        .resolve(HtmlCommand.Focus, focused)
      assert.deepStrictEqual(s.model.phase, { _tag: "Found", article, issueKept: true })
    }))

  it.effect("pauses when the server says the run has ended", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(NavigatePageNoDeps, {})
      s.send(NavigateMessage.UpdatedIssue({ issue: "Rest" })).send(NavigateMessage.SubmittedIssue())
        .resolve(OpenRun, NavigateMessage.SucceededOpenRun({ run: 1, runId: "r1" }))
        .resolve(HtmlCommand.Focus, focused)
        .resolve(LoadColumn, NavigateMessage.SucceededLoadColumn({ runId: "r1", step: 0, column: "A", url: "data:a" }))
        .resolve(LoadColumn, NavigateMessage.SucceededLoadColumn({ runId: "r1", step: 0, column: "B", url: "data:b" }))
        .send(NavigateMessage.ClickedStrong())
        .resolve(
          SendAnswer,
          NavigateMessage.FailedSendAnswer({ runId: "r1", step: 0, strong: true, reason: "Ended.", resend: false })
        )
        .resolve(HtmlCommand.Focus, focused)
      assert.deepStrictEqual(s.model.phase, { _tag: "Failed", reason: "Ended.", runId: "r1" })
    }))

  it.effect("keeps the issue when a run can't open or pauses, so it can start again", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(NavigatePageNoDeps, {})
      s.send(NavigateMessage.UpdatedIssue({ issue: "Rest" })).send(NavigateMessage.SubmittedIssue())
        .resolve(OpenRun, NavigateMessage.FailedOpenRun({ run: 1, reason: "Offline" }))
        .resolve(HtmlCommand.Focus, focused)
      assert.deepStrictEqual(s.model.phase, { _tag: "Opening", failed: "Offline" })
      // No run opened, so starting again has none to end.
      s.send(NavigateMessage.ClickedStartAgain()).resolve(HtmlCommand.Focus, focused)
      assert.strictEqual(s.pending.length, 0)
      s.send(NavigateMessage.SubmittedIssue())
        .resolve(OpenRun, NavigateMessage.FailedOpenRun({ run: 2, reason: "Offline" }))
        .resolve(HtmlCommand.Focus, focused)
      s.send(NavigateMessage.ClickedRetryOpen())
      assert.deepStrictEqual(s.pending[0]!.command.args, { run: 2, issue: "Rest" })
      s.resolve(OpenRun, NavigateMessage.SucceededOpenRun({ run: 2, runId: "r1" }))
        .resolve(HtmlCommand.Focus, focused)
        .resolve(LoadColumn, NavigateMessage.FailedLoadColumn({ runId: "r1", step: 0, reason: "This navigation run has ended. Start a new one." }))
        .resolve(HtmlCommand.Focus, focused)
        // The other column's picture, arriving after the pause, changes nothing.
        .resolve(LoadColumn, NavigateMessage.SucceededLoadColumn({ runId: "r1", step: 0, column: "B", url: "data:b" }))
      assert.deepStrictEqual(s.model.phase, { _tag: "Failed", reason: "This navigation run has ended. Start a new one.", runId: "r1" })
      // Starting again ends the run left behind, so the server deletes its issue.
      s.send(NavigateMessage.ClickedStartAgain()).resolve(HtmlCommand.Focus, focused)
      assert.deepStrictEqual(s.pending[0]!.command.args, { runId: "r1" })
      s.resolve(EndRun, NavigateMessage.CompletedEndRun())
      assert.deepStrictEqual(s.model, { issue: "Rest", run: 2, phase: { _tag: "Setup", error: null } })
      // A late answer from the run left behind changes nothing.
      s.send(NavigateMessage.SucceededOpenRun({ run: 2, runId: "r-late" }))
      assert.deepStrictEqual(s.model.phase, { _tag: "Setup", error: null })
    }))
})
