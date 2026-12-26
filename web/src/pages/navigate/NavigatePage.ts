// Navigation mode (/navigate): find the article that is highest and best
// for resolving an issue. The tester writes the issue in their own words;
// it stays with their own run and is never shown to anyone else or added to
// any shared data. Then each step shows two sealed columns, A and B, and the
// one statement "The article that is highest and best for resolving my
// issue is in column A." Strong keeps column A, Weak keeps column B, and the
// server splits what's left again, from categories down to articles, until
// one article remains. Both columns stay sealed until then, so the mind
// can't steer toward an article it knows: the page never learns what a
// column holds, only its envelope. Loaded on demand (see App).
import "./Navigate.css"
import { VoiceAnswers } from "#readings/VoiceAnswers"
import { Effect, Layer, Schema } from "effect"
import { Base64 } from "effect/encoding"
import { Command, Component, Head, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import { FoundArticle, MAX_ISSUE_LENGTH, NAVIGATION_STATEMENT, NavigationColumn, NavigationResult } from "#domain/Navigation"
import { NavigationClient } from "#navigation/services/NavigationClient"
import { AppRoute } from "#routes"

// The errors the server explains in its own words. Anything else means the
// request or its response was lost on the way.
const explained = (error: unknown): string | null => {
  const tagged = error as { readonly _tag?: string; readonly message?: string }
  switch (tagged._tag) {
    case "InvalidIssue":
    case "NothingToNavigate":
    case "ReadingUnavailable":
    case "TooManyReadings":
      return tagged.message ?? "The navigation couldn't continue."
    default:
      return null
  }
}

// What a tester sees when a request fails: the server's own words for the
// errors it explains, a plain note for anything else.
const reasonFor = (error: unknown): string =>
  explained(error) ?? "The navigation couldn't reach the server. Check your connection, then try again."

export const NavigatePhase = UiSchema.TaggedEnum({
  // Writing the issue; `error` says what's missing.
  Setup: { error: Schema.NullOr(Schema.String) },
  // The server opens the run; `failed` says why it couldn't.
  Opening: { failed: Schema.NullOr(Schema.String) },
  // A step: the two columns' envelope pictures (null while they load).
  // `unsent` is an answer that may not have reached the server (its
  // response was lost): it can be sent again, unchanged, and the server
  // answers a resend with the same result without counting it twice.
  Testing: {
    runId: Schema.String,
    step: Schema.Int,
    sending: Schema.Boolean,
    a: Schema.NullOr(Schema.String),
    b: Schema.NullOr(Schema.String),
    unsent: Schema.NullOr(Schema.Struct({ strong: Schema.Boolean }))
  },
  // `runId` is the run that stopped, if one had opened: starting again
  // ends it, so its issue is deleted.
  Failed: { reason: Schema.String, runId: Schema.NullOr(Schema.String) },
  // `issueKept`: the issue stays on the tester's dashboard (they chose to
  // keep their runs) or was deleted as the run finished.
  Found: { article: FoundArticle, issueKept: Schema.Boolean }
})
export type NavigatePhase = typeof NavigatePhase.Type

export const NavigateModel = Schema.Struct({
  issue: Schema.String,
  // Counts runs begun, so a late answer for a run left behind is told apart.
  run: Schema.Int,
  phase: NavigatePhase
})
export type NavigateModel = typeof NavigateModel.Type

export const NavigateMessage = UiSchema.TaggedEnum({
  UpdatedIssue: { issue: Schema.String },
  SubmittedIssue: {},
  SucceededOpenRun: { run: Schema.Int, runId: Schema.String },
  FailedOpenRun: { run: Schema.Int, reason: Schema.String },
  ClickedRetryOpen: {},
  SucceededLoadColumn: { runId: Schema.String, step: Schema.Int, column: NavigationColumn, url: Schema.String },
  FailedLoadColumn: { runId: Schema.String, step: Schema.Int, reason: Schema.String },
  ClickedStrong: {},
  ClickedWeak: {},
  SucceededSendAnswer: { runId: Schema.String, step: Schema.Int, result: NavigationResult },
  // `resend` when the answer may not have arrived (no explained error).
  FailedSendAnswer: { runId: Schema.String, step: Schema.Int, strong: Schema.Boolean, reason: Schema.String, resend: Schema.Boolean },
  ClickedSendAgain: {},
  ClickedStartAgain: {},
  ClickedNewIssue: {},
  CompletedEndRun: {}
})
export type NavigateMessage = typeof NavigateMessage.Type

// Opens a run on the issue. The issue is all it sends: no category, column
// or article.
export class OpenRun extends Command.Service<OpenRun>()("navigate/OpenRun", {
  args: { run: Schema.Int, issue: Schema.String },
  success: NavigateMessage
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const client = yield* NavigationClient
    return ({ run, issue }) =>
      client.navigation.openRun({ payload: { issue } }).pipe(Effect.match({
        onSuccess: ({ id }) => NavigateMessage.SucceededOpenRun({ run, runId: id }),
        onFailure: (error) => NavigateMessage.FailedOpenRun({ run, reason: reasonFor(error) })
      }))
  }))
}

