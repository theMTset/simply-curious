import { assert, layer } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { Router } from "effect/ui"
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { App } from "./App.ts"
import { AppRoute } from "./routes.ts"
import { ApiFake } from "./testing/ApiFake.ts"

const AppTest = (url: string, signedInAs?: string) =>
  Layer.mergeAll(
    Router.memory({ routes: AppRoute, url }),
    ApiFake(signedInAs === undefined ? {} : { signedInAs })
  ).pipe(Layer.provideMerge(TestHost.layer()))

layer(AppTest("/archive"), { buildPerTest: true })("App at /archive", (it) => {
  it.effect("shows the page title and marks the nav link current", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      assert.strictEqual(play.root.head().title, "Archive · Simply Curious")
      yield* play.expect(HtmlLocator.role("heading", { name: "Archive" })).toHaveText("Archive")
    }))

  it.effect("toggles the mobile menu", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.click("Menu")
      yield* play.expect(HtmlLocator.role("button", { name: "Close" })).toHaveText("Close")
    }))
})

layer(AppTest("/nowhere"), { buildPerTest: true })("App at an unknown path", (it) => {
  it.effect("shows the not-found page", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(HtmlLocator.role("heading", { name: "Page not found" })).toHaveText("Page not found")
    }))
})

layer(AppTest("/", "ada@example.com"), { buildPerTest: true })("App signed in", (it) => {
  it.effect("shows who is signed in", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(HtmlLocator.role("button", { name: "Sign out" })).toHaveText("Sign out")
      yield* play.expect(Locator.className("account-email")).toHaveText("ada@example.com")
    }))
})

layer(AppTest("/"), { buildPerTest: true })("App signed out", (it) => {
  it.effect("offers sign-in by email link and shows the test-mode link", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.click("Sign in")
      yield* play.type(HtmlLocator.role("textbox", { name: "Email" }), "ada@example.com")
      yield* play.click("Email me a link")
      yield* play.expect(HtmlLocator.role("link", { name: "sign in now" })).toHaveText("sign in now")
    }))
})

layer(AppTest("/archive/featured"), { buildPerTest: true })("App inside the archive", (it) => {
  it.effect("marks the Archive link as the current section", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(HtmlLocator.role("heading", { name: "Featured articles", level: 1 })).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "Archive" }).pipe(Locator.and(Locator.attr("href", "/archive"))))
        .toHaveAttribute("aria-current", "true")
    }))
})

layer(AppTest("/i-ching"), { buildPerTest: true })("App at /i-ching", (it) => {
  it.effect("shows the I Ching page and marks its menu link current", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      assert.strictEqual(play.root.head().title, "I Ching · Simply Curious")
      yield* play.expect(HtmlLocator.role("heading", { name: "I Ching", level: 1 })).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "I Ching" }).pipe(Locator.and(Locator.attr("href", "/i-ching"))))
        .toHaveAttribute("aria-current", "page")
    }))
})

layer(AppTest("/mobius"), { buildPerTest: true })("App at /mobius", (it) => {
  it.effect("shows the twisted rings and marks the Möbius menu link current", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      assert.strictEqual(play.root.head().title, "Twisted polygon rings · Simply Curious")
      yield* play.expect(HtmlLocator.role("heading", { name: "Twisted polygon rings", level: 1 })).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "Möbius" })).toHaveAttribute("aria-current", "page")
      yield* play.expect(HtmlLocator.role("img", { name: /^A ring with a 3-sided cross-section/ })).toExist()
      yield* play.expect(HtmlLocator.role("button", { name: "Play the story" })).toExist()
      const levels = HtmlLocator.queryAllByRole(play.root.container, "heading").map((n) => Number(n.tag?.slice(1)))
      assert.deepStrictEqual(levels, [1])
    }))
})

layer(AppTest("/practice"), { buildPerTest: true })("App at /practice", (it) => {
  it.effect("shows practice, loaded from its own chunk, with the choice to read blind or not", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(HtmlLocator.role("heading", { name: "Practice", level: 1 })).toExist()
      yield* play.expect(HtmlLocator.role("heading", { name: "Set up a practice session" })).toExist()
      yield* play.expect(HtmlLocator.role("button", { name: "Blind, in an envelope" })).toHaveAttribute("aria-pressed", "true")
      yield* play.expect(HtmlLocator.role("link", { name: "calibration session" })).toHaveAttribute("href", "/sessions")
      assert.strictEqual(play.root.head().title, "Practice · Simply Curious")
    }))
})

