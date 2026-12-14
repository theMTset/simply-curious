import { describe, it } from "@effect/vitest"
import { Effect, Option } from "effect"
import { HtmlCommand } from "effect/ui/html"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import { AppRoute } from "#routes"
import { CommonGroundPage, type CommonGroundRoute } from "./CommonGroundPage.ts"

const at = (path: string) => ({ route: Option.getOrThrow(AppRoute.parse(path)) as CommonGroundRoute })

describe("CommonGroundPage", () => {
  it.effect("shows the invitation, its sections, the four questions and the way to Threads", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(CommonGroundPage, at("/common-ground"))
      s.expect(HtmlLocator.role("heading", { level: 1 })).toHaveCount(1)
        .expect(HtmlLocator.role("heading", { name: "Dream bigger. Build a life, together.", level: 1 })).toExist()
        .expect(HtmlLocator.role("heading", { name: "A different dream of a good life", level: 2 })).toExist()
        .expect(HtmlLocator.role("heading", { name: "Proposed next steps", level: 2 })).toExist()
        .expect(HtmlLocator.role("region", { name: "A spark, not a guru" })).toExist()
        .expect(HtmlLocator.role("link", { name: "Everyday life" })).toHaveAttribute("href", "/common-ground/read/gather")
        .expect(HtmlLocator.role("link", { name: "Shape the first place" })).toHaveAttribute("href", "/common-ground/project/place")
        .expect(HtmlLocator.role("link", { name: "Talk about Common Ground in Threads" }))
        .toHaveAttribute("href", "/threads?q=Common+Ground")
        .expect(HtmlLocator.role("img", { name: "An illustrated landscape with a common house, homes, gardens and paths among trees." }))
        .toHaveAttribute("src", "/common-ground/common-ground-landscape.svg")
        .expect(HtmlLocator.role("link", { name: "Join Common Ground" })).toHaveCount(5)
    }))

  it.effect("marks the section named in the address", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(CommonGroundPage, at("/common-ground/read/learning"))
      s.resolve(HtmlCommand.Focus, { found: true }).resolve(HtmlCommand.ScrollIntoView, { found: true })
        .expect(HtmlLocator.role("link", { name: "Learning" })).toHaveAttribute("aria-current", "location")
        .expect(HtmlLocator.role("link", { name: "Everyday life" })).toHaveAttribute("aria-current", "false")
    }))

  it.effect("lists the ways to join, with the chosen one marked", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(CommonGroundPage, at("/common-ground/join/skill"))
      s.resolve(HtmlCommand.Focus, { found: true }).resolve(HtmlCommand.ScrollIntoView, { found: true })
        .expect(HtmlLocator.role("heading", { name: "Join Common Ground", level: 1 })).toExist()
        .expect(HtmlLocator.role("heading", { level: 2 })).toHaveCount(6)
        .expect(HtmlLocator.role("article", { name: "Bring a skill" })).toHaveAttribute("class", "cg-choice is-chosen")
        .expect(HtmlLocator.role("article", { name: "Ask a question" })).toHaveAttribute("class", "cg-choice")
        .expect(HtmlLocator.role("link", { name: "Back to Common Ground" })).toHaveAttribute("href", "/common-ground")
    }))

  it.effect("shows one of the four questions, or explains an unknown one", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(CommonGroundPage, at("/common-ground/project/decisions"))
      s.expect(HtmlLocator.role("heading", { name: "Design how we work together", level: 1 })).toExist()
        .expect(Locator.text("How could people shape decisions without every question becoming everyone’s full-time work?")).toExist()
      const missing = yield* HtmlScene.make(CommonGroundPage, at("/common-ground/project/nope"))
      missing.expect(HtmlLocator.role("heading", { name: "Question not found", level: 1 })).toExist()
    }))
})
