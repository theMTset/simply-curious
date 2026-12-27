import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { DonatePage } from "./DonatePage.ts"

describe("DonatePage", () => {
  it.effect("says donations support building the site and links to the Ko-fi page", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DonatePage, {})
      s.expect(HtmlLocator.role("heading", { name: "Support Simply Curious", level: 1 })).toExist()
        .expect(HtmlLocator.role("link", { name: "Donate on Ko-fi" })).toHaveAttribute("href", "https://ko-fi.com/simplycurious")
        .expect(HtmlLocator.role("link", { name: "Help build the site →" })).toHaveAttribute("href", "/contribute")
    }))
})
