import { layer } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http"
import { Component } from "effect/ui"
import { HtmlLocator, HtmlPlay, TestGlobalEvents } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { ServerHttpClient } from "#testing/ServerHttpClient"
import { AccountMenu } from "./AccountMenu.ts"
import { Session, SessionLayer } from "./Session.ts"

// The menu under the real session provider, over the Worker handlers in memory.
const Menu = AccountMenu.pipe(Component.provide([Session, SessionLayer]))
const MenuTest = Layer.mergeAll(ServerHttpClient, TestGlobalEvents.layer).pipe(Layer.provideMerge(TestHost.layer()))

const signIn = HtmlLocator.role("button", { name: "Sign in" })
const email = HtmlLocator.role("textbox", { name: "Email" })

layer(MenuTest, { buildPerTest: true })("AccountMenu", (it) => {
  it.effect("moves focus into the panel when it opens", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Menu, { path: "/" })
      yield* play.expect(signIn).toHaveAttribute("aria-expanded", "false")
      yield* play.click(signIn)
      yield* play.expect(signIn).toHaveAttribute("aria-expanded", "true")
      yield* play.expect(signIn).toHaveAttribute("aria-controls", "sign-in-panel")
      yield* play.expect(email).toBeFocused()
    }))

  it.effect("closes on Escape and returns focus to the Sign in button", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Menu, { path: "/" })
      yield* play.click(signIn)
      yield* play.focus(email)
      yield* play.keydown(email, "Escape")
      yield* play.expect(email).toBeAbsent()
      yield* play.expect(signIn).toHaveAttribute("aria-expanded", "false")
      yield* play.expect(signIn).toBeFocused()
    }))

  it.effect("closes on Escape from the Sign in button too", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Menu, { path: "/" })
      yield* play.click(signIn)
      yield* play.focus(signIn)
      yield* play.keydown(signIn, "Escape")
      yield* play.expect(email).toBeAbsent()
      yield* play.expect(signIn).toHaveAttribute("aria-expanded", "false")
      yield* play.expect(signIn).toBeFocused()
    }))

  it.effect("closes on a press outside, but not on one inside", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Menu, { path: "/" })
      yield* play.click(signIn)
      yield* play.fire(Locator.className("account"), "pointerenter", { pointerType: "mouse" })
      yield* TestGlobalEvents.fire("document", "pointerup", { pointerType: "mouse" })
      yield* play.expect(email).toExist()
      yield* play.fire(Locator.className("account"), "pointerleave", { pointerType: "mouse" })
      yield* TestGlobalEvents.fire("document", "pointerup", { pointerType: "mouse" })
      yield* play.expect(email).toBeAbsent()
      yield* play.expect(signIn).toHaveAttribute("aria-expanded", "false")
    }))

  it.effect("closes on a new page, Back included", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Menu, { path: "/" })
      yield* play.click(signIn)
      yield* play.expect(email).toExist()
      play.root.setProps({ path: "/about" })
      yield* play.expect(email).toBeAbsent()
      yield* play.expect(signIn).toHaveAttribute("aria-expanded", "false")
    }))

  it.effect("returns focus to the button after Cancel", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Menu, { path: "/" })
      yield* play.click(signIn)
      yield* play.focus(HtmlLocator.role("button", { name: "Cancel" }))
      yield* play.click(HtmlLocator.role("button", { name: "Cancel" }))
      yield* play.expect(email).toBeAbsent()
      yield* play.expect(signIn).toBeFocused()
    }))
})

// A server that answers every request with `response`: the sign-in request's
// 503s, and a platform error page that isn't the API's JSON.
const answering = (response: () => Response) =>
  Layer.succeed(HttpClient.HttpClient)(
    HttpClient.make((request) =>
      Effect.succeed(HttpClientResponse.fromWeb(request, new URL(request.url).pathname === "/api/auth/me"
        ? Response.json({ email: null, readings: 0 })
        : response()))
    ).pipe(HttpClient.mapRequestInput(HttpClientRequest.prependUrl("http://localhost:8787")))
  ).pipe(Layer.provideMerge(TestHost.layer()))

for (
  const [name, response, says] of [
    [
      "says email sign-in isn't available yet",
      () => Response.json({ _tag: "SignInUnavailable", message: "Email sign-in isn't available yet." }, { status: 503 }),
      "Email sign-in isn't available yet."
    ],
    [
      "says the email couldn't be sent",
      () =>
        Response.json({
          _tag: "SignInUnavailable",
          message: "We couldn't send your sign-in email. Please try again in a few minutes."
        }, { status: 503 }),
      "We couldn't send your sign-in email. Please try again in a few minutes."
    ],
    [
      "shows a plain message, not a client error, for a platform error page",
      () => new Response("<html>503 Service Unavailable</html>", { status: 503, headers: { "content-type": "text/html" } }),
      "Something went wrong. Please try again."
    ]
  ] as const
) {
  layer(answering(response), { buildPerTest: true })("AccountMenu when sign-in fails", (it) => {
    it.effect(name, () =>
      Effect.gen(function*() {
        const play = yield* HtmlPlay.make(Menu, { path: "/" })
        yield* play.click(signIn)
        yield* play.type(email, "ada@example.com")
        yield* play.click(HtmlLocator.role("button", { name: "Email me a link" }))
        yield* play.expect(HtmlLocator.role("alert")).toHaveText(says)
        yield* play.expect(HtmlLocator.role("button", { name: "Email me a link" })).toBeDisabled(false)
      }))
  })
}
