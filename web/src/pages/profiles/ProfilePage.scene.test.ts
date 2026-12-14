import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import { ProfileNotFound } from "#domain/Profiles"
import { ProfilePageNoDeps } from "./ProfilePage.ts"

describe("ProfilePage view", () => {
  it.effect("shows only the fields the member chose to show", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ProfilePageNoDeps, { username: "ana_a" })
      s.loaded("profile", { name: "ana_a", username: "ana_a", firstName: null, location: "Porto", bio: "Walks by the river." })
        .expect(HtmlLocator.role("heading", { name: "ana_a", level: 1 })).toExist()
        .expect(Locator.text("Porto")).toExist()
        .expect(Locator.text("Walks by the river.")).toExist()
        .expect(Locator.text("First name")).toBeAbsent()
    }))

  it.effect("says when a member shares only their username", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ProfilePageNoDeps, { username: "cat_c" })
      s.loaded("profile", { name: "cat_c", username: "cat_c", firstName: null, location: null, bio: null })
        .expect(Locator.text("This member shares only their username.")).toExist()
    }))

  it.effect("reads as not found for a hidden or unknown username", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ProfilePageNoDeps, { username: "ben_b" })
      s.loadFailed("profile", new ProfileNotFound({ message: "No member shows that username." }))
        .expect(HtmlLocator.role("heading", { name: "Profile not found", level: 1 })).toExist()
        .expect(HtmlLocator.role("alert")).toHaveText("No member shows that username. Members choose what others can see.")
    }))
})
