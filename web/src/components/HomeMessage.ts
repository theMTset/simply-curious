// Home's first section below the opening screen: what Simply Curious is,
// with its two ways in. "Try a blind reading" goes to the demo on the page.
// The second button is "Calibrate for real" once email sign-in works on this
// deployment (`GET /api/auth/status`), and "Explore the archive" until then,
// so it never leads to a sign-in that can only say "not yet". The words are
// DRAFT copy for Matt, in domain/about.ts (`homeMessage`).
import { Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Component } from "effect/ui"
import { Html } from "effect/ui/html"
import { homeMessage } from "#domain/about"
import { AppRoute } from "#routes"
import { AuthStatus } from "#session/queries/AuthStatus"
import { SessionClient } from "#session/services/SessionClient"

// Without its Layers, for Scenes.
export const HomeMessageNoDeps = Html.component({
  name: "HomeMessage",
  model: Schema.Struct({}),
  message: Schema.Never,
  queries: { signIn: { query: AuthStatus, args: () => ({}) } }
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => {
    const status = h.queries.signIn
    const calibrate = AsyncResult.isSuccess(status) && status.value.available
    return h.section.id("message").class("home-section home-message").attr("aria-labelledby", "message-title").children(
      h.p.class("eyebrow").children(homeMessage.eyebrow),
      h.h2.id("message-title").children(homeMessage.title),
      homeMessage.paragraphs.map((text, i) => h.p.key(String(i)).children(text)),
      h.p.class("home-ctas").children(
        h.a.class("button").attr("href", "#demo").children(homeMessage.tryIt),
        calibrate
          ? h.a.key("calibrate").class("button secondary").attr("href", AppRoute.Sessions.href()).children(homeMessage.calibrate)
          : h.a.key("explore").class("button secondary").attr("href", AppRoute.Archive.href()).children(homeMessage.explore)
      )
    )
  }
})

export const HomeMessage = HomeMessageNoDeps.pipe(Component.provide(AuthStatus.layer.pipe(Layer.provide(SessionClient.layer))))
