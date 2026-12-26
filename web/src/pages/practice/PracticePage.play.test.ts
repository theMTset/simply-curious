import { assert, layer } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { Component } from "effect/ui"
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { readDecks } from "../../../scripts/seed-statements.mjs"
import { ENVELOPE_ALT } from "#readings/components/EnvelopeReveal"
import { topics } from "#server/catalog/catalog"
import { Session, SessionLayer } from "#session/components/Session"
import { approveCalibrator, serverHttpClient, ServerHttpClient, signInAs } from "#testing/ServerHttpClient"
import { PracticePage } from "./PracticePage.ts"

const things = (readDecks() as ReadonlyArray<{ items: ReadonlyArray<{ thing: string }> }>).flatMap((d) => d.items.map((i) => i.thing))
const shown = (text: string) => things.filter((thing) => new RegExp(`\\b${thing}\\b`, "i").test(text))

// The in-memory D1 answers each query a macrotask later, as D1 would, which
// outlasts a settle's grace: wait in real time until `found` is on the page.
const waitFor = (found: () => boolean) =>
  Effect.gen(function*() {
    for (let i = 0; i < 200 && !found(); i++) {
      yield* Effect.promise(() => new Promise((resolve) => setTimeout(resolve, 2)))
      yield* TestHost.settle
    }
  })

// The page under the real session provider, over the Worker handlers in
// memory with the practice deck.
const Page = PracticePage.pipe(Component.provide([Session, SessionLayer]))
const PageTest = ServerHttpClient.pipe(Layer.provideMerge(TestHost.layer()))
// With a site admin, who approves calibrators.
const ADMIN = "admin@play.example"
const AdminPageTest = serverHttpClient(undefined, [ADMIN]).pipe(Layer.provideMerge(TestHost.layer()))

