import { assert, layer } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { TestClock } from "effect/testing"
import { Component } from "effect/ui"
import { HtmlLocator, HtmlPlay, TestGlobalEvents, TestMediaQueries } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { DISCORD_SOON } from "#domain/nav"
import { Session, SessionLayer } from "#session/components/Session"
import { ServerHttpClient } from "#testing/ServerHttpClient"
import { MENU_BREAKPOINT, SiteHeader } from "./SiteHeader.ts"

// The header under the real session provider, over the Worker in memory.
const Header = SiteHeader.pipe(Component.provide([Session, SessionLayer]))
const HeaderTest = Layer.mergeAll(ServerHttpClient, TestMediaQueries.layer, TestGlobalEvents.layer).pipe(Layer.provideMerge(TestHost.layer()))

const group = (name: string) => HtmlLocator.role("button", { name })
const link = (name: string | RegExp) => HtmlLocator.role("link", { name })
const panelList = (name: string) => HtmlLocator.role("list", { name })

layer(HeaderTest, { buildPerTest: true })("SiteHeader dropdowns", (it) => {
  it.effect("opens a group on click, controls its panel, and closes on a second click", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Header, { path: "/" })
      yield* play.expect(group("Featured")).toHaveAttribute("aria-expanded", "false")
      yield* play.expect(panelList("Featured")).toBeAbsent()
      yield* play.click(group("Featured"))
      yield* play.expect(group("Featured")).toHaveAttribute("aria-expanded", "true")
      yield* play.expect(group("Featured")).toHaveAttribute("aria-controls", /.+/)
      yield* play.expect(HtmlLocator.role("listitem").pipe(Locator.inside(panelList("Featured")))).toHaveCount(13)
      yield* play.expect(link(/^Human Design Discovery Engine/)).toHaveAttribute("href", "/human-design-discovery-engine")
      yield* play.expect(link(/^Currency Bypass/)).toHaveAttribute("href", "/currency-bypass")
      yield* play.expect(link(/^Muscle Testing Games/)).toHaveAttribute("href", "/muscle-testing-games")
      yield* play.expect(link(/^I Ching/)).toHaveAttribute("href", "/archive/featured/i-ching")
      yield* play.expect(Locator.text("The Book of Changes: its names and a scholarly reference.")).toExist()
      yield* play.click(group("Featured"))
      yield* play.expect(group("Featured")).toHaveAttribute("aria-expanded", "false")
      yield* play.expect(panelList("Featured")).toBeAbsent()
    }))

  it.effect("shows one panel at a time", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Header, { path: "/" })
      yield* play.click(group("Calibrate"))
      yield* play.expect(link("Practice")).toHaveAttribute("href", "/practice")
      yield* play.click(group("Explore"))
      yield* play.expect(link("Practice")).toBeAbsent()
      yield* play.expect(link(/^Archive/)).toHaveAttribute("href", "/archive")
      yield* play.expect(group("Calibrate")).toHaveAttribute("aria-expanded", "false")
    }))

  it.effect("closes on Escape from inside the panel, with focus back on its button", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Header, { path: "/" })
      yield* play.click(group("Explore"))
      yield* play.focus(link(/^Archive/))
      yield* play.press("Escape")
      yield* play.expect(link(/^Archive/)).toBeAbsent()
      yield* play.expect(group("Explore")).toHaveAttribute("aria-expanded", "false")
      yield* play.expect(group("Explore")).toBeFocused()
    }))

  it.effect("moves between a panel's links with the arrow keys", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Header, { path: "/" })
      yield* play.click(group("Explore"))
      yield* play.focus(link(/^Archive/))
      yield* play.press("ArrowDown")
      yield* play.expect(link(/^Opinion/)).toBeFocused()
      yield* play.press("ArrowDown")
      yield* play.expect(link(/^Common Ground/)).toBeFocused()
      yield* play.press("ArrowUp")
      yield* play.expect(link(/^Opinion/)).toBeFocused()
    }))

  it.effect("moves between the top row's items with the arrow keys", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Header, { path: "/" })
      yield* play.focus(link("About"))
      yield* play.press("ArrowRight")
      yield* play.expect(group("Featured")).toBeFocused()
      yield* play.press("ArrowDown")
      yield* play.expect(group("Featured")).toHaveAttribute("aria-expanded", "true")
    }))

  it.effect("opens on hover after a short pause, and closes when the pointer leaves", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Header, { path: "/" })
      const item = Locator.attr("data-group", "community")
      yield* play.fire(item, "pointerenter", { pointerType: "mouse" })
      yield* play.expect(group("Community")).toHaveAttribute("aria-expanded", "false")
      yield* TestClock.adjust("150 millis")
      yield* play.expect(group("Community")).toHaveAttribute("aria-expanded", "true")
      yield* play.fire(item, "pointerleave", { pointerType: "mouse" })
      yield* TestClock.adjust("250 millis")
      yield* play.expect(group("Community")).toHaveAttribute("aria-expanded", "false")
    }))

  it.effect("ignores a touch passing over a group, and stays open for a press made just after hover", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Header, { path: "/" })
      const item = Locator.attr("data-group", "explore")
      yield* play.fire(item, "pointerenter", { pointerType: "touch" })
      yield* play.expectIgnored()
      yield* TestClock.adjust("500 millis")
      yield* play.expect(group("Explore")).toHaveAttribute("aria-expanded", "false")
      yield* play.fire(item, "pointerenter", { pointerType: "mouse" })
      yield* TestClock.adjust("150 millis")
      yield* play.click(group("Explore"))
      yield* play.expect(group("Explore")).toHaveAttribute("aria-expanded", "true")
      yield* play.click(group("Explore"))
      yield* play.expect(group("Explore")).toHaveAttribute("aria-expanded", "false")
    }))

  it.effect("closes on a press outside the menu, but not on one inside it", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Header, { path: "/" })
      const menu = HtmlLocator.role("navigation", { name: "Main" })
      yield* play.click(group("Explore"))
      yield* play.fire(menu, "pointerenter", { pointerType: "mouse" })
      yield* TestGlobalEvents.fire("document", "pointerup", { pointerType: "mouse" })
      yield* play.expect(group("Explore")).toHaveAttribute("aria-expanded", "true")
      yield* play.fire(menu, "pointerleave", { pointerType: "mouse" })
      yield* TestGlobalEvents.fire("document", "pointerup", { pointerType: "mouse" })
      yield* play.expect(group("Explore")).toHaveAttribute("aria-expanded", "false")
    }))

  it.effect("closes when focus leaves the menu", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Header, { path: "/" })
      yield* play.click(group("Explore"))
      yield* play.focus(link(/^Archive/))
      yield* play.focus(HtmlLocator.role("button", { name: "Switch between light and dark theme" }))
      yield* play.expect(group("Explore")).toHaveAttribute("aria-expanded", "false")
    }))

  it.effect("closes when the page changes", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Header, { path: "/" })
      yield* play.click(group("Explore"))
      yield* play.expect(link(/^Events/)).toExist()
      play.root.setProps({ path: "/events" })
      yield* play.expect(link(/^Events/)).toBeAbsent()
      yield* play.expect(group("Explore")).toHaveAttribute("aria-current", "true")
    }))

  it.effect("closes on a link to the page already shown, with focus back on its button", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Header, { path: "/events" })
      yield* play.click(group("Explore"))
      yield* play.click(link(/^Events/))
      yield* play.expect(link(/^Events/)).toBeAbsent()
      yield* play.expect(group("Explore")).toHaveAttribute("aria-expanded", "false")
      yield* play.expect(group("Explore")).toBeFocused()
    }))

  it.effect("says Discord opens soon, as text rather than a link, while there's no invite", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Header, { path: "/" })
      yield* play.click(group("Community"))
      yield* play.expect(link("Threads")).toHaveAttribute("href", "/threads")
      yield* play.expect(Locator.text(DISCORD_SOON)).toExist()
      yield* play.expect(link(/Discord/)).toBeAbsent()
    }))
})

