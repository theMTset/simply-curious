import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { HomeMessage } from "./HomeMessage.ts"

const link = (name: string) => HtmlLocator.role("link", { name })

describe("HomeMessage", () => {
  it.effect("says what Simply Curious is, then practice on the page and the archive (Matt's funnel)", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(HomeMessage, {})
      s.expect(HtmlLocator.role("heading", { name: "Don't believe. Don't dismiss. Be Simply Curious.", level: 2 })).toExist()
        .expect(link("Practice blind muscle testing")).toHaveAttribute("href", "#demo")
        .expect(link("Explore the archive")).toHaveAttribute("href", "/archive")
        .expect(link("Calibrate for real")).toBeAbsent()
        .expect(link("Try a blind reading")).toBeAbsent()
    }))
})
