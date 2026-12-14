import { assert, layer } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { Component } from "effect/ui"
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { HttpApiClient } from "effect/http-api"
import { PastNavigationRuns } from "#account/queries/Profile"
import { NavigationApi } from "#domain/Navigation"
import { isMemberReading } from "#domain/Reading"
import { Readings } from "#readings/services/Readings"
import { ReadingsClient } from "#readings/services/ReadingsClient"
import { Session, SessionLayer } from "#session/components/Session"
import { memberKeys, pseudonymOf, sealMemberState } from "#server/calibration/members"
import { makeTestEnv } from "#server/testing"
import { serverHttpClient, ServerHttpClient, signInAs } from "#testing/ServerHttpClient"
import { DashboardPage, LEVEL_ROSE } from "./DashboardPage.ts"
import { SettingsPage } from "./SettingsPage.ts"
import { WelcomePage } from "./WelcomePage.ts"

const Test = ServerHttpClient.pipe(Layer.provideMerge(TestHost.layer()))

// The in-memory D1 answers each query a macrotask later, which outlasts a
// settle's grace: wait in real time until `found` holds.
const waitFor = (found: () => boolean) =>
  Effect.gen(function*() {
    for (let i = 0; i < 300 && !found(); i++) {
      yield* Effect.promise(() => new Promise((resolve) => setTimeout(resolve, 2)))
      yield* TestHost.settle
    }
  })

// Finishes one blind reading through the real API, answering Strong.
const finishReading = Effect.gen(function*() {
  const readings = yield* Readings
  const session = yield* readings.openSession({ kind: "practice", mode: "calibration", precision: 100, itemCount: 1, reveal: "each", blind: true, baseline: "skipped", permission: null })
  const { id } = yield* readings.start({ session: session.id })
  for (let step = 0; ; step++) {
    const result = yield* readings.answer({ id, step, strong: true })
    if (result._tag === "Finished" && !isMemberReading(result.reading)) return result.reading
  }
}).pipe(Effect.provide(Readings.layerApi.pipe(Layer.provide(ReadingsClient.layer))), Effect.orDie)

// Runs one navigation to its article through the real API, answering
// Strong. Whether the issue was kept.
const navigateToEnd = (issue: string) =>
  Effect.gen(function*() {
    const client = yield* HttpApiClient.make(NavigationApi)
    const { id } = yield* client.navigation.openRun({ payload: { issue } })
    for (let step = 0; ; step++) {
      const result = yield* client.navigation.answer({ params: { id }, payload: { step, strong: true } })
      if (result._tag === "Found") return result
    }
  }).pipe(Effect.orDie)

const Dashboard = DashboardPage.pipe(Component.provide([Session, SessionLayer]))
const Settings = SettingsPage.pipe(Component.provide([Session, SessionLayer]))
const Welcome = WelcomePage.pipe(Component.provide([Session, SessionLayer]))

layer(Test, { buildPerTest: true })("Dashboard over the Worker", (it) => {
  it.effect("invites a signed-out visitor to sign in", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Dashboard, {})
      yield* waitFor(() => play.root.query(HtmlLocator.role("heading", { name: "Sign in to keep your readings" })) !== undefined)
      yield* play.expect(HtmlLocator.role("heading", { name: "Dashboard", level: 1 })).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "Start a practice session" })).toHaveAttribute("href", "/practice")
    }))

  it.effect("lists the signed-in reader's finished readings", () =>
    Effect.gen(function*() {
      yield* signInAs("ada@example.com")
      const reading = yield* finishReading
      const play = yield* HtmlPlay.make(Dashboard, {})
      yield* waitFor(() => play.root.query(HtmlLocator.role("table")) !== undefined)
      yield* play.expect(HtmlLocator.role("rowheader", { name: reading.thing })).toExist()
      yield* play.expect(Locator.text("Welcome back.")).toExist()
      yield* play.expect(HtmlLocator.role("region", { name: "Your readings in numbers" })).toExist()
      // Practice is listed apart from real calibrations.
      assert.include(play.root.text(), "0calibrations")
      assert.include(play.root.text(), "1practice reading")
      assert.notInclude(play.root.text(), "deck")
      yield* play.expect(HtmlLocator.role("rowheader", { name: reading.thing }).pipe(
        Locator.inside(HtmlLocator.role("region", { name: "Your practice sessions" }))
      )).toExist()
      yield* play.expect(Locator.text("No calibrations yet. When you're ready,")).toExist()
    }))
})

