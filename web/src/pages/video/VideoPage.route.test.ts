// The recording page's address, and that nothing lists it: not the menu,
// the phone sheet, the footer, the featured pages or "All featured pages".
import { assert, describe, expect, it, layer } from "@effect/vitest"
import { Effect, Layer, Option } from "effect"
import { Router } from "effect/ui"
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing"
import { TestHost } from "effect/ui/testing"
import { App } from "#App"
import { featureIds, features } from "#domain/featured"
import { allLinks, currentFor, featuredLinks, footerGroups, nav, sheetNav } from "#domain/nav"
import { AppRoute } from "#routes"
import { ApiFake } from "#testing/ApiFake"
import { VIDEO_PATH, VIDEO_TITLE } from "./VideoPage.ts"

describe("the recording page's address", () => {
  it("is its own route", () => {
    const route = Option.getOrThrow(AppRoute.parse(VIDEO_PATH))
    expect(route._tag).toBe("VideoIChingStar")
    expect(AppRoute.printPath(route)).toBe("/video/i-ching-star")
    expect(Option.getOrThrow(AppRoute.parse("/video"))._tag).toBe("NotFound")
  })

  it("isn't in the menu, the phone sheet, the footer or any list of pages", () => {
    const hrefs = (entries: typeof nav) =>
      entries.flatMap((e) => (e._tag === "Link" ? [e.link.href] : [...e.links.map((l) => l.href), e.index?.href ?? ""]))
    const everywhere = [
      ...allLinks.map((l) => l.href),
      ...hrefs(nav),
      ...hrefs(sheetNav),
      ...footerGroups.flatMap((g) => g.links.map((l) => l.href)),
      ...featuredLinks.map((l) => l.href)
    ]
    expect(everywhere.length).toBeGreaterThan(10)
    expect(everywhere.filter((href) => href.startsWith("/video"))).toEqual([])
    expect(featureIds.some((id) => id.includes("video") || JSON.stringify(features[id]).includes("/video"))).toBe(false)
    // Not a page any menu marks as current, nor inside one of its sections.
    expect(currentFor(VIDEO_PATH)).toBeNull()
  })
})

const AppAt = (url: string) =>
  Layer.mergeAll(Router.memory({ routes: AppRoute, url }), ApiFake({ signInAvailable: true })).pipe(
    Layer.provideMerge(TestHost.layer())
  )

layer(AppAt(VIDEO_PATH), { buildPerTest: true })("App at the recording page", (it) => {
  it.effect("draws the page, titled and marked noindex", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(HtmlLocator.role("button", { name: "Start" })).toExist()
      const head = play.root.head()
      assert.strictEqual(head.title, `${VIDEO_TITLE} · Simply Curious`)
      assert.ok(JSON.stringify(head).includes("noindex"))
    }))
})
