import { Effect, Schema } from "effect"
import { Command, Component, Head, Router, UiSchema } from "effect/ui"
import { Html, HtmlHead } from "effect/ui/html"
import { ThemeToggle } from "./components/ThemeToggle.ts"
import { primaryNav } from "./domain/nav.ts"
import type { CommonGroundRoute as CommonGroundRouteType } from "./pages/common-ground/CommonGroundPage.ts"
import { ArchivePage } from "./pages/archive/ArchivePage.ts"
import { FeaturedIndex } from "./pages/archive/FeaturedIndex.ts"
import { Home } from "./pages/Home.ts"
import { IChingPage } from "./pages/IChingPage.ts"
import { MobiusPage } from "./pages/MobiusPage.ts"
import { AppRoute } from "./routes.ts"
import { AccountMenu } from "./session/components/AccountMenu.ts"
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
const PracticePage = Component.lazy("PracticePage", () => import("./pages/practice/PracticePage.ts").then((m) => m.PracticePage))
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
  ToggledMenu: {},
  ClosedMenu: {},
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
        ...preloadsFor($.props.route)
      )
  },
  update: ($, message) =>
    AppMessage.match(message, {
      // Any navigation closes the mobile menu. A notice stays until it's
      // dismissed or the visitor goes to another page.
      ChangedRoute: ({ route }) => {
        const fresh = noticeFrom(route)
        const samePage = AppRoute.printPath(route) === AppRoute.printPath($.model.route)
        const notice = fresh ?? (samePage ? $.model.notice : null)
        return $.evolve({ route, menuOpen: false, notice }).run(
          ...(fresh ? clearNoticeParams(route) : []),
          ...(samePage ? [] : preloadsFor(route))
        )
      },
      CompletedWaitToShowNotice: ({ notice }) => $.evolve({ notice }),
      ClickedDismissNotice: () => $.evolve({ notice: null }),
      ToggledMenu: () => $.evolve({ menuOpen: !$.model.menuOpen }),
      ClosedMenu: () => $.evolve({ menuOpen: false }),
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
      h.a.class("skip-link").attr("href", "#main").children("Skip to content"),
      h.header.class("site-header").children(
        h.a.class("brand").attr("href", AppRoute.Home.href()).children("Simply Curious"),
        h.nav.class(menuOpen ? "site-nav open" : "site-nav").attr("id", "site-nav").attr("aria-label", "Main").children(
          primaryNav.map((item) => {
            const href = (AppRoute as unknown as Record<string, { href: () => string }>)[item.tag]!.href()
            // The old custom link shows the calibration sessions page.
            const here = route._tag === "Custom" ? AppRoute.Sessions.href() : AppRoute.printPath(route)
            // Navigation is a mode of calibration: it sits in Calibrate's section.
            const inSection = here.startsWith(`${href}/`) || (route._tag === "Navigate" && item.tag === "Sessions")
            return h.a.key(item.tag)
              .attr("href", href)
              // The page itself, or a page inside its section (a topic in the archive).
              .attr("aria-current", here === href ? "page" : inSection ? "true" : "false")
              .children(item.label)
          })
        ),
        AccountMenu(h, { key: "account" }),
        ThemeToggle(h, { key: "theme" }),
        h.button.class("menu-button")
          .attr("aria-expanded", menuOpen ? "true" : "false")
          .attr("aria-controls", "site-nav")
          .on("click", AppMessage.ToggledMenu())
          .children(menuOpen ? "Close" : "Menu")
      ),
      h.main.attr("id", "main").children(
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
            h.button.class("link-button").attr("aria-label", "Dismiss notice").on("click", AppMessage.ClickedDismissNotice()).children("Dismiss")
          )
        ),
        AppRoute.match(route, {
          Home: () => Home(h, { key: "home" }),
          // Search changes keep the page (keyed by path), so its results stay
          // on screen while the next ones load.
          Archive: (r) => ArchivePage(h, { key: AppRoute.printPath(r), props: { route: r } }),
          ArchiveCategory: (r) => ArchivePage(h, { key: AppRoute.printPath(r), props: { route: r } }),
          ArchiveSubcategory: (r) => ArchivePage(h, { key: AppRoute.printPath(r), props: { route: r } }),
          ArchiveFeatured: () => FeaturedIndex(h, { key: "featured" }),
          ArchiveFeature: (r) =>
            FeaturePage(h, {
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
          Sessions: (r) => sessions(r.search.thread ?? null),
          Navigate: () =>
            NavigatePage(h, { key: "navigate", fallback: (result) => lazyFallback("Navigate", result._tag === "Failure") }),
          Custom: () => sessions(null),
          Conversations: () =>
            ConversationsPage(h, { key: "conversations", fallback: (result) => lazyFallback("Conversations", result._tag === "Failure") }),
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
          NotFound: () =>
            h.section.class("page").children(
              h.h1("Page not found"),
              h.p.class("lede").children("That page doesn't exist, but there's plenty to explore."),
              h.button.class("button").on("click", AppMessage.ClickedBackHome()).children("Back to the start")
            )
        })
      )
    )
  }
})

// The root hosts the app-wide session, so any component can read who is signed in.
export const App = AppBare.pipe(Component.provide([Session, SessionLayer]))