layer(PageTest, { buildPerTest: true })("PracticePage over the Worker", (it) => {
  it.effect("runs a blind session and reveals the statement only at the end", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Page, { kind: "practice" })
      const has = (locator: Locator.Locator) => () => play.root.query(locator) !== undefined
      yield* waitFor(has(HtmlLocator.role("button", { name: "Blind, in an envelope" })))
      yield* play.expect(HtmlLocator.role("button", { name: "Blind, in an envelope" })).toHaveAttribute("aria-pressed", "true")
      yield* play.click(HtmlLocator.role("button", { name: "Within 100" }))
      yield* play.click(HtmlLocator.role("button", { name: "1" }))
      yield* play.click(HtmlLocator.role("checkbox", { name: "Start with a baseline check" }))
      yield* play.click("Begin the session")
      yield* play.expect(HtmlLocator.role("heading", { name: "Permission" })).toBeFocused()
      yield* play.click(HtmlLocator.role("button", { name: "Strong" }))

      const strong = HtmlLocator.role("button", { name: "Strong" })
      for (let answered = 0; ; answered++) {
        assert.isBelow(answered, 8, "Within 100 needs at most 7 answers")
        const ready = HtmlLocator.role("button", { name: "Strong" }).pipe(Locator.and(Locator.attr("aria-disabled", "false")))
        const done = has(HtmlLocator.role("heading", { name: "Session complete" }))
        yield* waitFor(() => has(ready)() || done())
        if (play.root.query(HtmlLocator.role("heading", { name: "Session complete" })) !== undefined) break
        yield* play.expect(HtmlLocator.role("img", { name: ENVELOPE_ALT })).toExist()
        yield* play.expect(strong).toHaveAttribute("aria-disabled", "false")
        // Nothing on the page names a statement before the end.
        assert.deepStrictEqual(shown(play.root.text()), [])
        yield* play.click(strong)
      }
      yield* play.expect(HtmlLocator.role("heading", { name: "Session complete" })).toBeFocused()
      const revealed = play.root.get(Locator.className("reveal-thing"))
      assert.include(things, play.root.text().match(new RegExp(things.join("|")))?.[0])
      assert.isDefined(revealed)
      yield* play.expect(Locator.text("Sign in to keep your readings on your own dashboard next time.")).toExist()
    }))

  it.effect("runs a real calibration on a catalog topic, and names it only at the end", () =>
    Effect.gen(function*() {
      // Real calibration needs sign-in (Matt, 2026-12-18), nothing more.
      yield* signInAs("ada@play.example")
      const play = yield* HtmlPlay.make(Page, { kind: "real" })
      const has = (locator: Locator.Locator) => () => play.root.query(locator) !== undefined
      yield* waitFor(has(HtmlLocator.role("button", { name: "Within 100" })))
      yield* play.click(HtmlLocator.role("button", { name: "Within 100" }))
      yield* play.click(HtmlLocator.role("button", { name: "1" }))
      yield* play.click(HtmlLocator.role("checkbox", { name: "Start with a baseline check" }))
      yield* play.click("Begin the session")
      yield* play.click(HtmlLocator.role("button", { name: "Strong" }))

      const pages: Array<string> = []
      const ready = HtmlLocator.role("button", { name: "Strong" }).pipe(Locator.and(Locator.attr("aria-disabled", "false")))
      const done = has(HtmlLocator.role("heading", { name: "Session complete" }))
      for (let answered = 0; ; answered++) {
        assert.isBelow(answered, 8, "Within 100 needs at most 7 answers")
        yield* waitFor(() => has(ready)() || done())
        if (done()) break
        yield* play.expect(HtmlLocator.role("img", { name: ENVELOPE_ALT })).toExist()
        pages.push(play.root.text())
        yield* play.click(ready)
      }
      assert.isAbove(pages.length, 0)
      const title = Locator.textOf(play.root.get(Locator.className("reveal-thing")))
      assert.include(topics.map((t) => t.title), title)
      // The topic's title was nowhere on the page while it was being read.
      for (const text of pages) assert.notInclude(text.toLowerCase(), title.toLowerCase())
      yield* play.expect(Locator.text("No reference level for this one: your reading is the contribution.")).toExist()
    }))

  it.effect("starts at exact, and offers no \"Enter a number\" to a member who isn't an approved calibrator", () =>
    Effect.gen(function*() {
      yield* signInAs("plain@play.example")
      const play = yield* HtmlPlay.make(Page, { kind: "real" })
      const has = (locator: Locator.Locator) => () => play.root.query(locator) !== undefined
      yield* waitFor(has(HtmlLocator.role("button", { name: "Exact" })))
      yield* play.expect(HtmlLocator.role("button", { name: "Exact" })).toHaveAttribute("aria-pressed", "true")
      yield* play.click(HtmlLocator.role("button", { name: "1" }))
      yield* play.click(HtmlLocator.role("checkbox", { name: "Start with a baseline check" }))
      yield* play.click("Begin the session")
      yield* play.click(HtmlLocator.role("button", { name: "Strong" }))
      const ready = HtmlLocator.role("button", { name: "Strong" }).pipe(Locator.and(Locator.attr("aria-disabled", "false")))
      yield* waitFor(has(ready))
      yield* play.expect(HtmlLocator.role("button", { name: "Enter a number" })).toBeAbsent()
    }))

  it.effect("practices not blind: shows each statement openly, with no envelope", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Page, { kind: "practice" })
      const has = (locator: Locator.Locator) => () => play.root.query(locator) !== undefined
      yield* waitFor(has(HtmlLocator.role("button", { name: "Not blind, statement shown" })))
      yield* play.click(HtmlLocator.role("button", { name: "Not blind, statement shown" }))
      yield* play.expect(HtmlLocator.role("checkbox", { name: "Show each statement coming out of its envelope" })).toBeAbsent()
      yield* play.click(HtmlLocator.role("button", { name: "Within 100" }))
      yield* play.click(HtmlLocator.role("button", { name: "1" }))
      yield* play.click(HtmlLocator.role("checkbox", { name: "Start with a baseline check" }))
      yield* play.click("Begin the session")
      yield* play.click(HtmlLocator.role("button", { name: "Strong" }))

      const ready = HtmlLocator.role("button", { name: "Strong" }).pipe(Locator.and(Locator.attr("aria-disabled", "false")))
      const done = has(HtmlLocator.role("heading", { name: "Session complete" }))
      let steps = 0
      for (; ; steps++) {
        assert.isBelow(steps, 8, "Within 100 needs at most 7 answers")
        yield* waitFor(() => has(ready)() || done())
        if (done()) break
        yield* play.expect(HtmlLocator.role("img", { name: ENVELOPE_ALT })).toBeAbsent()
        // The statement is in view while it's tested.
        assert.strictEqual(shown(Locator.textOf(play.root.get(Locator.className("practice-statement")))).length, 1)
        yield* play.click(ready)
      }
      assert.isAbove(steps, 0)
      yield* play.expect(Locator.text("Your reading: ")).toExist()
    }))

  it.effect("asks a signed-out visitor to sign in instead of starting a real session", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Page, { kind: "real" })
      const has = (locator: Locator.Locator) => () => play.root.query(locator) !== undefined
      yield* waitFor(has(HtmlLocator.role("button", { name: "Sign in" })))
      yield* play.expect(HtmlLocator.role("heading", { name: "Sign in to calibrate" })).toExist()
      yield* play.expect(HtmlLocator.role("button", { name: "Begin the session" })).toBeAbsent()
      yield* play.expect(HtmlLocator.role("link", { name: "start a practice session" })).toHaveAttribute("href", "/practice")
    }))
})

