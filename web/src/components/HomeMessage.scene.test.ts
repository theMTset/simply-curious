import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { HomeMessageNoDeps } from "./HomeMessage.ts"

const link = (name: string) => HtmlLocator.role("link", { name })

describe("HomeMessage", () => {
  it.effect("says what Simply Curious is, with the demo and the archive while sign-in is off", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(HomeMessageNoDeps, {})
      s.expect(HtmlLocator.role("heading", { name: "Don't believe. Don't dismiss. Be Simply Curious.", level: 2 })).toExist()
        .expect(link("Try a blind reading")).toHaveAttribute("href", "#demo")
        // Before the status is known, and while sign-in is off: the archive.
        .expect(link("Explore the archive")).toHaveAttribute("href", "/archive")
        .loaded("signIn", { available: false })
        .expect(link("Explore the archive")).toHaveAttribute("href", "/archive")
        .expect(link("Calibrate for real")).toBeAbsent()
    }))

  it.effect("offers real calibration once sign-in works", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(HomeMessageNoDeps, {})
      s.loaded("signIn", { available: true })
        .expect(link("Calibrate for real")).toHaveAttribute("href", "/sessions")
        .expect(link("Explore the archive")).toBeAbsent()
    }))
})
