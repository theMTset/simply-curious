import { readFileSync } from "node:fs"
import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { HttpClient } from "effect/http"
import { Component, Router } from "effect/ui"
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import type { Article } from "#domain/Article"
import { SOURCE_REVISION, storageKey } from "#domain/editor"
import { AppRoute } from "#routes"
import { findArticle } from "#server/catalog/articles"
import { topics } from "#server/catalog/catalog"
import { serverHttpClient, signInAs } from "#testing/ServerHttpClient"
import { ProposeDescription } from "../queries/Descriptions.ts"
import { DescriptionsClient } from "../services/DescriptionsClient.ts"
import { LocalCopies } from "../services/LocalCopies.ts"
import { ArticleEditorNoDeps, ClearDraft, LoadCopy, SaveCopy } from "./ArticleEditor.ts"

const article: Article = {
  id: "awe",
  slug: "awe",
  title: "Awe",
  summary: "A feeling of vastness.",
  category: "c",
  subcategory: "s",
  aliases: "",
  kind: "ordinary",
  blocks: [
    { kind: "heading", level: 2, children: [{ kind: "text", text: "What it is" }] },
    {
      kind: "paragraph",
      children: [
        { kind: "text", text: "See " },
        { kind: "link", url: "https://example.org/awe", children: [{ kind: "text", text: "this" }] }
      ]
    }
  ]
}
const props = { article, hash: "h1", current: null, signedIn: true }

// The editor over an in-memory store, proposing to the real Worker
// handlers (the HttpClient in `layer`).
const editorWith = (store: Map<string, string>) =>
  ArticleEditorNoDeps.pipe(
    Component.provide(Layer.mergeAll(
      Layer.mergeAll(LoadCopy.layer, SaveCopy.layer, ClearDraft.layer).pipe(Layer.provide(LocalCopies.memory(store))),
      ProposeDescription.layer.pipe(Layer.provide(DescriptionsClient.layer))
    ))
  )
const layer = Layer.mergeAll(Router.memory({ routes: AppRoute, url: "/editor/awe" }), serverHttpClient())
  .pipe(Layer.provideMerge(TestHost.layer()))
const stored = (store: Map<string, string>) => JSON.parse(store.get(storageKey("awe"))!) as Record<string, any>

const summary = HtmlLocator.role("textbox", { name: "Summary" })

// The in-memory D1 answers each query a macrotask later, as D1 would, which
// outlasts a settle's grace: wait in real time until `found` holds.
const waitFor = (found: () => boolean) =>
  Effect.gen(function*() {
    for (let i = 0; i < 200 && !found(); i++) {
      yield* Effect.promise(() => new Promise((resolve) => setTimeout(resolve, 2)))
      yield* TestHost.settle
    }
  })
const status = HtmlLocator.role("status")