// Real calibration has its own page, not under Practice. The old custom
// link opens it too.
for (const path of ["/sessions", "/custom"]) {
  layer(AppTest(path), { buildPerTest: true })(`App at ${path}`, (it) => {
    it.effect("shows calibration sessions, always blind, apart from practice", () =>
      Effect.gen(function*() {
        const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
        yield* play.expect(HtmlLocator.role("heading", { name: "Calibration sessions", level: 1 })).toExist()
        yield* play.expect(HtmlLocator.role("heading", { name: "Practice", level: 1 })).toBeAbsent()
        yield* play.expect(HtmlLocator.role("heading", { name: "Set up a calibration session" })).toExist()
        yield* play.expect(HtmlLocator.role("button", { name: "Not blind, statement shown" })).toBeAbsent()
        yield* play.expect(HtmlLocator.role("link", { name: "practice" })).toHaveAttribute("href", "/practice")
        assert.strictEqual(play.root.head().title, "Calibration sessions · Simply Curious")
        yield* play.expect(HtmlLocator.role("link", { name: "Calibrate" })).toHaveAttribute("aria-current", "page")
        yield* play.expect(HtmlLocator.role("link", { name: "Navigate to it" })).toHaveAttribute("href", "/navigate")
      }))
  })
}

// Navigation mode has its own page, in Calibrate's section of the menu.
layer(AppTest("/navigate"), { buildPerTest: true })("App at /navigate", (it) => {
  it.effect("shows navigation mode, loaded from its own chunk, asking for the issue", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(HtmlLocator.role("heading", { name: "Navigate", level: 1 })).toExist()
      yield* play.expect(HtmlLocator.role("textbox", { name: "What would you like help with?" })).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "calibration session" })).toHaveAttribute("href", "/sessions")
      yield* play.expect(HtmlLocator.role("link", { name: "Calibrate" })).toHaveAttribute("aria-current", "true")
      assert.strictEqual(play.root.head().title, "Navigate · Simply Curious")
    }))
})

layer(AppTest("/dashboard"), { buildPerTest: true })("App at /dashboard", (it) => {
  it.effect("invites a signed-out visitor to sign in", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(HtmlLocator.role("heading", { name: "Dashboard", level: 1 })).toExist()
      yield* play.expect(HtmlLocator.role("heading", { name: "Sign in to keep your readings" })).toExist()
      assert.strictEqual(play.root.head().title, "Dashboard · Simply Curious")
    }))
})

layer(AppTest("/settings"), { buildPerTest: true })("App at /settings", (it) => {
  it.effect("invites a signed-out visitor to sign in", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(HtmlLocator.role("heading", { name: "Settings", level: 1 })).toExist()
      yield* play.expect(HtmlLocator.role("heading", { name: "Sign in to see your settings" })).toExist()
    }))
})

layer(AppTest("/", "ada@example.com"), { buildPerTest: true })("App signed in, header", (it) => {
  it.effect("links to the dashboard", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(HtmlLocator.role("link", { name: "ada@example.com: your dashboard" })).toHaveAttribute("href", "/dashboard")
    }))
})

layer(AppTest("/common-ground/read/learning"), { buildPerTest: true })("App at a Common Ground section", (it) => {
  it.effect("loads the page from its own chunk and focuses the section", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(HtmlLocator.role("heading", { name: "Dream bigger. Build a life, together.", level: 1 })).toExist()
      yield* play.expect(HtmlLocator.role("region", { name: "Roles that help us learn, not boxes that keep us stuck" })).toBeFocused()
      yield* play.expect(HtmlLocator.role("link", { name: "Common Ground" })).toHaveAttribute("aria-current", "true")
      assert.strictEqual(play.root.head().title, "Common Ground · Simply Curious")
    }))
})

layer(AppTest("/editor"), { buildPerTest: true })("App at /editor", (it) => {
  it.effect("explains the topic editor, loaded from its own chunk", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(HtmlLocator.role("heading", { name: "Topic editor", level: 1 })).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "archive" })).toHaveAttribute("href", "/archive")
      assert.strictEqual(play.root.head().title, "Topic editor · Simply Curious")
    }))
})

layer(AppTest("/editor/nothing"), { buildPerTest: true })("App at an unknown topic in the editor", (it) => {
  it.effect("says the article wasn't found, in the heading and the title", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(HtmlLocator.role("heading", { name: "Article not found", level: 1 })).toExist()
      assert.strictEqual(play.root.head().title, "Article not found · Simply Curious")
    }))
})

layer(AppTest("/conversations"), { buildPerTest: true })("App at /conversations", (it) => {
  it.effect("shows the ways to talk with Matt, loaded from its own chunk", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(HtmlLocator.role("heading", { name: "Conversations with Matt", level: 1 })).toExist()
      yield* play.expect(HtmlLocator.role("heading", { level: 2 })).toHaveCount(6)
      yield* play.expect(HtmlLocator.role("link", { name: "See upcoming events" })).toHaveAttribute("href", "/events")
      yield* play.expect(HtmlLocator.role("link", { name: "Conversations" })).toHaveAttribute("aria-current", "page")
      assert.strictEqual(play.root.head().title, "Conversations with Matt · Simply Curious")
    }))
})