layer(Test, { buildPerTest: true })("Settings over the Worker", (it) => {
  it.effect("saves the profile, then greets the member by name on the dashboard", () =>
    Effect.gen(function*() {
      yield* signInAs("bo@example.com")
      const play = yield* HtmlPlay.make(Settings, {})
      const firstName = HtmlLocator.role("textbox", { name: "First name" })
      yield* waitFor(() => play.root.query(firstName) !== undefined)
      yield* play.expect(HtmlLocator.role("button", { name: "Save profile" })).toHaveAttribute("disabled", "")
      yield* play.type(firstName, "Bo")
      yield* play.type(HtmlLocator.role("textbox", { name: "Username" }), "bad name")
      yield* play.click("Save profile")
      yield* play.expect(HtmlLocator.role("alert")).toHaveText("A username is 3 to 20 lowercase letters, numbers or underscores.")
      yield* play.type(HtmlLocator.role("textbox", { name: "Username" }), "bo_reads")
      yield* play.click("Save profile")
      yield* waitFor(() => play.root.text().includes("Your profile is saved."))
      yield* play.expect(Locator.text("Your profile is saved.")).toExist()
      yield* play.expect(firstName).toHaveValue("Bo")

      const dashboard = yield* HtmlPlay.make(Dashboard, {})
      yield* waitFor(() => dashboard.root.text().includes("Welcome back, Bo."))
      yield* dashboard.expect(Locator.text("Welcome back, Bo.")).toExist()
    }))

  it.effect("keeps readings private by default, and saves the choice to make them public", () =>
    Effect.gen(function*() {
      yield* signInAs("di@example.com")
      const play = yield* HtmlPlay.make(Settings, {})
      const toggle = HtmlLocator.role("checkbox", { name: "Show my readings publicly" })
      yield* waitFor(() => play.root.query(toggle) !== undefined)
      yield* play.expect(toggle).toBeChecked(false)
      yield* play.click(toggle)
      yield* waitFor(() => play.root.text().includes("Your readings are public."))
      yield* play.expect(toggle).toBeChecked()

      // A fresh page reads the saved choice back from the Worker.
      const again = yield* HtmlPlay.make(Settings, {})
      yield* waitFor(() => again.root.query(toggle) !== undefined)
      yield* again.expect(toggle).toBeChecked()
      yield* again.click(toggle)
      yield* waitFor(() => again.root.text().includes("Your readings are private."))
      yield* again.expect(toggle).toBeChecked(false)
    }))

  it.effect("saves which fields others see, and reads them back", () =>
    Effect.gen(function*() {
      yield* signInAs("fe@example.com")
      const play = yield* HtmlPlay.make(Settings, {})
      const showBio = HtmlLocator.role("checkbox", { name: "Show my about you" })
      const showFirst = HtmlLocator.role("checkbox", { name: "Show my first name" })
      yield* waitFor(() => play.root.query(showBio) !== undefined)
      yield* play.expect(showBio).toBeChecked(false)
      yield* play.expect(showFirst).toBeChecked()
      yield* play.click(showBio)
      yield* waitFor(() => play.root.text().includes("Your choices are saved."))
      yield* play.click(showFirst)
      const checked = (node: unknown) => (node as { props?: Record<string, unknown> } | undefined)?.props?.["checked"]
      yield* waitFor(() => checked(play.root.query(showFirst)) === false)
      yield* play.expect(showFirst).toBeChecked(false)

      const again = yield* HtmlPlay.make(Settings, {})
      yield* waitFor(() => again.root.query(showBio) !== undefined)
      yield* again.expect(showBio).toBeChecked()
      yield* again.expect(showFirst).toBeChecked(false)
    }))

  it.effect("keeps navigations on the dashboard by default, deletes one, and deletes the rest when turned off", () =>
    Effect.gen(function*() {
      yield* signInAs("nav@example.com")
      const settings = yield* HtmlPlay.make(Settings, {})
      const keep = HtmlLocator.role("checkbox", { name: "Keep my past navigations on my dashboard" })
      yield* waitFor(() => settings.root.query(keep) !== undefined)
      // On by default (Matt, 2026-12-13).
      yield* settings.expect(keep).toBeChecked()
      const kept = yield* navigateToEnd("Finding patience at work")
      assert.isTrue(kept.issueKept)
      yield* navigateToEnd("Resting more")

      const dashboard = yield* HtmlPlay.make(Dashboard, {})
      yield* waitFor(() => dashboard.root.text().includes("Finding patience at work"))
      yield* dashboard.expect(HtmlLocator.role("region", { name: "Your navigations" })).toExist()
      assert.include(dashboard.root.text(), "Resting more")
      yield* dashboard.expect(HtmlLocator.role("link", { name: kept.article.title }).pipe(
        Locator.inside(HtmlLocator.role("region", { name: "Your navigations" }))
      )).toExist()
      const deleteButtons = dashboard.root.all(HtmlLocator.role("button", { name: /^Delete the navigation from .*: Resting more$/ }))
      assert.strictEqual(deleteButtons.length, 1)
      yield* dashboard.click(HtmlLocator.role("button", { name: /^Delete the navigation from .*: Resting more$/ }))
      yield* dashboard.click(HtmlLocator.role("button", { name: "Yes, delete it" }))
      yield* waitFor(() => !dashboard.root.text().includes("Resting more"))
      assert.notInclude(dashboard.root.text(), "Resting more")
      assert.include(dashboard.root.text(), "Finding patience at work")

      // Turning it off asks first, then deletes the rest.
      yield* settings.click(keep)
      yield* settings.expect(Locator.text(
        "Turning this off deletes the issues of all your past navigations from the server now, and the rest of each navigation once it's a day old. This can't be undone."
      )).toExist()
      yield* settings.click(HtmlLocator.role("button", { name: "Turn off and delete" }))
      yield* waitFor(() => settings.root.text().includes("Your past navigations aren't kept."))
      const after = yield* HtmlPlay.make(Dashboard, {})
      yield* waitFor(() => after.root.entry(PastNavigationRuns, {})?.stored._tag === "Success")
      const runs = after.root.entry(PastNavigationRuns, {})?.stored
      assert.deepStrictEqual(runs?._tag === "Success" ? runs.value : null, { runs: [] })
      assert.notInclude(after.root.text(), "Finding patience at work")
      yield* after.expect(HtmlLocator.role("region", { name: "Your navigations" })).toBeAbsent()
      // Off, the issue is deleted at the end.
      assert.isFalse((yield* navigateToEnd("A later issue, not kept")).issueKept)
    }))

  it.effect("signs out everywhere and shows the signed-out page", () =>
    Effect.gen(function*() {
      yield* signInAs("cy@example.com")
      const play = yield* HtmlPlay.make(Settings, {})
      yield* waitFor(() => play.root.query(HtmlLocator.role("button", { name: "Sign out everywhere" })) !== undefined)
      yield* play.click(HtmlLocator.role("button", { name: "Sign out everywhere" }))
      const signedOut = HtmlLocator.role("heading", { name: "Sign in to see your settings" })
      yield* waitFor(() => play.root.query(signedOut) !== undefined)
      yield* play.expect(signedOut).toExist()
      yield* play.expect(HtmlLocator.role("heading", { name: "Settings", level: 1 })).toBeFocused()
    }))
})

