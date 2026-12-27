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
  // What Simply Curious is, where it's at, how to help and the vision.
  // `idea` names a future idea someone wants to help make real
  // (pages/FutureIdeasPage.ts); the page says so at the top.
  Contribute: Route.make("/contribute", { search: { idea: Schema.optional(Schema.String) } }),
  Contribution: Route.make("/contribute/:id", { params: { id: Schema.String } }),
  About: Route.make("/about"),
  // The archive: categories, or search results when there is search text.
  Archive: Route.make("/archive", { search: listingSearch }),
  // Literal segments beat params, so "featured" and "page" never read as a
  // category.
  ArchiveFeatured: Route.make("/archive/featured"),
  ArchiveFeature: Route.make("/archive/featured/:feature", { params: { feature: Schema.String } }),
  // A topic by its catalog id, slug or an old alias, as the old site linked it.
  ArchiveTopic: Route.make("/archive/page/:id", { params: { id: Schema.String } }),
  // The Opinion category: members' own articles, in D1 (domain/Opinion.ts).
  // Its literal segments beat the category and subcategory params.
  Opinion: Route.make("/archive/opinion", { search: { page: listingSearch.page } }),
  OpinionWrite: Route.make("/archive/opinion/write"),
  OpinionMine: Route.make("/archive/opinion/mine"),
  OpinionArticle: Route.make("/archive/opinion/article/:id", { params: { id: Schema.String } }),
  // The author edits it; anyone else signed in proposes an edit.
  OpinionEdit: Route.make("/archive/opinion/article/:id/edit", { params: { id: Schema.String } }),
  OpinionSubcategory: Route.make("/archive/opinion/:subcategory", {
    params: { subcategory: Schema.String },
    search: { page: listingSearch.page }
  }),
  ArchiveCategory: Route.make("/archive/:category", {
    params: { category: Schema.String },
    search: listingSearch
  }),
  ArchiveSubcategory: Route.make("/archive/:category/:subcategory", {
    params: { category: Schema.String, subcategory: Schema.String },
    search: listingSearch
  }),
  PracticeGuide: Route.make("/practice/guide"),
  Practice: Route.make("/practice"),
  // The practice walkthrough (Matt, 2026-12-26): full screen, step by step.
  PracticeStart: Route.make("/practice/start"),
  Navigate: Route.make("/navigate"),
  // Real calibration; `thread` calibrates one conversation's proposals.
  Sessions: Route.make("/sessions", { search: { thread: Schema.optional(Schema.String) } }),
  Custom: Route.make("/custom"),
  // Talk with Matt (Matt's coaching page). The old address,
  // /conversations, redirects here (App).
  TalkWithMatt: Route.make("/talk-with-matt"),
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
  // Old addresses of two featured pages, now /archive/featured/i-ching and
  // /archive/featured/mobius. App redirects them.
  IChing: Route.make("/i-ching"),
  Mobius: Route.make("/mobius"),
  // The Möbius rings straight in their full-screen view, as a tap on "Tap
  // here" opens them (a link for posts). Closing lands on the featured page.
  MobiusAnimation: Route.make("/mobius-animation"),
  // A coming soon page (Matt, 2026-12-24; test site only for now).
  DiscoveryEngine: Route.make("/human-design-discovery-engine"),
  CurrencyBypass: Route.make("/currency-bypass"),
  MuscleTestingGames: Route.make("/muscle-testing-games"),
  // The chooser's fourth path (Matt's funnel plan, 2026-12-26).
  FutureIdeas: Route.make("/future-ideas"),
  // Donations through Ko-fi (Matt, 2026-12-26).
  Donate: Route.make("/donate"),
  // A page only for recording a video (Matt, 2026-12-24; test site only).
  // Unlisted: nothing links to it, and it isn't in the menu, the footer or
  // any list of pages (pages/video/VideoPage.ts).
  VideoIChingStar: Route.make("/video/i-ching-star"),
  // The topic editor, and one article in it (by topic id).
  Editor: Route.make("/editor"),
  EditorArticle: Route.make("/editor/:id", { params: { id: Schema.String } }),
  // A member's public profile, by the username they show.
  MemberProfile: Route.make("/profiles/:username", { params: { username: Schema.String } }),
  Dashboard: Route.make("/dashboard"),
  Settings: Route.make("/settings"),
  // A new account's first sign-in lands here: the calibration pool choice.
  Welcome: Route.make("/welcome"),
  // Site admins approve calibrators here (Matt, 2026-12-18). Anyone else
  // sees only that the page is for site admins.
  AdminCalibrators: Route.make("/admin/calibrators"),
  NotFound: Route.make("/*")
})