layer(HeaderTest, { buildPerTest: true })("SiteHeader current item", (it) => {
  it.effect("marks Threads and its group on /threads", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Header, { path: "/threads" })
      yield* play.expect(group("Community")).toHaveAttribute("aria-current", "true")
      yield* play.expect(group("Explore")).toHaveAttribute("aria-current", false)
      yield* play.click(group("Community"))
      yield* play.expect(link("Threads")).toHaveAttribute("aria-current", "page")
    }))

  it.effect("marks a top-row link as the page", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Header, { path: "/about" })
      yield* play.expect(link("About")).toHaveAttribute("aria-current", "page")
    }))

  it.effect("marks Talk with Matt inside Community", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Header, { path: "/talk-with-matt" })
      yield* play.expect(group("Community")).toHaveAttribute("aria-current", "true")
      yield* play.click(group("Community"))
      yield* play.expect(link("Talk with Matt")).toHaveAttribute("aria-current", "page")
    }))

  it.effect("names the brand as a link home, with the ring mark hidden from screen readers", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Header, { path: "/" })
      yield* play.expect(link("Simply Curious")).toHaveAttribute("href", "/")
      yield* play.expect(Locator.className("brand-mark")).toHaveAttribute("aria-hidden", "true")
    }))
})

const menuButton = HtmlLocator.role("button", { name: "Menu" })
const sheet = HtmlLocator.role("navigation", { name: "Menu" })