// A column's sealed envelope, as a data URL.
export class LoadColumn extends Command.Service<LoadColumn>()("navigate/LoadColumn", {
  args: { runId: Schema.String, step: Schema.Int, column: NavigationColumn },
  success: NavigateMessage
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const client = yield* NavigationClient
    return ({ runId, step, column }) =>
      client.navigation.column({ params: { id: runId }, query: { step, column } }).pipe(Effect.match({
        onSuccess: (png) =>
          NavigateMessage.SucceededLoadColumn({ runId, step, column, url: `data:image/png;base64,${Base64.encode(png)}` }),
        onFailure: (error) => NavigateMessage.FailedLoadColumn({ runId, step, reason: reasonFor(error) })
      }))
  }))
}

export class SendAnswer extends Command.Service<SendAnswer>()("navigate/SendAnswer", {
  args: { runId: Schema.String, step: Schema.Int, strong: Schema.Boolean },
  success: NavigateMessage
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const client = yield* NavigationClient
    return ({ runId, step, strong }) =>
      client.navigation.answer({ params: { id: runId }, payload: { step, strong } }).pipe(Effect.match({
        onSuccess: (result) => NavigateMessage.SucceededSendAnswer({ runId, step, result }),
        onFailure: (error) =>
          NavigateMessage.FailedSendAnswer({ runId, step, strong, reason: reasonFor(error), resend: explained(error) === null })
      }))
  }))
}

// Ends a run left unfinished, so the server deletes its issue. Whatever
// happens, there's nothing to show: an unfinished run is ended anyway once
// abandoned for a day.
export class EndRun extends Command.Service<EndRun>()("navigate/EndRun", {
  args: { runId: Schema.String },
  success: NavigateMessage
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const client = yield* NavigationClient
    return ({ runId }) =>
      client.navigation.endRun({ params: { id: runId } }).pipe(Effect.match({
        onSuccess: () => NavigateMessage.CompletedEndRun(),
        onFailure: () => NavigateMessage.CompletedEndRun()
      }))
  }))
}

// Each phase has a heading that takes focus when it changes, so keyboard and
// screen reader users follow along when the buttons they used are replaced.
const StepHeading = Html.ref("Navigate.heading", "h2")
const focusStep = HtmlCommand.focus(StepHeading, () => Component.noop)
const IssueField = Html.ref("Navigate.issue", "textarea")
const focusIssue = HtmlCommand.focus(IssueField, () => Component.noop)
const SendAgainButton = Html.ref("Navigate.sendAgain", "button")
const focusSendAgain = HtmlCommand.focus(SendAgainButton, () => Component.noop)

const loadColumns = (runId: string, step: number) => [
  LoadColumn.make({ runId, step, column: "A" }),
  LoadColumn.make({ runId, step, column: "B" })
]

const testingAt = (phase: NavigatePhase, runId: string, step: number) =>
  phase._tag === "Testing" && phase.runId === runId && phase.step === step ? phase : null

