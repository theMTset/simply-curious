import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { Router } from "effect/ui"
import { HtmlCommand } from "effect/ui/html"
import { Story } from "effect/ui/testing"
import type { Article } from "#domain/Article"
import { ProposeDescription } from "../queries/Descriptions.ts"
import { ArticleEditorMessage, ArticleEditorNoDeps, ClearDraft, LoadCopy } from "./ArticleEditor.ts"

const article: Article = {
  id: "awe",
  slug: "awe",
  title: "Awe",
  summary: "A feeling of vastness.",
  category: "c",
  subcategory: "s",
  aliases: "",
  kind: "ordinary",
  blocks: []
}
const attempt = { _tag: "Navigate", href: "/archive", replace: false } as const

describe("ArticleEditor", () => {
  it.effect("asks before leaving with unsaved changes, and leaves when told to", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(ArticleEditorNoDeps, { article, hash: "h", current: null, signedIn: true })
      s.resolve(LoadCopy, ArticleEditorMessage.LoadedCopy({ saved: null, draft: null, revision: 0 }))
        .send(ArticleEditorMessage.EditedField({ key: JSON.stringify(["summary"]), value: "Vast." }))
      assert.strictEqual(s.model.dirty, true)
      // The question takes focus; staying puts focus back on "Save a draft".
      s.send(ArticleEditorMessage.AttemptedLeave({ attempt })).expectExact(HtmlCommand.Focus)
      assert.deepStrictEqual(s.model.leaving, attempt)
      s.resolve(HtmlCommand.Focus, { found: true })
      s.send(ArticleEditorMessage.ClickedStay()).expectExact(HtmlCommand.Focus)
      assert.strictEqual(s.model.leaving, null)
      s.resolve(HtmlCommand.Focus, { found: true })
      s.send(ArticleEditorMessage.AttemptedLeave({ attempt }))
        .resolve(HtmlCommand.Focus, { found: true })
        .send(ArticleEditorMessage.ClickedLeaveAnyway())
        .expectExact(Router.Retry)
      assert.deepStrictEqual(s.pending[0]!.command.args, { attempt })
      assert.strictEqual(s.model.dirty, false)
      s.resolve(Router.Retry, "navigated")
    }))

  it.effect("proposes the edited document when signed in, then clears the draft", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(ArticleEditorNoDeps, { article, hash: "h", current: null, signedIn: true })
      s.resolve(LoadCopy, ArticleEditorMessage.LoadedCopy({ saved: null, draft: { ...article, summary: "Drafted." }, revision: 2 }))
        .send(ArticleEditorMessage.EditedField({ key: JSON.stringify(["summary"]), value: "Vast." }))
        .send(ArticleEditorMessage.ClickedPropose())
      assert.strictEqual(s.model.phase, "saving")
      assert.deepStrictEqual(s.pending[0]!.command.args, { params: { topic: "awe" }, payload: { body: { ...article, summary: "Vast." } } })
      s.resolve(ProposeDescription, { id: "d1" })
      assert.strictEqual(s.model.dirty, false)
      assert.deepStrictEqual(s.pending[0]!.command.args, { original: article, hash: "h", expected: 2 })
      s.resolve(ClearDraft, ArticleEditorMessage.ClearedDraft({ revision: 3 }))
      assert.strictEqual(s.model.revision, 3)
      assert.strictEqual(s.model.phase, "ready")
    }))

  it.effect("proposes nothing while signed out, and keeps a refusal's reason", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(ArticleEditorNoDeps, { article, hash: "h", current: null, signedIn: false })
      s.resolve(LoadCopy, ArticleEditorMessage.LoadedCopy({ saved: null, draft: null, revision: 0 }))
        .send(ArticleEditorMessage.ClickedPropose())
      assert.strictEqual(s.pending.length, 0)
      assert.strictEqual(s.model.phase, "ready")
      s.send(ArticleEditorMessage.FailedPropose({ reason: "This matches the current description. Change something, then propose it." }))
      assert.strictEqual(s.model.notice, "This matches the current description. Change something, then propose it.")
    }))
})
