import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import { CurrencyBypassPage } from "./CurrencyBypassPage.ts"

describe("CurrencyBypassPage", () => {
  it.effect("shows Matt's coming soon text, its four headings and the email link", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(CurrencyBypassPage, {})
      s.expect(HtmlLocator.role("heading", { name: "Currency Bypass", level: 1 })).toExist()
        .expect(Locator.tag("strong").pipe(Locator.inside(Locator.className("lede")))).toHaveText("Coming soon to Simply Curious")
        .expect(HtmlLocator.role("heading", { name: "What do you really want?", level: 2 })).toExist()
        .expect(HtmlLocator.role("heading", { name: "Doing what you genuinely want to do", level: 2 })).toExist()
        .expect(HtmlLocator.role("heading", { name: "Pass it on", level: 2 })).toExist()
        .expect(HtmlLocator.role("heading", { name: "A different way to get there", level: 2 })).toExist()
        .expect(Locator.text("Maybe you help organize something, or know a friend of a friend who can help, or find a creative way to make it happen, or realize you have that very thing just laying around. Nobody has to put a price on what they give. It opens up so many more possibilities when we bypass currency.")).toExist()
        .expect(Locator.text("What if we went straight to the want?")).toExist()
        .expect(Locator.className("discovery-help")).toHaveText(
          "It’s still an idea taking shape. If you’d like to help build it, email contribute@iamsimplycurious.com and say you want to help with Currency Bypass."
        )
        .expect(HtmlLocator.role("link", { name: "contribute@iamsimplycurious.com" }))
        .toHaveAttribute("href", "mailto:contribute@iamsimplycurious.com")
    }))
})
