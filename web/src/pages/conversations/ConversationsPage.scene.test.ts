import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import { ConversationsPage } from "./ConversationsPage.ts"

describe("ConversationsPage (Talk with Matt)", () => {
  it.effect("shows Matt's page text, its sections and lists, and a booking button and his email", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ConversationsPage, {})
      s.expect(HtmlLocator.role("heading", { name: "Jump Start Your Life with Matt", level: 1 })).toExist()
        .expect(Locator.tag("strong").pipe(Locator.inside(Locator.className("lede"))))
        .toHaveText("See your problems from a new perspective, and get things moving again.")
      for (const name of ["Ways to work together", "What it means that I’m a Manifestor", "What I draw on", "Is this for you?", "Get in touch"]) {
        s.expect(HtmlLocator.role("heading", { name, level: 2 })).toExist()
      }
      for (const name of ["By phone", "Come to the Big Island", "Bring me to you", "Ongoing help", "Help with using AI", "The emotional part", "My two channels"]) {
        s.expect(HtmlLocator.role("heading", { name, level: 3 })).toExist()
      }
      s.expect(Locator.tag("li").pipe(Locator.inside(HtmlLocator.role("list", { name: "My two channels" })))).toHaveCount(2)
        .expect(Locator.tag("li").pipe(Locator.inside(HtmlLocator.role("list", { name: "What I draw on" })))).toHaveCount(7)
        .expect(Locator.tag("li").pipe(Locator.inside(HtmlLocator.role("list", { name: "Help with using AI" })))).toHaveCount(3)
        .expect(HtmlLocator.role("link")).toHaveCount(2)
        .expect(HtmlLocator.role("link", { name: "Book a free 30-minute intro call" }))
        .toHaveAttribute("href", "https://cal.com/matt-titchenal-topbpb/30min")
        .expect(HtmlLocator.role("link", { name: "matt@iamsimplycurious.com" })).toHaveAttribute("href", "mailto:matt@iamsimplycurious.com")
        .expect(Locator.text("Still to decide")).toBeAbsent()
    }))
})