export const NavigatePageNoDeps = Html.component({
  name: "NavigatePage",
  model: NavigateModel,
  message: NavigateMessage
}).make({
  init: () => ({ issue: "", run: 0, phase: NavigatePhase.Setup({ error: null }) }),
  update: ($, message) => {
    const m = $.model
    const open = (run: number) =>
      $.evolve({ run, phase: NavigatePhase.Opening({ failed: null }) }).run(OpenRun.make({ run, issue: m.issue.trim() }))
    const fail = (reason: string, runId: string) => $.evolve({ phase: NavigatePhase.Failed({ reason, runId }) }).run(focusStep)
    const answer = (strong: boolean) => {
      const phase = m.phase
      return phase._tag === "Testing" && !phase.sending && phase.unsent === null && phase.a !== null && phase.b !== null
        ? $.evolve({ phase: { ...phase, sending: true } }).run(SendAnswer.make({ runId: phase.runId, step: phase.step, strong }))
        : m
    }
    return NavigateMessage.match(message, {
      UpdatedIssue: ({ issue }) => m.phase._tag === "Setup" ? $.evolve({ issue }) : m,
      SubmittedIssue: () => {
        if (m.phase._tag !== "Setup") return m
        if (m.issue.trim().length === 0) {
          return $.evolve({ phase: NavigatePhase.Setup({ error: "Write a few words about your issue to begin." }) }).run(focusIssue)
        }
        return open(m.run + 1)
      },
      SucceededOpenRun: ({ run, runId }) =>
        m.phase._tag === "Opening" && m.run === run
          ? $.evolve({ phase: NavigatePhase.Testing({ runId, step: 0, sending: false, a: null, b: null, unsent: null }) })
            .run(...loadColumns(runId, 0), focusStep)
          : m,
      FailedOpenRun: ({ run, reason }) =>
        m.phase._tag === "Opening" && m.run === run ? $.evolve({ phase: NavigatePhase.Opening({ failed: reason }) }).run(focusStep) : m,
      ClickedRetryOpen: () => m.phase._tag === "Opening" && m.phase.failed !== null ? open(m.run) : m,
      SucceededLoadColumn: ({ runId, step, column, url }) => {
        const phase = testingAt(m.phase, runId, step)
        return phase === null ? m : $.evolve({ phase: column === "A" ? { ...phase, a: url } : { ...phase, b: url } })
      },
      FailedLoadColumn: ({ runId, step, reason }) => testingAt(m.phase, runId, step) === null ? m : fail(reason, runId),
      ClickedStrong: () => answer(true),
      ClickedWeak: () => answer(false),
      SucceededSendAnswer: ({ runId, step, result }) => {
        const phase = testingAt(m.phase, runId, step)
        if (phase === null || !phase.sending) return m
        return result._tag === "Next"
          ? $.evolve({ phase: { ...phase, step: result.step, sending: false, a: null, b: null, unsent: null } })
            .run(...loadColumns(runId, result.step))
          : $.evolve({ phase: NavigatePhase.Found({ article: result.article, issueKept: result.issueKept }) }).run(focusStep)
      },
      FailedSendAnswer: ({ runId, step, strong, reason, resend }) => {
        const phase = testingAt(m.phase, runId, step)
        if (phase === null) return m
        return resend
          ? $.evolve({ phase: { ...phase, sending: false, unsent: { strong } } }).run(focusSendAgain)
          : fail(reason, runId)
      },
      // The same answer again, never a changed one.
      ClickedSendAgain: () => {
        const phase = m.phase
        return phase._tag === "Testing" && !phase.sending && phase.unsent !== null
          ? $.evolve({ phase: { ...phase, sending: true, unsent: null } })
            .run(SendAnswer.make({ runId: phase.runId, step: phase.step, strong: phase.unsent.strong }))
          : m
      },
      // The issue stays in the page, ready for a fresh run; the run left
      // behind is ended, so the server deletes its copy.
      ClickedStartAgain: () => {
        const phase = m.phase
        const left = phase._tag === "Failed" ? phase.runId : phase._tag === "Testing" && phase.unsent !== null ? phase.runId : null
        if (!(phase._tag === "Failed" || (phase._tag === "Opening" && phase.failed !== null) || left !== null)) return m
        const next = $.evolve({ phase: NavigatePhase.Setup({ error: null }) })
        return left === null ? next.run(focusStep) : next.run(focusStep, EndRun.make({ runId: left }))
      },
      ClickedNewIssue: () =>
        m.phase._tag === "Found" ? $.evolve({ issue: "", phase: NavigatePhase.Setup({ error: null }) }).run(focusStep) : m,
      CompletedEndRun: () => m
    })
  },
  head: () => [Head.title("Navigate")],
  view: (h, model) =>
    h.section.class("page navigate").children(
      h.h1("Navigate"),
      h.p.class("lede").children(
        "Find the article that is highest and best for resolving an issue in your life. You test one statement at each step, and the server narrows the articles, from categories down to one article. Want to calibrate topics instead? Try a ",
        h.a.attr("href", AppRoute.Sessions.href()).children("calibration session"),
        "."
      ),
      h.p.class("visually-hidden").attr("role", "status").children(announcement(model.phase)),
      NavigatePhase.match(model.phase, {
        Setup: ({ error }) => SetupView(h, model.issue, error),
        Opening: ({ failed }) => OpeningView(h, failed),
        Testing: (t) => TestingView(h, model.issue, t),
        Failed: ({ reason }) =>
          h.div.class("tester").children(
            Heading(h, "The navigation paused"),
            h.p.attr("role", "alert").children(reason),
            h.button.class("button").on("click", NavigateMessage.ClickedStartAgain()).children("Start again")
          ),
        Found: ({ article, issueKept }) => FoundView(h, article, issueKept)
      })
    )
})

