import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import { IChingPage } from "./IChingPage.ts"

describe("IChingPage", () => {
  it.effect("names the resource, its aliases and its reference", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(IChingPage, {})
      s.expect(HtmlLocator.role("heading", { name: "I Ching", level: 1 })).toExist()
        .expect(HtmlLocator.role("heading", { name: "I Ching — The Book of Changes", level: 2 })).toExist()
        .expect(HtmlLocator.role("heading", { name: "Also known as", level: 3 })).toExist()
        .expect(Locator.tag("li").pipe(Locator.inside(HtmlLocator.role("list", { name: "Aliases" })))).toHaveCount(3)
        .expect(HtmlLocator.role("region", { name: "Scholarly reference" })).toExist()
        .expect(HtmlLocator.role("link", { name: "Stanford Encyclopedia of Philosophy reference (opens in a new tab)" }))
        .toHaveAttribute("href", "https://plato.stanford.edu/entries/chinese-change/")
        .expect(HtmlLocator.role("link", { name: "catalog record" }))
        .toHaveAttribute("href", "/archive/page/sc-i-ching-book-of-changes")
    }))
})
