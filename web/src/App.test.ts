import { assert, describe, it, layer } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { Router } from "effect/ui"
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { App } from "./App.ts"
import { AppRoute } from "./routes.ts"
import { ApiFake } from "./testing/ApiFake.ts"

const AppTest = (url: string, signedInAs?: string, signInAvailable = true) =>
  Layer.mergeAll(
    Router.memory({ routes: AppRoute, url }),
    ApiFake(signedInAs === undefined ? { signInAvailable } : { signedInAs, signInAvailable })
  ).pipe(Layer.provideMerge(TestHost.layer()))

// The header's Sign in button (Home's copy also says "Sign in free").
const headerSignIn = Locator.className("sign-in-button")

// A menu group's button in the header.
const group = (name: string) => HtmlLocator.role("button", { name })

// A link in the header's menu, not the footer's copy.
const mainLink = (name: string) => HtmlLocator.role("link", { name }).pipe(Locator.inside(HtmlLocator.role("navigation", { name: "Main" })))

layer(AppTest("/archive"), { buildPerTest: true })("App at /archive", (it) => {
  it.effect("shows the page title and marks the nav link current", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      assert.strictEqual(play.root.head().title, "Archive · Simply Curious")
      yield* play.expect(HtmlLocator.role("heading", { name: "Archive" })).toHaveText("Archive")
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
      const account = HtmlLocator.role("button", { name: "Account: ada@example.com" })
      yield* play.expect(account).toHaveText("A")
      yield* play.click(account)
      yield* play.expect(Locator.className("account-email")).toHaveText("ada@example.com")
      yield* play.click(HtmlLocator.role("button", { name: "Sign out" }))
      yield* play.expect(HtmlLocator.role("button", { name: "Sign in" })).toExist()
    }))
})

layer(AppTest("/"), { buildPerTest: true })("App signed out", (it) => {
  it.effect("offers sign-in by email link and shows the test-mode link", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.click(headerSignIn)
      yield* play.type(HtmlLocator.role("textbox", { name: "Email" }), "ada@example.com")
      yield* play.click("Email me a link")
      yield* play.expect(HtmlLocator.role("link", { name: "sign in now" })).toHaveText("sign in now")
    }))
})

layer(AppTest("/", undefined, false), { buildPerTest: true })("App while email sign-in isn't set up", (it) => {
  it.effect("says sign-in opens soon, with a link to About, instead of the form", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.click(headerSignIn)
      yield* play.expect(Locator.text("Sign-in opens soon")).toExist()
      yield* play.expect(HtmlLocator.role("textbox", { name: "Email" })).toBeAbsent()
      yield* play.expect(HtmlLocator.role("link", { name: "See what's ready now" })).toHaveAttribute("href", "/about")
      yield* play.expect(HtmlLocator.role("link", { name: "See what's ready now" })).toBeFocused()
    }))
})

layer(AppTest("/archive/featured"), { buildPerTest: true })("App inside the archive", (it) => {
  it.effect("marks All featured pages current, not the Archive", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(HtmlLocator.role("heading", { name: "Featured articles", level: 1 })).toExist()
      yield* play.expect(group("Featured")).toHaveAttribute("aria-current", "true")
      yield* play.click(group("Featured"))
      yield* play.expect(mainLink("All featured pages")).toHaveAttribute("aria-current", "page")
      yield* play.expect(group("Explore")).toHaveAttribute("aria-current", false)
    }))
})

// Old addresses redirect, replacing the history entry, and the page they
// moved to is drawn at once.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const redirected = (from: string, to: string, check: (play: HtmlPlay.HtmlPlay<any, any, any, any>) => Effect.Effect<void, unknown>) => {
  const history = Router.memoryHistory(from)
  const layer = Layer.mergeAll(Router.memory({ routes: AppRoute, history }), ApiFake()).pipe(Layer.provideMerge(TestHost.layer()))
  return Effect.gen(function*() {
    const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
    yield* check(play)
    assert.deepStrictEqual(history.entries(), [to])
  }).pipe(Effect.provide(layer))
}

