import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { Router } from "effect/ui"
import { Story } from "effect/ui/testing"
import { AppRoute } from "#routes"
import { ArchivePageMessage, ArchivePageNoDeps, listArgs, PAGE_SIZE } from "./ArchivePage.ts"

const category = AppRoute.ArchiveCategory({ params: { category: "inner-world" }, search: { q: "aw", page: 3 } })

describe("ArchivePage", () => {
  it.effect("writes a new search to the URL, back on page 1, replacing the history entry", () =>
    Effect.gen(function*() {
      const s = (yield* Story.make(ArchivePageNoDeps, { route: category })).keepPending("taxonomy").keepPending("topics")
      s.send(ArchivePageMessage.UpdatedSearch({ text: "awe" })).expectExact(Router.PatchSearch)
      assert.deepStrictEqual(s.pending[0]!.command.args, {
        route: category,
        patch: { q: "awe", page: undefined },
        history: "replace",
        scroll: false
      })
      s.resolve(Router.PatchSearch, "navigated")
    }))

  it.effect("clears the search from the URL when the box is emptied, and caps its length", () =>
    Effect.gen(function*() {
      const s = (yield* Story.make(ArchivePageNoDeps, { route: category })).keepPending("taxonomy").keepPending("topics")
      s.send(ArchivePageMessage.UpdatedSearch({ text: "" })).expectExact(Router.PatchSearch)
      assert.deepStrictEqual((s.pending[0]!.command.args as { patch: unknown }).patch, { q: undefined, page: undefined })
      s.resolve(Router.PatchSearch, "navigated")
      s.send(ArchivePageMessage.UpdatedSearch({ text: "x".repeat(300) })).expectExact(Router.PatchSearch)
      assert.strictEqual((s.pending[0]!.command.args as { patch: { q: string } }).patch.q.length, 200)
      s.resolve(Router.PatchSearch, "navigated")
    }))

  it.effect("pushes a page of results as a history entry and goes to the top", () =>
    Effect.gen(function*() {
      const s = (yield* Story.make(ArchivePageNoDeps, { route: category })).keepPending("taxonomy").keepPending("topics")
      s.send(ArchivePageMessage.ClickedPage({ page: 4 })).expectExact(Router.PatchSearch)
      assert.deepStrictEqual(s.pending[0]!.command.args, {
        route: category,
        patch: { page: 4 },
        history: "push",
        scroll: true
      })
      s.resolve(Router.PatchSearch, "navigated")
    }))
})

describe("listArgs", () => {
  it("lists nothing on the archive index without a search, so it shows the categories", () => {
    assert.isUndefined(listArgs(AppRoute.Archive({ params: {}, search: { page: 1 } })))
    assert.isUndefined(listArgs(AppRoute.Archive({ params: {}, search: { q: "  ", page: 1 } })))
  })

  it("asks for the route's page within its category and subcategory", () => {
    assert.deepStrictEqual(listArgs(category), {
      query: { q: "aw", category: "inner-world", offset: String(2 * PAGE_SIZE), limit: String(PAGE_SIZE) }
    })
    const sub = AppRoute.ArchiveSubcategory({ params: { category: "inner-world", subcategory: "emotions" }, search: { page: 1 } })
    assert.deepStrictEqual(listArgs(sub), {
      query: { category: "inner-world", subcategory: "emotions", offset: "0", limit: String(PAGE_SIZE) }
    })
  })
})
