import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { HomeMessage } from "./HomeMessage.ts"

const link = (name: string) => HtmlLocator.role("link", { name })

describe("HomeMessage", () => {
  it.effect("says what Simply Curious is, then asks what excites you most, with Matt's four paths in order", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(HomeMessage, {})
      s.expect(HtmlLocator.role("heading", { name: "Don't believe. Don't dismiss. Be Simply Curious.", level: 2 })).toExist()
        .expect(HtmlLocator.role("heading", { name: "What excites you most?", level: 3 })).toExist()
        .expect(HtmlLocator.role("group", { name: "What excites you most?" })).toExist()
        .expect(link("Practice muscle testing")).toHaveAttribute("href", "/practice/start")
        .expect(link("Explore the archive")).toHaveAttribute("href", "/archive")
        .expect(link("Help build the site")).toHaveAttribute("href", "/contribute")
        .expect(link("Future ideas")).toHaveAttribute("href", "/future-ideas")
        .expect(link("Practice blind muscle testing")).toBeAbsent()
        .expect(link("Try a blind reading")).toHaveAttribute("href", "/practice/guide")
        .expect(link("Finding the signal in the noise")).toHaveAttribute("href", "/signal.html")
      const names = HtmlLocator.queryAllByRole(s.root, "link").map((n) => HtmlLocator.nameOf(s.root, n))
      assert.deepStrictEqual(names, ["Try a blind reading", "Finding the signal in the noise", "Practice muscle testing", "Explore the archive", "Help build the site", "Future ideas"])
    }))
})