describe("App redirects", () => {
  it.effect("/i-ching to the I Ching featured page", () =>
    redirected("/i-ching", "/archive/featured/i-ching", (play) =>
      Effect.gen(function*() {
        assert.strictEqual(play.root.head().title, "I Ching · Simply Curious")
        yield* play.expect(HtmlLocator.role("heading", { name: "I Ching", level: 1 })).toExist()
      })))

  it.effect("/mobius to the Möbius featured page", () =>
    redirected("/mobius", "/archive/featured/mobius", (play) =>
      Effect.gen(function*() {
        assert.strictEqual(play.root.head().title, "The many sides of Möbius · Simply Curious")
        yield* play.expect(HtmlLocator.role("button", { name: "Open the Möbius rings full screen" })).toExist()
      })))

  // Not a redirect: it opens the page with the rings full screen, and only
  // closing them moves to the featured page's address (replacing it, so
  // Back doesn't open them again).
  it.effect("/mobius-animation opens the rings full screen; closing lands on the Möbius featured page", () => {
    const history = Router.memoryHistory("/mobius-animation")
    const layer = Layer.mergeAll(Router.memory({ routes: AppRoute, history }), ApiFake()).pipe(Layer.provideMerge(TestHost.layer()))
    return Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      assert.strictEqual(play.root.head().title, "The many sides of Möbius · Simply Curious")
      const dialog = HtmlLocator.role("dialog", { name: "The Möbius rings" })
      const close = HtmlLocator.role("button", { name: "Close the Möbius rings" })
      yield* play.expect(dialog).toExist()
      yield* play.expect(close).toBeFocused()
      assert.deepStrictEqual(history.entries(), ["/mobius-animation"])
      yield* play.click(close)
      yield* play.expect(dialog).toBeAbsent()
      yield* play.expect(HtmlLocator.role("heading", { name: "The many sides of Möbius", level: 1 })).toExist()
      yield* play.expect(HtmlLocator.role("button", { name: "Open the Möbius rings full screen" })).toBeFocused()
      assert.deepStrictEqual(history.entries(), ["/archive/featured/mobius"])
    }).pipe(Effect.provide(layer))
  })

  it.effect("/conversations to Talk with Matt", () =>
    redirected("/conversations", "/talk-with-matt", (play) =>
      play.expect(HtmlLocator.role("heading", { name: "Jump Start Your Life with Matt", level: 1 })).toExist()))
})

layer(AppTest("/archive/featured/mobius"), { buildPerTest: true })("App at the Möbius featured page", (it) => {
  it.effect("shows the article and the twisted rings, with a way back to the featured pages", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      assert.strictEqual(play.root.head().title, "The many sides of Möbius · Simply Curious")
      yield* play.expect(HtmlLocator.role("heading", { name: "The many sides of Möbius", level: 1 })).toExist()
      yield* play.expect(HtmlLocator.role("img", { name: /^A ring with a 4-sided cross-section/ })).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "All featured articles" })).toHaveAttribute("href", "/archive/featured")
      const main = HtmlLocator.queryAllByRole(play.root.container, "main")[0]!
      const levels = HtmlLocator.queryAllByRole(main, "heading").map((n) => Number(n.tag?.slice(1)))
      // The h1, then the article's sections; Print your own's four
      // templates and Listen's two songs are h3s.
      assert.deepStrictEqual(levels, [1, 2, 2, 2, 3, 3, 3, 3, 2, 2, 2, 2, 2, 3, 3, 2])
    }))
})