layer(HeaderTest, { buildPerTest: true })("SiteHeader mobile menu", (it) => {
  it.effect("opens the sheet from the menu button, with every group under its label", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Header, { path: "/threads" })
      yield* play.expect(menuButton).toHaveAttribute("aria-expanded", "false")
      yield* play.expect(sheet).toBeAbsent()
      yield* play.click(menuButton)
      yield* play.expect(menuButton).toHaveAttribute("aria-expanded", "true")
      yield* play.expect(menuButton).toHaveAttribute("aria-controls", "site-menu")
      yield* play.expect(sheet).toHaveAttribute("id", "site-menu")
      for (const label of ["Featured", "Calibrate", "Explore", "Community"]) {
        yield* play.expect(HtmlLocator.role("heading", { name: label, level: 2 }).pipe(Locator.inside(sheet))).toExist()
      }
      yield* play.expect(HtmlLocator.role("link").pipe(Locator.inside(sheet))).toHaveCount(23)
      yield* play.expect(link("Threads").pipe(Locator.inside(sheet))).toHaveAttribute("aria-current", "page")
      yield* play.expect(link("Talk with Matt").pipe(Locator.inside(sheet))).toHaveAttribute("href", "/talk-with-matt")
      yield* play.expect(Locator.text(DISCORD_SOON).pipe(Locator.inside(sheet))).toExist()
    }))

  it.effect("keeps one theme button, in the row before the account and the menu button, not in the sheet", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Header, { path: "/" })
      const theme = HtmlLocator.role("button", { name: "Switch between light and dark theme" })
      yield* play.click(menuButton)
      yield* play.expect(theme).toHaveCount(1)
      yield* play.expect(theme.pipe(Locator.inside(sheet))).toBeAbsent()
      yield* play.expect(theme.pipe(Locator.inside(Locator.className("header-tools")))).toExist()
      // Theme, then account, then the menu button, in document order.
      yield* play.expect(HtmlLocator.role("button", { name: "Sign in" })).toExist()
      const order = Locator.all(play.root.container, Locator.inside(Locator.className("header-tools"), Locator.tag("button")))
        .map((node) => node.attrs?.["class"]?.split(" ")[0])
      assert.deepStrictEqual(order, ["theme-toggle", "sign-in-button", "menu-button"])
    }))

  it.effect("closes with the X, and with Escape, returning focus to the button", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Header, { path: "/" })
      yield* play.click(menuButton)
      yield* play.click(menuButton)
      yield* play.expect(sheet).toBeAbsent()
      yield* play.click(menuButton)
      yield* play.focus(link("Practice").pipe(Locator.inside(sheet)))
      yield* play.press("Escape")
      yield* play.expect(sheet).toBeAbsent()
      yield* play.expect(menuButton).toHaveAttribute("aria-expanded", "false")
      yield* play.expect(menuButton).toBeFocused()
    }))

  it.effect("closes on a new page, and when the window widens past the breakpoint", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Header, { path: "/" })
      yield* play.click(menuButton)
      play.root.setProps({ path: "/practice" })
      yield* play.expect(sheet).toBeAbsent()
      yield* play.click(menuButton)
      yield* play.expect(sheet).toExist()
      yield* TestMediaQueries.set(`(min-width: ${MENU_BREAKPOINT + 1}px)`, true)
      yield* play.expect(sheet).toBeAbsent()
    }))

  it.effect("closes on a link to the page already shown, with focus back on the button", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Header, { path: "/events" })
      yield* play.click(menuButton)
      yield* play.click(link("Events").pipe(Locator.inside(sheet)))
      yield* play.expect(sheet).toBeAbsent()
      yield* play.expect(menuButton).toHaveAttribute("aria-expanded", "false")
      yield* play.expect(menuButton).toBeFocused()
      assert.deepStrictEqual(play.root.emitted.map((e) => e.open), [true, false])
    }))

  it.effect("closes when a link in the sheet is followed", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Header, { path: "/" })
      yield* play.click(menuButton)
      yield* play.click(link("Practice").pipe(Locator.inside(sheet)))
      yield* play.expect(sheet).toBeAbsent()
      assert.deepStrictEqual(play.root.emitted.map((e) => e.open), [true, false])
    }))

  it.effect("tells its host when the sheet opens and closes", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Header, { path: "/" })
      yield* play.click(menuButton)
      yield* play.press("Escape")
      assert.deepStrictEqual(play.root.emitted.map((e) => e.open), [true, false])
    }))
})