layer(AdminPageTest, { buildPerTest: true })("PracticePage over the Worker, with an approved calibrator", (it) => {
  it.effect("offers within 100, within 10 and exact, and finishes a sealed reading with a number an approved calibrator enters by hand", () =>
    Effect.gen(function*() {
      yield* approveCalibrator("hand@play.example", ADMIN)
      const play = yield* HtmlPlay.make(Page, { kind: "real" })
      const has = (locator: Locator.Locator) => () => play.root.query(locator) !== undefined
      yield* waitFor(has(HtmlLocator.role("button", { name: "Exact" })))
      yield* play.expect(HtmlLocator.role("button", { name: "Exact" })).toHaveAttribute("aria-pressed", "true")
      yield* play.expect(HtmlLocator.role("button", { name: "Within 100" })).toExist()
      yield* play.expect(HtmlLocator.role("button", { name: "Within 50" })).toBeAbsent()
      yield* play.expect(HtmlLocator.role("button", { name: "Within 25" })).toBeAbsent()
      yield* play.click(HtmlLocator.role("button", { name: "1" }))
      yield* play.click(HtmlLocator.role("checkbox", { name: "Start with a baseline check" }))
      yield* play.click("Begin the session")
      yield* play.click(HtmlLocator.role("button", { name: "Strong" }))

      const ready = HtmlLocator.role("button", { name: "Strong" }).pipe(Locator.and(Locator.attr("aria-disabled", "false")))
      yield* waitFor(has(ready))
      // One guided step, then the number found by hand.
      yield* play.click(ready)
      yield* waitFor(has(ready))
      const before = play.root.text()
      yield* play.click(HtmlLocator.role("button", { name: "Enter a number" }))
      const field = HtmlLocator.role("textbox", { name: "The level you found (0 to 1000)" })
      yield* play.expect(field).toBeFocused()
      yield* play.type(field, "1200")
      yield* play.click(HtmlLocator.role("button", { name: "Finish with this number" }))
      yield* play.expect(HtmlLocator.role("alert")).toHaveText("Enter a whole number from 0 to 1000.")
      yield* play.expect(field).toHaveAttribute("aria-invalid", "true")
      yield* play.expect(field).toBeFocused()
      yield* play.type(field, "437")
      yield* play.click(HtmlLocator.role("button", { name: "Finish with this number" }))
      yield* waitFor(has(HtmlLocator.role("heading", { name: "Session complete" })))
      const title = Locator.textOf(play.root.get(Locator.className("reveal-thing")))
      assert.include(topics.map((t) => t.title), title)
      assert.notInclude(before.toLowerCase(), title.toLowerCase())
      yield* play.expect(Locator.text(" · entered by hand")).toExist()
      yield* play.expect(Locator.text("437")).toExist()
    }))

})
