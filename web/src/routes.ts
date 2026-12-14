import { Effect, Schema } from "effect"
import { Route } from "effect/ui"

// Search state of an archive listing: the search text and the page of results.
// The page is 1 when the URL leaves it out, and printed URLs leave it out then.
const listingSearch = {
  q: Schema.optional(Schema.String),
  page: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)).pipe(
    Schema.withDecodingDefaultKey(Effect.succeed(1))
  )
}

// Every route of the old site, as real paths. The old `#/hash` URLs are
// redirected in main.ts. Always end the union with the `/*` catch-all.
export const AppRoute = Route.union({
  // The sign-in link lands here with `?signed-in=1` or `?sign-in=expired`.
  // App shows a notice for either, then removes it from the URL.
  Home: Route.make("/", {
    search: {
      "signed-in": Schema.optional(Schema.Literal("1")),
      "sign-in": Schema.optional(Schema.Literal("expired"))
    }
  }),
  // The archive: categories, or search results when there is search text.
  Archive: Route.make("/archive", { search: listingSearch }),
  // Literal segments beat params, so "featured" and "page" never read as a
  // category.
  ArchiveFeatured: Route.make("/archive/featured"),
  ArchiveFeature: Route.make("/archive/featured/:feature", { params: { feature: Schema.String } }),
  // A topic by its catalog id, slug or an old alias, as the old site linked it.
  ArchiveTopic: Route.make("/archive/page/:id", { params: { id: Schema.String } }),
  ArchiveCategory: Route.make("/archive/:category", {
    params: { category: Schema.String },
    search: listingSearch
  }),
  ArchiveSubcategory: Route.make("/archive/:category/:subcategory", {
    params: { category: Schema.String, subcategory: Schema.String },
    search: listingSearch
  }),
  Practice: Route.make("/practice"),
  Navigate: Route.make("/navigate"),
  // Real calibration; `thread` calibrates one conversation's proposals.
  Sessions: Route.make("/sessions", { search: { thread: Schema.optional(Schema.String) } }),
  Custom: Route.make("/custom"),
  Conversations: Route.make("/conversations"),
  // Conversations: search text, a topic, an archive topic they're about, and
  // the page of results (1 when left out).
  Threads: Route.make("/threads", {
    search: {
      q: Schema.optional(Schema.String),
      topic: Schema.optional(Schema.String),
      about: Schema.optional(Schema.String),
      page: listingSearch.page,
      // Start a conversation similar to this one (its id): the composer
      // opens with the topic given.
      similar: Schema.optional(Schema.String)
    }
  }),
  ThreadDetail: Route.make("/threads/:id", { params: { id: Schema.String } }),
  // Upcoming events: a type and "virtual only" filter.
  Events: Route.make("/events", {
    search: { type: Schema.optional(Schema.String), virtual: Schema.optional(Schema.Literal("1")) }
  }),
  // Add an event (signed in). The literal segment beats `:id`.
  EventNew: Route.make("/events/new"),
  EventDetail: Route.make("/events/:id", { params: { id: Schema.String } }),
  // Change an event (its creator, before it starts).
  EventEdit: Route.make("/events/:id/edit", { params: { id: Schema.String } }),
  CommonGround: Route.make("/common-ground"),
  // A section of the invitation, the ways to join (one opened), and one of
  // the four questions to explore.
  CommonGroundRead: Route.make("/common-ground/read/:section", { params: { section: Schema.String } }),
  CommonGroundJoin: Route.make("/common-ground/join"),
  CommonGroundJoinChoice: Route.make("/common-ground/join/:choice", { params: { choice: Schema.String } }),
  CommonGroundProject: Route.make("/common-ground/project/:id", { params: { id: Schema.String } }),
  IChing: Route.make("/i-ching"),
  // The Twisted Polygon Rings (the Möbius strip and its relatives).
  Mobius: Route.make("/mobius"),
  // The topic editor, and one article in it (by topic id).
  Editor: Route.make("/editor"),
  EditorArticle: Route.make("/editor/:id", { params: { id: Schema.String } }),
  // A member's public profile, by the username they show.
  MemberProfile: Route.make("/profiles/:username", { params: { username: Schema.String } }),
  Dashboard: Route.make("/dashboard"),
  Settings: Route.make("/settings"),
  // A new account's first sign-in lands here: the calibration pool choice.
  Welcome: Route.make("/welcome"),
  NotFound: Route.make("/*")
})
