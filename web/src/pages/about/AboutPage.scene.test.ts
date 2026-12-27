import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import { about } from "#domain/about"
import { AboutPage } from "./AboutPage.ts"

describe("AboutPage", () => {
  it.effect("names its four sections and groups the status by when", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(AboutPage, {})
      s.expect(HtmlLocator.role("heading", { name: "About Simply Curious", level: 1 })).toExist()
        .expect(HtmlLocator.role("heading", { level: 2 })).toHaveCount(4)
      for (const name of ["What Simply Curious is", "Where it's at now", "How you can help", "The larger vision"]) {
        s.expect(HtmlLocator.role("region", { name })).toExist()
      }
      for (const group of about.status.groups) {
        s.expect(HtmlLocator.role("heading", { name: group.title, level: 3 })).toExist()
          .expect(Locator.tag("li").pipe(Locator.inside(HtmlLocator.role("list", { name: group.title }))))
          .toHaveCount(group.items.length)
      }
      s.expect(Locator.tag("time")).toHaveAttribute("datetime", "2026-12")
        .expect(Locator.tag("time")).toHaveText("December 2026")
    }))

  it.effect("ends with the ways in and the independence note", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(AboutPage, {})
      s.expect(HtmlLocator.role("link", { name: "Practice muscle testing" })).toHaveAttribute("href", "/practice/start")
        .expect(HtmlLocator.role("link", { name: "Explore the archive" })).toHaveAttribute("href", "/archive")
        .expect(Locator.text(about.footer)).toExist()
        .expect(Locator.text("Ways to get in touch")).toExist()
    }))
})
