import { Listen } from "#readings/VoiceAnswers"
import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlCommand } from "effect/ui/html"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import { NAVIGATION_STATEMENT } from "#domain/Navigation"
import { columnAlt, LoadColumn, NavigateMessage, NavigatePageNoDeps, OpenRun, SendAnswer } from "./NavigatePage.ts"

const focused = { found: true }
const issueBox = HtmlLocator.role("textbox", { name: "What would you like help with?" })
const strong = HtmlLocator.role("button", { name: "Strong" })

describe("NavigatePage view", () => {
  it.effect("asks for the issue, says it stays private, then shows two sealed columns and the statement", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(NavigatePageNoDeps, {})
      s.expect(HtmlLocator.role("heading", { name: "Navigate", level: 1 })).toExist()
        .expect(HtmlLocator.role("heading", { name: "Name your issue" })).toExist()
        .expect(Locator.text("Signed in, it's kept on your dashboard with the article found, seen only by you, unless you turn that off in Settings. Otherwise it's deleted when your navigation ends.")).toExist()
        .expect(issueBox).toHaveAttribute("maxlength", "500")
        // Nothing to choose: no category, column or article.
        .expect(HtmlLocator.role("button", { name: /categor|column|article/i })).toBeAbsent()
        .expect(HtmlLocator.role("combobox")).toBeAbsent()
        .click("Begin navigating")
        .resolve(HtmlCommand.Focus, focused)
        .expect(HtmlLocator.role("alert")).toHaveText("Write a few words about your issue to begin.")
        .expect(issueBox).toHaveAttribute("aria-invalid", "true")
        .type(issueBox, "Finding patience at work")
        .submit(issueBox)
        .expect(Locator.text("Sealing the columns…")).toExist()
        .resolve(OpenRun, NavigateMessage.SucceededOpenRun({ run: 1, runId: "r1" }))
        .resolve(HtmlCommand.Focus, focused)
        .expect(HtmlLocator.role("heading", { name: "Step 1" })).toHaveAttribute("tabindex", "-1")
        .expect(Locator.text("Finding patience at work")).toExist()
        .expect(Locator.text(NAVIGATION_STATEMENT)).toExist()
        .expect(strong).toHaveAttribute("aria-disabled", "true")
        .resolve(LoadColumn, NavigateMessage.SucceededLoadColumn({ runId: "r1", step: 0, column: "A", url: "data:image/png;base64,QQ==" }))
        .resolve(LoadColumn, NavigateMessage.SucceededLoadColumn({ runId: "r1", step: 0, column: "B", url: "data:image/png;base64,Qg==" })).expectMount(Listen())
        .expect(HtmlLocator.role("img", { name: columnAlt("A") })).toExist()
        .expect(HtmlLocator.role("img", { name: columnAlt("B") })).toExist()
        .expect(strong).toHaveAttribute("aria-disabled", "false")
        .expect(Locator.text("Step 1 is ready. Test, then choose Strong for column A or Weak for column B.")).toExist()
        .click(strong)
        .resolve(SendAnswer, NavigateMessage.SucceededSendAnswer({
          runId: "r1",
          step: 0,
          result: { _tag: "Found", article: { id: "sc-patience", title: "Patience" }, issueKept: false }
        }))
        .resolve(HtmlCommand.Focus, focused)
        .expect(HtmlLocator.role("heading", { name: "Your article" })).toExist()
        .expect(Locator.text("Your issue has been deleted from the server now that this navigation is done. It was never shown to anyone or added to any stats.")).toExist()
        .expect(HtmlLocator.role("link", { name: "Patience" })).toHaveAttribute("href", "/archive/page/sc-patience")
        .click("Navigate another issue")
        .resolve(HtmlCommand.Focus, focused)
        .expect(issueBox).toHaveValue("")
    }))

  it.effect("offers to send the same answer again when its response is lost", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(NavigatePageNoDeps, {})
      s.type(issueBox, "Rest")
        .click("Begin navigating")
        .resolve(OpenRun, NavigateMessage.SucceededOpenRun({ run: 1, runId: "r1" }))
        .resolve(HtmlCommand.Focus, focused)
        .resolve(LoadColumn, NavigateMessage.SucceededLoadColumn({ runId: "r1", step: 0, column: "A", url: "data:image/png;base64,QQ==" }))
        .resolve(LoadColumn, NavigateMessage.SucceededLoadColumn({ runId: "r1", step: 0, column: "B", url: "data:image/png;base64,Qg==" })).expectMount(Listen())
        .click(HtmlLocator.role("button", { name: "Weak" }))
        .resolve(SendAnswer, NavigateMessage.FailedSendAnswer({ runId: "r1", step: 0, strong: false, reason: "Check your connection.", resend: true }))
        .resolve(HtmlCommand.Focus, focused)
        .expect(HtmlLocator.role("alert")).toHaveText("Your answer, Weak, may not have reached the server. Check your connection, then send it again.")
        .expect(strong).toHaveAttribute("aria-disabled", "true")
        .expect(HtmlLocator.role("img", { name: columnAlt("A") })).toExist()
        .click("Send Weak again")
        .resolve(SendAnswer, NavigateMessage.SucceededSendAnswer({ runId: "r1", step: 0, result: { _tag: "Next", step: 1 } }))
        .expect(HtmlLocator.role("heading", { name: "Step 2" })).toExist()
        .expect(HtmlLocator.role("alert")).toBeAbsent()
        .resolve(LoadColumn, NavigateMessage.SucceededLoadColumn({ runId: "r1", step: 1, column: "A", url: "data:image/png;base64,QQ==" }))
        .resolve(LoadColumn, NavigateMessage.SucceededLoadColumn({ runId: "r1", step: 1, column: "B", url: "data:image/png;base64,Qg==" })).expectMount(Listen())
        .expect(strong).toHaveAttribute("aria-disabled", "false")
    }))

  it.effect("explains a run that couldn't open, and offers to try again", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(NavigatePageNoDeps, {})
      s.type(issueBox, "Rest")
        .click("Begin navigating")
        .resolve(OpenRun, NavigateMessage.FailedOpenRun({ run: 1, reason: "That's a lot of sessions for one hour." }))
        .resolve(HtmlCommand.Focus, focused)
        .expect(HtmlLocator.role("heading", { name: "The navigation is waiting to begin" })).toExist()
        .expect(HtmlLocator.role("alert")).toHaveText("That's a lot of sessions for one hour.")
        .click("Change the issue")
        .resolve(HtmlCommand.Focus, focused)
        .expect(issueBox).toHaveValue("Rest")
    }))
})