describe("ArticleEditor", () => {
  it.effect("loads a copy saved in this browser by the earlier editor", () =>
    Effect.gen(function*() {
      const store = new Map<string, string>()
      const saved = { ...article, summary: "Vastness, and wonder." }
      store.set(storageKey("awe"), JSON.stringify({ schema: 1, articleId: "awe", sourceRevision: SOURCE_REVISION, sourceHash: "h1", revision: 1, saved, draft: null }))
      const again = yield* HtmlPlay.make(editorWith(store), props)
      yield* again.expect(status).toHaveText("Your saved copy is loaded.")
      yield* again.expect(summary).toHaveValue("Vastness, and wonder.")
    }).pipe(Effect.provide(layer)))

  it.effect("keeps a draft apart from the saved copy, and brings it back", () =>
    Effect.gen(function*() {
      const store = new Map<string, string>()
      const play = yield* HtmlPlay.make(editorWith(store), props)
      yield* play.type(HtmlLocator.role("textbox", { name: "Text 4" }), "Behold ")
      yield* play.click(HtmlLocator.role("button", { name: "Save a draft" }))
      yield* play.expect(status).toHaveText("Draft saved in this browser. Your saved copy is unchanged.")
      assert.strictEqual(stored(store).saved, null)
      assert.strictEqual(stored(store).draft.blocks[1].children[0].text, "Behold ")
      const again = yield* HtmlPlay.make(editorWith(store), props)
      yield* again.expect(status).toHaveText("Your draft is back. Propose it when it's ready, or keep editing.")
      yield* again.expect(HtmlLocator.role("textbox", { name: "Text 4" })).toHaveValue("Behold ")
    }).pipe(Effect.provide(layer)))

  it.effect("keeps an unsafe link as typed, and waits to save until it's fixed", () =>
    Effect.gen(function*() {
      const store = new Map<string, string>()
      const play = yield* HtmlPlay.make(editorWith(store), props)
      const link = HtmlLocator.role("textbox", { name: "Link destination 5" })
      yield* play.type(link, "javascript:alert(1)")
      yield* play.expect(link).toHaveValue("javascript:alert(1)")
      yield* play.expect(link).toHaveAttribute("aria-invalid", "true")
      yield* play.expect(HtmlLocator.role("alert")).toHaveText(
        "Enter a complete https:// or http:// address, or an archive link. Your text is kept here until it is valid."
      )
      yield* play.expect(HtmlLocator.role("button", { name: "Propose this edit" })).toHaveAttribute("disabled", "")
      yield* play.expect(HtmlLocator.role("button", { name: "Save a draft" })).toHaveAttribute("disabled", "")
      yield* play.type(link, "https://example.org/wonder")
      yield* play.click(HtmlLocator.role("button", { name: "Save a draft" }))
      yield* play.expect(status).toHaveText("Draft saved in this browser. Your saved copy is unchanged.")
      assert.strictEqual(stored(store).draft.blocks[1].children[1].url, "https://example.org/wonder")
    }).pipe(Effect.provide(layer)))

  it.effect("won't overwrite a copy saved in another tab", () =>
    Effect.gen(function*() {
      const store = new Map<string, string>()
      const play = yield* HtmlPlay.make(editorWith(store), props)
      yield* play.expect(status).toHaveText("Ready. Save a draft to keep work in this browser; propose your edit to have it calibrated.")
      const other = { schema: 1, articleId: "awe", sourceRevision: SOURCE_REVISION, sourceHash: "h1", revision: 1, saved: { ...article, summary: "Other tab." }, draft: null }
      store.set(storageKey("awe"), JSON.stringify(other))
      yield* play.type(summary, "Mine.")
      yield* play.click(HtmlLocator.role("button", { name: "Save a draft" }))
      yield* play.expect(status).toHaveText(
        "This article's copy was saved in another tab. Copy the recovery JSON, then reload to see the newer copy."
      )
      assert.strictEqual(stored(store).saved.summary, "Other tab.")
      yield* play.expect(summary).toHaveValue("Mine.")
    }).pipe(Effect.provide(layer)))

  it.effect("shows a copy made from an earlier version of the article, and replaces it on save", () =>
    Effect.gen(function*() {
      const store = new Map<string, string>()
      const old = JSON.stringify({ schema: 1, articleId: "awe", sourceRevision: SOURCE_REVISION, sourceHash: "h0", revision: 3, saved: article, draft: null })
      store.set(storageKey("awe"), old)
      const play = yield* HtmlPlay.make(editorWith(store), props)
      yield* play.expect(status).toHaveText(
        "The copy kept in this browser was made from an earlier version of this article. It's shown below so you can copy it; saving here replaces it."
      )
      yield* play.expect(HtmlLocator.role("textbox", { name: "The copy kept in this browser, as it is" })).toHaveValue(old)
      yield* play.click(HtmlLocator.role("button", { name: "Save a draft" }))
      yield* play.expect(status).toHaveText("Draft saved in this browser. Your saved copy is unchanged.")
      assert.deepInclude(stored(store), { sourceHash: "h1", revision: 1 })
    }).pipe(Effect.provide(layer)))

  it.effect("asks a signed-out person to sign in before proposing, and still keeps drafts", () =>
    Effect.gen(function*() {
      const store = new Map<string, string>()
      const play = yield* HtmlPlay.make(editorWith(store), { ...props, signedIn: false })
      const propose = HtmlLocator.role("button", { name: "Propose this edit" })
      yield* play.expect(propose).toHaveAttribute("disabled", "")
      yield* play.expect(propose).toHaveAttribute("aria-describedby", "editor-sign-in")
      yield* play.expect(Locator.text("Sign in to propose your edit.")).toExist()
      yield* play.type(summary, "Drafted while signed out.")
      yield* play.click(HtmlLocator.role("button", { name: "Save a draft" }))
      yield* play.expect(status).toHaveText("Draft saved in this browser. Your saved copy is unchanged.")
    }).pipe(Effect.provide(layer)))

  it.effect("asks before leaving unsaved work, and staying returns focus to a button that works signed out", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(editorWith(new Map()), { ...props, signedIn: false })
      yield* play.expect(status).toHaveText("Ready. Save a draft to keep work in this browser; propose your edit to have it calibrated.")
      yield* play.type(summary, "Not saved yet.")
      yield* Effect.forkChild((yield* Router.Router).navigate("/archive"))
      const stay = HtmlLocator.role("button", { name: "Stay and save" })
      yield* play.expect(stay).toBeFocused()
      yield* play.click(stay)
      yield* play.expect(HtmlLocator.role("button", { name: "Save a draft" })).toBeFocused()
    }).pipe(Effect.provide(layer)))

  it.effect("starts from the current approved description", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(editorWith(new Map()), { ...props, current: { ...article, summary: "The approved summary." } })
      yield* play.expect(summary).toHaveValue("The approved summary.")
    }).pipe(Effect.provide(layer)))

  it.effect("proposes the edit to the server when signed in, and clears the draft", () =>
    Effect.gen(function*() {
      const topic = topics.find((t) => findArticle(t.id) !== undefined && t.id !== "awe")!
      const real = JSON.parse(readFileSync(new URL(`../../../public${findArticle(topic.id)!.asset}`, import.meta.url), "utf8")) as Article
      const store = new Map<string, string>()
      yield* signInAs("editor@example.com")
      const play = yield* HtmlPlay.make(editorWith(store), { article: real, hash: findArticle(topic.id)!.hash, current: null, signedIn: true })
      yield* play.type(summary, "A proposed summary.")
      yield* play.click(HtmlLocator.role("button", { name: "Save a draft" }))
      yield* play.expect(status).toHaveText("Draft saved in this browser. Your saved copy is unchanged.")
      yield* play.click(HtmlLocator.role("button", { name: "Propose this edit" }))
      yield* waitFor(() => !Locator.textOf(play.root.get(status)).startsWith("Proposing"))
      yield* play.expect(status).toHaveText("Proposed. Real calibration sessions will read your edit; see where it stands below.")
      assert.strictEqual(JSON.parse(store.get(storageKey(real.id))!).draft, null)
      const client = yield* HttpClient.HttpClient
      const mine = (yield* (yield* client.get(`/api/descriptions/${topic.id}/mine`)).json) as { proposals: Array<{ state: string }> }
      assert.deepStrictEqual(mine.proposals.map((p) => p.state), ["calibrating"])
    }).pipe(Effect.provide(layer)))
})
