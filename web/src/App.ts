import { Effect, Schema } from "effect"
import { Command, Component, Head, Router, UiSchema } from "effect/ui"
import { Html, HtmlHead } from "effect/ui/html"
import type { CommonGroundRoute as CommonGroundRouteType } from "./pages/common-ground/CommonGroundPage.ts"
import { ArchivePage } from "./pages/archive/ArchivePage.ts"
import { FeaturedIndex } from "./pages/archive/FeaturedIndex.ts"
import { Home } from "./pages/Home.ts"
import { CurrencyBypassPage } from "./pages/CurrencyBypassPage.ts"
import { FutureIdeasPage } from "./pages/FutureIdeasPage.ts"
import { WalkthroughPage } from "./pages/practice/WalkthroughPage.ts"
import { DonatePage } from "./pages/DonatePage.ts"
import { DiscoveryEnginePage } from "./pages/DiscoveryEnginePage.ts"
import { IChingPage } from "./pages/IChingPage.ts"
import { MuscleTestingGamesPage } from "./pages/MuscleTestingGamesPage.ts"
import { MobiusPage } from "./pages/MobiusPage.ts"
import { AppRoute } from "./routes.ts"
import { SiteFooter } from "./navigation/components/SiteFooter.ts"
import { SiteHeader } from "./navigation/components/SiteHeader.ts"
import { Session, SessionLayer } from "./session/components/Session.ts"

const AppNavigation = Router.navigable(AppRoute)

// Pages that render articles load from their own chunk, with the article
// renderer and its figure data. The import() must be their only reference.
const TopicPage = Component.lazy("TopicPage", () => import("./pages/archive/TopicPage.ts").then((m) => m.TopicPage))
const FeaturePage = Component.lazy("FeaturePage", () => import("./pages/archive/FeaturePage.ts").then((m) => m.FeaturePage))
// Phase 5 pages each load from their own chunk.
const DashboardPage = Component.lazy("DashboardPage", () => import("./pages/account/DashboardPage.ts").then((m) => m.DashboardPage))
const ProfilePage = Component.lazy("ProfilePage", () => import("./pages/profiles/ProfilePage.ts").then((m) => m.ProfilePage))
const SettingsPage = Component.lazy("SettingsPage", () => import("./pages/account/SettingsPage.ts").then((m) => m.SettingsPage))
const WelcomePage = Component.lazy("WelcomePage", () => import("./pages/account/WelcomePage.ts").then((m) => m.WelcomePage))
const CalibratorsPage = Component.lazy("CalibratorsPage", () =>
  import("./pages/admin/CalibratorsPage.ts").then((m) => m.CalibratorsPage))
const ThreadsPage = Component.lazy("ThreadsPage", () => import("./pages/threads/ThreadsPage.ts").then((m) => m.ThreadsPage))
const ThreadPage = Component.lazy("ThreadPage", () => import("./pages/threads/ThreadPage.ts").then((m) => m.ThreadPage))
const EventsPage = Component.lazy("EventsPage", () => import("./pages/events/EventsPage.ts").then((m) => m.EventsPage))
const EventPage = Component.lazy("EventPage", () => import("./pages/events/EventPage.ts").then((m) => m.EventPage))
const NewEventPage = Component.lazy("NewEventPage", () => import("./pages/events/NewEventPage.ts").then((m) => m.NewEventPage))
const EditEventPage = Component.lazy("EditEventPage", () => import("./pages/events/EditEventPage.ts").then((m) => m.EditEventPage))
const CommonGroundPage = Component.lazy("CommonGroundPage", () =>
  import("./pages/common-ground/CommonGroundPage.ts").then((m) => m.CommonGroundPage))
const EditorPage = Component.lazy("EditorPage", () => import("./pages/editor/EditorPage.ts").then((m) => m.EditorPage))
const ConversationsPage = Component.lazy("ConversationsPage", () =>
  import("./pages/conversations/ConversationsPage.ts").then((m) => m.ConversationsPage))
const Contributions = Component.lazy("Contributions", () => import("./pages/Contributions.ts").then(m => m.Contributions))
const AboutPage = Component.lazy("AboutPage", () => import("./pages/about/AboutPage.ts").then((m) => m.AboutPage))
const FirstPractice = Component.lazy("FirstPractice", () => import("./pages/practice/FirstPractice.ts").then(m => m.FirstPractice))
const PracticePage = Component.lazy("PracticePage", () => import("./pages/practice/PracticePage.ts").then((m) => m.PracticePage))
// The Opinion category's pages (members' own articles).
const OpinionListPage = Component.lazy("OpinionListPage", () =>
  import("./pages/opinion/OpinionListPage.ts").then((m) => m.OpinionListPage))