const Heading = (h: Html.H<NavigateMessage>, text: string) =>
  h.h2.class("tester-heading").ref(StepHeading).attr("tabindex", "-1").children(text)

// What a screen reader hears as each step's envelopes arrive: focus stays
// on the answer buttons between steps.
export const announcement = (phase: NavigatePhase): string =>
  phase._tag === "Testing"
    ? phase.a === null || phase.b === null
      ? `Loading step ${phase.step + 1}.`
      : `Step ${phase.step + 1} is ready. Test, then choose Strong for column A or Weak for column B.`
    : ""

const SetupView = (h: Html.H<NavigateMessage>, issue: string, error: string | null) =>
  h.form.class("tester navigate-setup").attr("aria-labelledby", "navigate-setup-title")
    .on("submit", NavigateMessage.SubmittedIssue())
    .children(
      h.h2.class("tester-heading").id("navigate-setup-title").ref(StepHeading).attr("tabindex", "-1").children("Name your issue"),
      h.label.attr("for", "navigate-issue").children("What would you like help with?"),
      h.textarea.id("navigate-issue").ref(IssueField)
        .attrs({ rows: "4", maxlength: String(MAX_ISSUE_LENGTH), "aria-describedby": "navigate-issue-note" })
        .attr("aria-invalid", error === null ? "false" : "true")
        .value(issue)
        .on("input", ({ value }) => NavigateMessage.UpdatedIssue({ issue: value })),
      h.p.class("tester-note").id("navigate-issue-note").children(
        "Your issue is yours alone: it's never shown to anyone else or added to any shared data or stats. Signed in, it's kept on your dashboard with the article found, seen only by you, unless you turn that off in Settings. Otherwise it's deleted when your navigation ends."
      ),
      error !== null && h.p.attr("role", "alert").children(error),
      h.p.class("tester-note").children(
        "Each step shows two sealed columns of articles, A and B. They stay sealed until the end, so your mind can't steer toward an article it knows. Hold your issue in mind and test the statement: Strong for column A, Weak for column B."
      ),
      h.button.class("button").attr("type", "submit").children("Begin navigating")
    )

const OpeningView = (h: Html.H<NavigateMessage>, failed: string | null) =>
  failed === null
    ? h.div.class("tester").children(h.p.class("muted").attr("role", "status").children("Sealing the columns…"))
    : h.div.class("tester").children(
      Heading(h, "The navigation is waiting to begin"),
      h.p.attr("role", "alert").children(failed),
      h.div.class("answer-row").children(
        h.button.class("button").on("click", NavigateMessage.ClickedRetryOpen()).children("Try again"),
        h.button.class("link-button").on("click", NavigateMessage.ClickedStartAgain()).children("Change the issue")
      )
    )