layer(Test, { buildPerTest: true })("Welcome over the Worker", (it) => {
  it.effect("shows a new member the calibration pool as on; turned off, it stays off in Settings", () =>
    Effect.gen(function*() {
      yield* signInAs("new@example.com")
      const play = yield* HtmlPlay.make(Welcome, {})
      const pool = HtmlLocator.role("checkbox", { name: "Include me in calibration sessions" })
      yield* waitFor(() => play.root.query(pool) !== undefined)
      yield* play.expect(pool).toBeChecked()
      yield* play.click(pool)
      yield* waitFor(() => play.root.text().includes("You're not in the calibration pool."))
      yield* play.expect(pool).toBeChecked(false)
      yield* play.expect(HtmlLocator.role("link", { name: "Continue to your dashboard" })).toHaveAttribute("href", "/dashboard")

      const settings = yield* HtmlPlay.make(Settings, {})
      yield* waitFor(() => settings.root.query(pool) !== undefined)
      yield* settings.expect(pool).toBeChecked(false)
      yield* settings.click(pool)
      yield* waitFor(() => settings.root.text().includes("You're in the calibration pool."))
      yield* settings.expect(pool).toBeChecked()
    }))
})

// A member whose level rose: their account, and their sealed row holding
// the notice, sealed with the dev member key the local Worker uses.
const roseKeys = (await Effect.runPromise(memberKeys(makeTestEnv().env)))!
const rosePseudonym = await pseudonymOf(roseKeys, "u-rose")
const roseSealed = await sealMemberState(roseKeys, rosePseudonym, {
  counts: [3, 4, 0],
  told: 1,
  notices: [{ on: "2026-12-10", read: false }]
})
const Noticed = serverHttpClient(
  `INSERT INTO users (id, email, created_at) VALUES ('u-rose', 'rose@example.com', '2026-12-01');
   INSERT INTO member_levels (pseudonym, band_enc, reading_count, updated_at) VALUES ('${rosePseudonym}', '${roseSealed}', 7, '2026-12-10');`
).pipe(Layer.provideMerge(TestHost.layer()))

layer(Noticed, { buildPerTest: true })("Notices over the Worker", (it) => {
  it.effect("tells the member their level rose, never the number, and marks it read", () =>
    Effect.gen(function*() {
      yield* signInAs("rose@example.com")
      const play = yield* HtmlPlay.make(Dashboard, {})
      yield* waitFor(() => play.root.text().includes(LEVEL_ROSE))
      yield* play.expect(HtmlLocator.role("region", { name: "Notices" })).toExist()
      assert.notMatch(play.root.text(), /\b(force|power|band \d|level \d)/i)
      yield* play.click(HtmlLocator.role("button", { name: "Mark as read" }))
      yield* waitFor(() => play.root.query(HtmlLocator.role("button", { name: "Mark as read" })) === undefined)
      yield* play.expect(HtmlLocator.role("button", { name: "Mark as read" })).toBeAbsent()
      yield* play.expect(Locator.text(LEVEL_ROSE)).toExist()
    }))
})
