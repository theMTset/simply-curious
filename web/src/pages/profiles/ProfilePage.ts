// A member's public profile (/profiles/:username): only the fields they
// chose to show (phase 5b step 12). A member who hides their username has
// no public profile, so the page reads as not found. Loaded on demand.
import "../account/Account.css"
import { Layer, Option, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Component, Head, Router } from "effect/ui"
import { Html } from "effect/ui/html"
import type { PublicProfile as Profile } from "#domain/Profiles"
import { PublicProfile } from "#profiles/queries/PublicProfile"
import { ProfilesClient } from "#profiles/services/ProfilesClient"
import { AppRoute } from "#routes"

type ProfileResult = AsyncResult.AsyncResult<Profile, { readonly _tag: string }>
const isMissing = (result: ProfileResult) => Option.exists(AsyncResult.error(result), (error) => error._tag === "ProfileNotFound")

export const ProfilePageNoDeps = Html.component({
  name: "ProfilePage",
  props: Schema.Struct({ username: Schema.String }),
  model: Schema.Struct({}),
  message: Schema.Never,
  queries: { profile: { query: PublicProfile, args: ({ props }) => ({ params: { username: props.username } }) } }
}).make({
  init: () => ({}),
  update: ($) => $.model,
  subscriptions: ({ queries }) => [AsyncResult.isInitial(queries.profile) && Router.unsettled],
  head: ({ queries }) => [
    Head.title(
      AsyncResult.isSuccess(queries.profile) ? queries.profile.value.name : isMissing(queries.profile) ? "Profile not found" : "Profile"
    )
  ],
  view: (h) =>
    AsyncResult.match(h.queries.profile, {
      onInitial: () => h.section.class("page account-page").children(h.h1("Profile"), h.p.class("muted").attr("role", "status").children("Loading…")),
      onFailure: () =>
        h.section.class("page account-page").children(
          h.h1(isMissing(h.queries.profile) ? "Profile not found" : "Profile"),
          h.p.attr("role", "alert").children(
            isMissing(h.queries.profile)
              ? "No member shows that username. Members choose what others can see."
              : "The profile couldn't be loaded. Check your connection, then reload."
          ),
          h.p(h.a.attr("href", AppRoute.Threads.href({ search: {} })).children("Back to the conversations"))
        ),
      onSuccess: ({ value }) =>
        h.section.class("page account-page").children(
          h.h1(value.name),
          h.div.class("account-card").children(
            h.dl.class("account-profile").children(
              h.dt("Username"),
              h.dd(value.username),
              value.firstName !== null && [h.dt("First name"), h.dd(value.firstName)],
              value.location !== null && [h.dt("Location"), h.dd(value.location)],
              value.bio !== null && [h.dt("About"), h.dd.class("account-bio").children(value.bio)]
            ),
            value.firstName === null && value.location === null && value.bio === null &&
              h.p.class("muted").children("This member shares only their username.")
          )
        )
    })
})

export const ProfilePage = ProfilePageNoDeps.pipe(
  Component.provide(PublicProfile.layer.pipe(Layer.provide(ProfilesClient.layer)))
)