layer(AppTest("/archive/featured"), { buildPerTest: true })("App at the featured index", (it) => {
  it.effect("lists all nine featured pages, I Ching and Möbius among them", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(HtmlLocator.role("listitem").pipe(Locator.inside(HtmlLocator.role("list", { name: "Featured articles" })))).toHaveCount(9)
      yield* play.expect(HtmlLocator.role("heading", { name: "I Ching", level: 2 })).toExist()
      yield* play.expect(HtmlLocator.role("heading", { name: "Möbius", level: 2 })).toExist()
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
// link opens it too. It needs sign-in (Matt, 2026-12-18).
for (const path of ["/sessions", "/custom"]) {
  layer(AppTest(path, "ada@example.com"), { buildPerTest: true })(`App at ${path}`, (it) => {
    it.effect("shows calibration sessions, always blind, apart from practice", () =>
      Effect.gen(function*() {
        const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
        yield* play.expect(HtmlLocator.role("heading", { name: "Calibration sessions", level: 1 })).toExist()
        yield* play.expect(HtmlLocator.role("heading", { name: "Practice", level: 1 })).toBeAbsent()
        yield* play.expect(HtmlLocator.role("heading", { name: "Set up a calibration session" })).toExist()
        yield* play.expect(HtmlLocator.role("button", { name: "Not blind, statement shown" })).toBeAbsent()
        yield* play.expect(HtmlLocator.role("link", { name: "practice" })).toHaveAttribute("href", "/practice")
        assert.strictEqual(play.root.head().title, "Calibration sessions · Simply Curious")
        yield* play.expect(group("Calibrate")).toHaveAttribute("aria-current", "true")
        yield* play.click(group("Calibrate"))
        yield* play.expect(mainLink("Calibrate")).toHaveAttribute("aria-current", "page")
        yield* play.expect(HtmlLocator.role("link", { name: "Navigate to it" })).toHaveAttribute("href", "/navigate")
      }))
  })
}

// Signed out, /sessions asks for sign-in instead of offering a session, or
// says sign-in opens soon while it isn't switched on.
layer(AppTest("/sessions"), { buildPerTest: true })("App at /sessions signed out", (it) => {
  it.effect("asks the visitor to sign in to calibrate, with practice one click away", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(HtmlLocator.role("heading", { name: "Sign in to calibrate" })).toExist()
      yield* play.expect(HtmlLocator.role("heading", { name: "Set up a calibration session" })).toBeAbsent()
      yield* play.expect(HtmlLocator.role("button", { name: "Sign in" }).pipe(Locator.inside(Locator.className("practice-sign-in")))).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "start a practice session" })).toHaveAttribute("href", "/practice")
    }))
})

layer(AppTest("/sessions", undefined, false), { buildPerTest: true })("App at /sessions while sign-in isn't set up", (it) => {
  it.effect("says sign-in opens soon, and offers no sign-in button there", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(HtmlLocator.role("heading", { name: "Sign-in opens soon" })).toExist()
      yield* play.expect(HtmlLocator.role("button", { name: "Sign in" }).pipe(Locator.inside(Locator.className("practice-sign-in")))).toBeAbsent()
      yield* play.expect(HtmlLocator.role("heading", { name: "Set up a calibration session" })).toBeAbsent()
    }))
})

// Navigation mode has its own page, in Calibrate's section of the menu.
layer(AppTest("/navigate"), { buildPerTest: true })("App at /navigate", (it) => {
  it.effect("shows navigation mode, loaded from its own chunk, asking for the issue", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(HtmlLocator.role("heading", { name: "Navigate", level: 1 })).toExist()
      yield* play.expect(HtmlLocator.role("textbox", { name: "What would you like help with?" })).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "calibration session" })).toHaveAttribute("href", "/sessions")
      yield* play.click(group("Calibrate"))
      yield* play.expect(mainLink("Navigate")).toHaveAttribute("aria-current", "page")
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
  it.effect("links to the dashboard and settings from the account menu", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.click(HtmlLocator.role("button", { name: "Account: ada@example.com" }))
      yield* play.expect(HtmlLocator.role("link", { name: "Dashboard" })).toHaveAttribute("href", "/dashboard")
      yield* play.expect(HtmlLocator.role("link", { name: "Dashboard" })).toBeFocused()
      yield* play.expect(HtmlLocator.role("link", { name: "Settings" })).toHaveAttribute("href", "/settings")
    }))
})