const OpinionArticlePage = Component.lazy("OpinionArticlePage", () =>
  import("./pages/opinion/OpinionArticlePage.ts").then((m) => m.OpinionArticlePage))
const OpinionWritePage = Component.lazy("OpinionWritePage", () =>
  import("./pages/opinion/OpinionWritePage.ts").then((m) => m.OpinionWritePage))
// The unlisted recording page, with three.js loaded later from its own chunk.
const VideoPage = Component.lazy("VideoPage", () => import("./pages/video/VideoPage.ts").then((m) => m.VideoPage))
const NavigatePage = Component.lazy("NavigatePage", () => import("./pages/navigate/NavigatePage.ts").then((m) => m.NavigatePage))

// On an archive listing a topic or feature is likely next, so their chunk
// loads in the background. A loaded page then mounts at once and holds the
// router's announcement until its title is in; while a chunk is still
// loading, the router would announce the loading page instead.
export const PreloadArticlePages = Command.make(
  "app/PreloadArticlePages",
  {},
  () => Effect.tryPromise(() => Promise.all([TopicPage.preload(), FeaturePage.preload()])).pipe(Effect.ignore)
)
const preloadsFor = (route: typeof AppRoute.Type) =>
  route._tag === "Archive" || route._tag === "ArchiveCategory" || route._tag === "ArchiveSubcategory" ||
    route._tag === "ArchiveFeatured"
    ? [PreloadArticlePages.make().pipe(Command.asNoop)]
    : []

// Two featured pages that are Matt's writings moved to Opinion (Matt,
// 2026-12-18: "we should switch those over to the opinion section"), as
// articles whose ids are their old feature names.
export const movedToOpinion: ReadonlySet<string> = new Set(["mapping-emotions", "extractive-regenerative-inner-states"])

// Old addresses that moved (Matt, 2026-12-15): I Ching and Möbius became
// featured pages, and Conversations became Talk with Matt. The router
// replaces the history entry, so Back doesn't return to the old address.
const redirectFor = (route: typeof AppRoute.Type) =>
  route._tag === "ArchiveFeature" && movedToOpinion.has(route.params.feature)
    ? [AppNavigation.OpinionArticle.replace({ params: { id: route.params.feature } }).pipe(Command.asNoop)]
    : route._tag === "IChing"
    ? [AppNavigation.ArchiveFeature.replace({ params: { feature: "i-ching" } }).pipe(Command.asNoop)]
    : route._tag === "Mobius"
    ? [AppNavigation.ArchiveFeature.replace({ params: { feature: "mobius" } }).pipe(Command.asNoop)]
    : route._tag === "Conversations"
    ? [AppNavigation.TalkWithMatt.replace().pipe(Command.asNoop)]
    : []

// What the sign-in link reported, from the URL it landed on.
const SignInNotice = Schema.Literals(["SignedIn", "LinkExpired"])
type SignInNotice = typeof SignInNotice.Type

const noticeFrom = (route: typeof AppRoute.Type): SignInNotice | null =>
  route._tag !== "Home"
    ? null
    : route.search["signed-in"] === "1"
    ? "SignedIn"
    : route.search["sign-in"] === "expired"
    ? "LinkExpired"
    : null

// Takes the notice's param out of the URL, replacing the history entry, so a
// reload or a copied link doesn't show it again.
const clearNoticeParams = (route: typeof AppRoute.Type) =>
  route._tag === "Home"
    ? [Router.patchSearch(AppRoute, route, { "signed-in": undefined, "sign-in": undefined }).pipe(Command.asNoop)]
    : []

export const AppMessage = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute },
  CompletedWaitToShowNotice: { notice: SignInNotice },
  ClickedDismissNotice: {},
  ChangedMenu: { open: Schema.Boolean },
  ClickedBackHome: {}
})

// A screen reader announces a change to a live region it already knows, not
// text that is there when the page first renders. So a notice from the
// landing URL is filled in a moment after the empty region has mounted.
export const NOTICE_DELAY_MS = 100

export const WaitToShowNotice = Command.make(
  "app/WaitToShowNotice",
  { args: { notice: SignInNotice } },
  ({ notice }) => Effect.sleep(NOTICE_DELAY_MS).pipe(Effect.as(AppMessage.CompletedWaitToShowNotice({ notice })))
)