// What each column's picture says to assistive technology.
export const columnAlt = (column: NavigationColumn) =>
  `Column ${column}, a sealed envelope. Its articles stay hidden until your navigation is done.`

const ColumnView = (h: Html.H<NavigateMessage>, column: NavigationColumn, url: string | null, key: string) =>
  h.figure.class("navigate-column").children(
    h.figcaption.class("navigate-column-label").attr("aria-hidden", "true").children(column),
    h.div.class("envelope-picture").children(
      url === null
        ? h.div.class("envelope-wait").attr("aria-hidden", "true")
        : h.img.key(key).attrs({ src: url, alt: columnAlt(column), draggable: "false" })
    )
  )

const TestingView = (h: Html.H<NavigateMessage>, issue: string, t: Extract<NavigatePhase, { _tag: "Testing" }>) => {
  // aria-disabled, not disabled: the button keeps focus between steps.
  const waiting = t.sending || t.unsent !== null || t.a === null || t.b === null
  return h.div.class("tester").children(
    Heading(h, `Step ${t.step + 1}`),
    h.p.class("tester-label").children("Your issue, held in mind:"),
    h.p.class("navigate-issue-text").children(issue.trim()),
    h.div.class("navigate-columns").children(
      ColumnView(h, "A", t.a, `${t.runId}-${t.step}-A`),
      ColumnView(h, "B", t.b, `${t.runId}-${t.step}-B`)
    ),
    h.p.class("navigate-statement").children(NAVIGATION_STATEMENT),
    h.p.class("tester-note").children("Test the statement, then record what you felt: Strong for column A, Weak for column B."),
    !waiting && VoiceAnswers(h, t.step, NavigateMessage.ClickedStrong(), NavigateMessage.ClickedWeak()),
    h.div.class("answer-row").children(
      h.button.class("answer strong").attr("aria-disabled", waiting ? "true" : "false")
        .on("click", NavigateMessage.ClickedStrong()).children("Strong"),
      h.button.class("answer weak").attr("aria-disabled", waiting ? "true" : "false")
        .on("click", NavigateMessage.ClickedWeak()).children("Weak")
    ),
    t.unsent !== null && h.div.class("navigate-unsent").children(
      h.p.attr("role", "alert").children(
        `Your answer, ${t.unsent.strong ? "Strong" : "Weak"}, may not have reached the server. Check your connection, then send it again.`
      ),
      h.div.class("answer-row").children(
        h.button.class("button").ref(SendAgainButton).on("click", NavigateMessage.ClickedSendAgain()).children(
          `Send ${t.unsent.strong ? "Strong" : "Weak"} again`
        ),
        h.button.class("link-button").on("click", NavigateMessage.ClickedStartAgain()).children("Start again")
      )
    )
  )
}

const FoundView = (h: Html.H<NavigateMessage>, article: FoundArticle, issueKept: boolean) =>
  h.div.class("tester").children(
    Heading(h, "Your article"),
    h.p.class("tester-label").children("The columns open. The article that is highest and best for resolving your issue:"),
    h.p.class("reveal-thing").children(
      h.a.attr("href", AppRoute.ArchiveTopic.href({ params: { id: article.id } })).children(article.title)
    ),
    h.p.class("tester-note").children(
      issueKept
        ? "Your issue and this article are kept on your dashboard, seen only by you. You can delete them there."
        : "Your issue has been deleted from the server now that this navigation is done. It was never shown to anyone or added to any stats."
    ),
    h.button.class("button").on("click", NavigateMessage.ClickedNewIssue()).children("Navigate another issue")
  )

export const NavigatePage = NavigatePageNoDeps.pipe(
  Component.provide(Layer.mergeAll(OpenRun.layer, LoadColumn.layer, SendAnswer.layer, EndRun.layer).pipe(Layer.provide(NavigationClient.layer)))
)