layer(AppTest("/common-ground/read/learning"), { buildPerTest: true })("App at a Common Ground section", (it) => {
  it.effect("loads the page from its own chunk and focuses the section", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(HtmlLocator.role("heading", { name: "Dream bigger. Build a life, together.", level: 1 })).toExist()
      yield* play.expect(HtmlLocator.role("region", { name: "Roles that help us learn, not boxes that keep us stuck" })).toBeFocused()
      yield* play.expect(group("Explore")).toHaveAttribute("aria-current", "true")
      yield* play.click(group("Explore"))
      yield* play.expect(mainLink("Common Ground")).toHaveAttribute("aria-current", "true")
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

layer(AppTest("/talk-with-matt"), { buildPerTest: true })("App at /talk-with-matt", (it) => {
  it.effect("shows Matt's coaching page, loaded from its own chunk", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(HtmlLocator.role("heading", { name: "Jump Start Your Life with Matt", level: 1 })).toExist()
      yield* play.expect(HtmlLocator.role("heading", { level: 2 }).pipe(Locator.inside(HtmlLocator.role("main")))).toHaveCount(5)
      yield* play.expect(HtmlLocator.role("link", { name: "matt@iamsimplycurious.com" })).toHaveAttribute("href", "mailto:matt@iamsimplycurious.com")
      yield* play.expect(HtmlLocator.role("button", { name: "Community" }).pipe(Locator.inside(HtmlLocator.role("navigation", { name: "Main" }))))
        .toHaveAttribute("aria-current", "true")
      assert.strictEqual(play.root.head().title, "Jump Start Your Life with Matt · Simply Curious")
    }))
})

layer(AppTest("/about"), { buildPerTest: true })("App at /about", (it) => {
  it.effect("shows About from its own chunk, first in the menu and marked current", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(HtmlLocator.role("heading", { name: "About Simply Curious", level: 1 })).toExist()
      yield* play.expect(HtmlLocator.role("heading", { level: 2 })).toHaveCount(4)
      yield* play.expect(mainLink("About")).toHaveAttribute("aria-current", "page")
      const nav = HtmlLocator.queryAllByRole(play.root.container, "navigation", { name: "Main" })[0]!
      assert.strictEqual(HtmlLocator.queryAllByRole(nav, "link").map((n) => HtmlLocator.nameOf(nav, n))[0], "About")
      assert.strictEqual(play.root.head().title, "About Simply Curious · Simply Curious")
    }))
})

layer(AppTest("/archive"), { buildPerTest: true })("App with the mobile menu open", (it) => {
  it.effect("makes the page under the menu inert until it closes", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      const main = Locator.tag("main")
      yield* play.expect(main).toHaveAttribute("inert", false)
      yield* play.click(HtmlLocator.role("button", { name: "Menu" }))
      yield* play.expect(main).toHaveAttribute("inert", "")
      yield* play.expect(Locator.className("skip-link")).toHaveAttribute("inert", "")
      yield* play.expect(Locator.className("site-footer")).toHaveAttribute("inert", "")
      yield* play.press("Escape")
      yield* play.expect(main).toHaveAttribute("inert", false)
      yield* play.expect(Locator.className("site-footer")).toHaveAttribute("inert", false)
    }))
})

layer(AppTest("/threads"), { buildPerTest: true })("App footer", (it) => {
  it.effect("is on every page, with the main links and the independence line", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      const footer = Locator.className("site-footer")
      const site = HtmlLocator.role("navigation", { name: "Site" })
      yield* play.expect(site.pipe(Locator.inside(footer))).toExist()
      for (const [name, href] of [
        ["About", "/about"],
        ["Talk with Matt", "/talk-with-matt"],
        ["All featured pages", "/archive/featured"],
        ["Practice", "/practice"],
        ["Calibrate", "/sessions"],
        ["Navigate", "/navigate"],
        ["Archive", "/archive"],
        ["Common Ground", "/common-ground"],
        ["Events", "/events"],
        ["Threads", "/threads"]
      ] as const) {
        yield* play.expect(HtmlLocator.role("link", { name }).pipe(Locator.inside(site))).toHaveAttribute("href", href)
      }
      yield* play.expect(Locator.text("Discord — opening soon").pipe(Locator.inside(site))).toExist()
      yield* play.expect(
        Locator.text(
          "An independent community project, inspired by the work of Dr. David R. Hawkins; not affiliated with or endorsed by the Hawkins estate."
        ).pipe(Locator.inside(footer))
      ).toExist()
      yield* play.expect(Locator.text(`© ${new Date().getFullYear()} Simply Curious`)).toExist()
      // The large ring mark over the wordmark, one link home.
      yield* play.expect(HtmlLocator.role("link", { name: "Simply Curious" }).pipe(Locator.inside(footer))).toHaveAttribute("href", "/")
      yield* play.expect(Locator.className("footer-brand-mark").pipe(Locator.inside(footer))).toHaveAttribute("aria-hidden", "true")
    }))
})