const AppBare = Html.component({
  name: "App",
  props: Schema.Struct({ route: AppRoute }),
  model: Schema.Struct({ route: AppRoute, menuOpen: Schema.Boolean, notice: Schema.NullOr(SignInNotice) }),
  message: AppMessage
}).make({
  init: ($) => {
    const notice = noticeFrom($.props.route)
    return $.set({ route: $.props.route, menuOpen: false, notice: null })
      .run(
        ...(notice ? [WaitToShowNotice.make({ notice }), ...clearNoticeParams($.props.route)] : []),
        ...preloadsFor($.props.route),
        ...redirectFor($.props.route)
      )
  },
  update: ($, message) =>
    AppMessage.match(message, {
      // A notice stays until it's dismissed or the visitor goes to another
      // page. (The header closes its own menu on a new page.)
      ChangedRoute: ({ route }) => {
        const fresh = noticeFrom(route)
        const samePage = AppRoute.printPath(route) === AppRoute.printPath($.model.route)
        const notice = fresh ?? (samePage ? $.model.notice : null)
        return $.evolve({ route, notice }).run(
          ...(fresh ? clearNoticeParams(route) : []),
          ...(samePage ? [] : preloadsFor(route)),
          ...redirectFor(route)
        )
      },
      CompletedWaitToShowNotice: ({ notice }) => $.evolve({ notice }),
      ClickedDismissNotice: () => $.evolve({ notice: null }),
      // The header's mobile menu opened or closed.
      ChangedMenu: ({ open }) => $.evolve({ menuOpen: open }),
      ClickedBackHome: () => $.run(AppNavigation.Home.push().pipe(Command.asNoop))
    }),
  subscriptions: ({ model }) => [
    Router.subscription(AppRoute, model.route, (route) => AppMessage.ChangedRoute({ route }))
  ],
  head: () => [Head.titleTemplate((title) => `${title} · Simply Curious`), HtmlHead.lang("en")],
  view: (h, { route, menuOpen, notice }) => {
    // Shown while a page's chunk loads, or if it can't be loaded.
    const lazyFallback = (title: string, failed: boolean) =>
      h.section.class("page").children(
        h.h1(title),
        failed
          ? h.p.attr("role", "alert").children("This page couldn't be loaded. Check your connection, then reload.")
          : h.p.class("muted").attr("role", "status").children("Loading…")
      )
    const practice = () =>
      PracticePage(h, { key: "practice", props: { kind: "practice" }, fallback: (result) => lazyFallback("Practice", result._tag === "Failure") })
    const sessions = (thread: string | null) =>
      PracticePage(h, {
        key: thread === null ? "sessions" : `sessions-${thread}`,
        props: { kind: "real", thread },
        fallback: (result) => lazyFallback("Calibration sessions", result._tag === "Failure")
      })
    const commonGround = (r: CommonGroundRouteType) =>
      CommonGroundPage(h, {
        key: AppRoute.printPath(r),
        props: { route: r },
        fallback: (result) => lazyFallback("Common Ground", result._tag === "Failure")
      })
    return h.div.class("shell").children(
      // While the mobile menu is open, the rest of the page is inert: focus
      // stays in the header and its menu, and screen readers skip the page.
      h.a.class("skip-link").attr("href", "#main").attr("inert", menuOpen ? "" : undefined).children("Skip to content"),
      SiteHeader(h, {
        key: "header",
        props: { path: AppRoute.printPath(route) },
        onEmit: { ChangedSheet: ({ open }) => AppMessage.ChangedMenu({ open }) }
      }),
      h.main.attr("id", "main").attr("inert", menuOpen ? "" : undefined).children(
        // Always in the page, and in the accessibility tree even when empty
        // (an empty div takes no space), so the text that fills it later is
        // announced.
        h.div.class("notice-slot").attr("role", "status").children(
          notice !== null && h.div.class(notice === "SignedIn" ? "notice" : "notice notice-warn").children(
            h.p.children(
              notice === "SignedIn"
                ? "You're signed in."
                : "That sign-in link has expired or was already used. Choose Sign in to get a new one."
            ),
            notice === "SignedIn" && h.a.attr("href", AppRoute.Sessions.href()).children("Go to calibration"),
            h.button.class("link-button").attr("aria-label", "Dismiss notice").on("click", AppMessage.ClickedDismissNotice()).children("Dismiss")
          )
        ),
        AppRoute.match(route, {
          Home: () => Home(h, { key: "home" }),
          Contribute: (route) => Contributions(h, { key: "board", props: { id: null, idea: route.search.idea ?? null }, fallback: r => lazyFallback("Contributions", r._tag === "Failure") }),
          Contribution: r => Contributions(h, { key: "item-" + r.params.id, props: { id: r.params.id, idea: null }, fallback: result => lazyFallback("Contribution", result._tag === "Failure") }),
          About: () => AboutPage(h, { key: "about", fallback: (result) => lazyFallback("About Simply Curious", result._tag === "Failure") }),
          // Search changes keep the page (keyed by path), so its results stay
          // on screen while the next ones load.
          Archive: (r) => ArchivePage(h, { key: AppRoute.printPath(r), props: { route: r } }),
          ArchiveCategory: (r) => ArchivePage(h, { key: AppRoute.printPath(r), props: { route: r } }),
          ArchiveSubcategory: (r) => ArchivePage(h, { key: AppRoute.printPath(r), props: { route: r } }),
          ArchiveFeatured: () => FeaturedIndex(h, { key: "featured" }),
          Opinion: (r) =>
            OpinionListPage(h, { key: AppRoute.printPath(r), props: { route: r }, fallback: (result) => lazyFallback("Opinion", result._tag === "Failure") }),
          OpinionSubcategory: (r) =>
            OpinionListPage(h, { key: AppRoute.printPath(r), props: { route: r }, fallback: (result) => lazyFallback("Opinion", result._tag === "Failure") }),
          OpinionMine: (r) =>
            OpinionListPage(h, {
              key: "opinion-mine",
              props: { route: r },
              fallback: (result) => lazyFallback("Your opinion articles", result._tag === "Failure")
            }),
          OpinionArticle: (r) =>
            OpinionArticlePage(h, {
              key: AppRoute.printPath(r),
              props: { id: r.params.id },
              fallback: (result) => lazyFallback("Opinion", result._tag === "Failure")
            }),
          OpinionWrite: () =>
            OpinionWritePage(h, {
              key: "opinion-write",
              props: { id: null },
              fallback: (result) => lazyFallback("Write an opinion article", result._tag === "Failure")
            }),
          OpinionEdit: (r) =>
            OpinionWritePage(h, {
              key: AppRoute.printPath(r),
              props: { id: r.params.id },
              fallback: (result) => lazyFallback("Edit an opinion article", result._tag === "Failure")
            }),
          // Two featured pages are drawn here, in the entry chunk, as before
          // they moved: I Ching and the Möbius rings.
          ArchiveFeature: (r) =>
            movedToOpinion.has(r.params.feature)
              ? OpinionArticlePage(h, {
                key: `opinion/${r.params.feature}`,
                props: { id: r.params.feature },
                fallback: (result) => lazyFallback("Opinion", result._tag === "Failure")
              })
              : r.params.feature === "i-ching"
              ? IChingPage(h, { key: "i-ching" })
              : r.params.feature === "mobius"
              ? MobiusPage(h, { key: "mobius" })
              : FeaturePage(h, {
              key: AppRoute.printPath(r),
              props: { feature: r.params.feature },
              fallback: (result) => lazyFallback("Featured article", result._tag === "Failure")
            }),
          ArchiveTopic: (r) =>
            TopicPage(h, {
              key: AppRoute.printPath(r),
              props: { id: r.params.id },
              fallback: (result) => lazyFallback("Topic", result._tag === "Failure")
            }),
          // Practice on its own page; real calibration on /sessions, and
          // navigation mode on /navigate. The old custom link opens
          // calibration sessions.
          Practice: practice,
          PracticeStart: () =>
            WalkthroughPage(h, { key: "practice-start" }),
          PracticeGuide: () => FirstPractice(h, {key:"first-practice",fallback:r=>lazyFallback("Try a blind reading",r._tag==="Failure")}),
          Sessions: (r) => sessions(r.search.thread ?? null),
          Navigate: () =>
            NavigatePage(h, { key: "navigate", fallback: (result) => lazyFallback("Navigate", result._tag === "Failure") }),
          Custom: () => sessions(null),
          TalkWithMatt: () =>
            ConversationsPage(h, { key: "talk-with-matt", fallback: (result) => lazyFallback("Talk with Matt", result._tag === "Failure") }),
          // Redirected; drawn as their new pages meanwhile, so nothing flashes.
          Conversations: () =>
            ConversationsPage(h, { key: "talk-with-matt", fallback: (result) => lazyFallback("Talk with Matt", result._tag === "Failure") }),
          // Search changes keep the page, so results stay while the next load.
          Threads: (r) =>
            ThreadsPage(h, { key: "threads", props: { route: r }, fallback: (result) => lazyFallback("Threads", result._tag === "Failure") }),
          ThreadDetail: (r) =>
            ThreadPage(h, {
              key: AppRoute.printPath(r),
              props: { id: r.params.id },
              fallback: (result) => lazyFallback("Conversation", result._tag === "Failure")
            }),
          Events: (r) =>
            EventsPage(h, { key: "events", props: { route: r }, fallback: (result) => lazyFallback("Events", result._tag === "Failure") }),
          EventNew: () =>
            NewEventPage(h, { key: "event-new", fallback: (result) => lazyFallback("Add an event", result._tag === "Failure") }),
          EventDetail: (r) =>
            EventPage(h, {
              key: AppRoute.printPath(r),
              props: { id: r.params.id },
              fallback: (result) => lazyFallback("Event", result._tag === "Failure")
            }),
          EventEdit: (r) =>
            EditEventPage(h, {
              key: AppRoute.printPath(r),
              props: { id: r.params.id },
              fallback: (result) => lazyFallback("Change an event", result._tag === "Failure")
            }),
          // Each address mounts afresh, so a section or choice it names is
          // brought into view and focused.
          CommonGround: commonGround,
          CommonGroundRead: commonGround,
          CommonGroundJoin: commonGround,
          CommonGroundJoinChoice: commonGround,
          CommonGroundProject: commonGround,
          IChing: () => IChingPage(h, { key: "i-ching" }),
          Mobius: () => MobiusPage(h, { key: "mobius" }),
          // The same instance as the featured page's (one key), so closing
          // the view there keeps the page as it is.
          MobiusAnimation: () => MobiusPage(h, { key: "mobius", props: { animation: true } }),
          DiscoveryEngine: () => DiscoveryEnginePage(h, { key: "discovery-engine" }),
          CurrencyBypass: () => CurrencyBypassPage(h, { key: "currency-bypass" }),
          MuscleTestingGames: () => MuscleTestingGamesPage(h, { key: "muscle-testing-games" }),
          FutureIdeas: () => FutureIdeasPage(h, { key: "future-ideas" }),
          Donate: () => DonatePage(h, { key: "donate" }),
          VideoIChingStar: () =>
            VideoPage(h, { key: "video-i-ching-star", fallback: (result) => lazyFallback("Video", result._tag === "Failure") }),
          Editor: (r) =>
            EditorPage(h, { key: "editor", props: { route: r }, fallback: (result) => lazyFallback("Topic editor", result._tag === "Failure") }),
          EditorArticle: (r) =>
            EditorPage(h, {
              key: AppRoute.printPath(r),
              props: { route: r },
              fallback: (result) => lazyFallback("Topic editor", result._tag === "Failure")
            }),
          MemberProfile: (r) =>
            ProfilePage(h, {
              key: AppRoute.printPath(r),
              props: { username: r.params.username },
              fallback: (result) => lazyFallback("Profile", result._tag === "Failure")
            }),
          Dashboard: () =>
            DashboardPage(h, { key: "dashboard", fallback: (result) => lazyFallback("Dashboard", result._tag === "Failure") }),
          Settings: () =>
            SettingsPage(h, { key: "settings", fallback: (result) => lazyFallback("Settings", result._tag === "Failure") }),
          Welcome: () =>
            WelcomePage(h, { key: "welcome", fallback: (result) => lazyFallback("Welcome", result._tag === "Failure") }),
          AdminCalibrators: () =>
            CalibratorsPage(h, {
              key: "admin-calibrators",
              fallback: (result) => lazyFallback("Approved calibrators", result._tag === "Failure")
            }),
          NotFound: () =>
            h.section.class("page").children(
              h.h1("Page not found"),
              h.p.class("lede").children("That page doesn't exist, but there's plenty to explore."),
              h.button.class("button").on("click", AppMessage.ClickedBackHome()).children("Back to the start")
            )
        })
      ),
      SiteFooter(h, { inert: menuOpen, year: new Date().getFullYear() })
    )
  }
})

// The root hosts the app-wide session, so any component can read who is signed in.
export const App = AppBare.pipe(Component.provide([Session, SessionLayer]))
