// Dashboard: a signed-in member's readings at a glance. Loaded on demand.
import "./Account.css"
import { Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, Head, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import { DeleteNavigationRun, NavigationRunsChoice, Notifications, PastNavigationRuns, Profile, ReadNotifications } from "#account/queries/Profile"
import type { Notification, PastNavigationRun } from "#domain/Account"
import { AccountClient } from "#account/services/AccountClient"
import { distanceFromReference } from "#domain/practice"
import { isMemberReading, MEMBER_REVEALED, type MyReadings as MyReadingsData, type ReadingList, type SavedLevelReading, type SavedReading } from "#domain/Reading"
import { MyReadings } from "#readings/queries/MyReadings"
import { ReadingsClient } from "#readings/services/ReadingsClient"
import { formatDay } from "#domain/dates"
import { AppRoute } from "#routes"
import { Session } from "#session/components/Session"


// The figures above the lists: real calibrations and practice readings,
// kept apart, and when the last one was read. Matches with Hawkins'
// published levels count blind practice only: a statement read openly was
// seen before it was tested.
export const dashboardStats = (mine: MyReadingsData) => {
  const blindPractice = mine.practice.readings.filter((r): r is SavedLevelReading => !isMemberReading(r) && r.blind)
  const latest = [mine.real.readings[0]?.finishedAt, mine.practice.readings[0]?.finishedAt]
    .filter((at): at is string => at !== undefined).sort().at(-1) ?? null
  return {
    real: mine.real.total,
    practice: mine.practice.total,
    last: latest,
    // Blind practice readings with a published level whose range held it.
    matched: blindPractice.filter((r) => distanceFromReference(r) === 0).length,
    comparable: blindPractice.filter((r) => distanceFromReference(r) !== null).length
  }
}

// A reading's tags, in words: a failed baseline or a "no" on permission.
export const readingNotes = (r: SavedReading): string =>
  [r.byHand && "Entered by hand", r.baselineFailed && "Baseline didn't match", r.permissionNo && "Permission tested Weak"]
    .filter(Boolean).join(" · ")

// A reading's range in the table: "300–350", or the number itself when
// exact (or entered by hand).
export const rangeCell = (r: { readonly lo: number; readonly hi: number }): string => r.lo === r.hi ? `${r.lo}` : `${r.lo}–${r.hi}`

export const DashboardMessage = UiSchema.TaggedEnum({
  ClickedMarkNoticesRead: {},
  CompletedMarkNoticesRead: {},
  ClickedDeleteRun: { id: Schema.String },
  ClickedKeepRun: {},
  ConfirmedDeleteRun: {},
  SucceededDeleteRun: {},
  FailedDeleteRun: { reason: Schema.String }
})
type DashboardMessage = typeof DashboardMessage.Type

const NoticesTitle = Html.ref("Dashboard.notices", "h2")
const focusNotices = HtmlCommand.focus(NoticesTitle, () => Component.noop)
const RunsTitle = Html.ref("Dashboard.runs", "h2")
const focusRuns = HtmlCommand.focus(RunsTitle, () => Component.noop)
const ConfirmDeleteRun = Html.ref("Dashboard.confirmDeleteRun", "button")
const focusConfirmDeleteRun = HtmlCommand.focus(ConfirmDeleteRun, () => Component.noop)

// Deleting one kept navigation, whole: which run is being asked about,
// whether it's sending, and why it failed.
export const DashboardModel = Schema.Struct({
  marking: Schema.Boolean,
  deleting: Schema.NullOr(Schema.String),
  sendingDelete: Schema.Boolean,
  deleteFailed: Schema.NullOr(Schema.String)
})

// What a notice says. Only that the member's level rose: never which band,
// never a number (phase 5b step 9).
export const LEVEL_ROSE = "Your calibrated level rose."
export const LEVEL_ROSE_NOTE =
  "Members who calibrated you in their sessions moved your level up a band. The level itself stays private, to everyone, you included."

export const DashboardPageNoDeps = Html.component({
  name: "DashboardPage",
  model: DashboardModel,
  message: DashboardMessage,
  reads: { session: Session },
  queries: {
    readings: {
      query: MyReadings,
      args: ({ reads }) => reads.session._tag === "SignedIn" ? {} : undefined,
      dropPrevious: true
    },
    profile: {
      query: Profile,
      args: ({ reads }) => reads.session._tag === "SignedIn" ? {} : undefined,
      dropPrevious: true
    },
    notifications: {
      query: Notifications,
      args: ({ reads }) => reads.session._tag === "SignedIn" ? {} : undefined,
      dropPrevious: true
    },
    runs: {
      query: PastNavigationRuns,
      args: ({ reads }) => reads.session._tag === "SignedIn" ? {} : undefined,
      dropPrevious: true
    },
    keepRuns: {
      query: NavigationRunsChoice,
      args: ({ reads }) => reads.session._tag === "SignedIn" ? {} : undefined,
      dropPrevious: true
    }
  }
}).make({
  init: () => ({ marking: false, deleting: null, sendingDelete: false, deleteFailed: null }),
  update: ($, message) =>
    DashboardMessage.match(message, {
      ClickedMarkNoticesRead: () =>
        $.model.marking ? $.model : $.evolve({ marking: true }).run(
          ReadNotifications.make({}).pipe(Command.match({
            onSuccess: () => DashboardMessage.CompletedMarkNoticesRead(),
            onFailure: () => DashboardMessage.CompletedMarkNoticesRead()
          }))
        ),
      // The button goes once all are read: focus moves to the notices.
      CompletedMarkNoticesRead: () => $.evolve({ marking: false }).run(focusNotices),
      ClickedDeleteRun: ({ id }) =>
        $.model.sendingDelete ? $.model : $.evolve({ deleting: id, deleteFailed: null }).run(focusConfirmDeleteRun),
      ClickedKeepRun: () => $.model.sendingDelete ? $.model : $.evolve({ deleting: null }).run(focusRuns),
      ConfirmedDeleteRun: () => {
        const id = $.model.deleting
        if (id === null || $.model.sendingDelete) return $.model
        return $.evolve({ sendingDelete: true }).run(
          DeleteNavigationRun.make({ params: { id } }).pipe(Command.match({
            onSuccess: () => DashboardMessage.SucceededDeleteRun(),
            onFailure: (error) =>
              DashboardMessage.FailedDeleteRun({
                reason: error._tag === "RunNotFound"
                  ? error.message
                  : "The navigation couldn't be deleted. Check your connection, then try again."
              })
          }))
        )
      },
      // The run leaves the list: focus moves to the list's heading.
      SucceededDeleteRun: () => $.evolve({ deleting: null, sendingDelete: false }).run(focusRuns),
      FailedDeleteRun: ({ reason }) => $.evolve({ deleting: null, sendingDelete: false, deleteFailed: reason }).run(focusRuns)
    }),
  head: () => [Head.title("Dashboard")],
  view: (h, model) => {
    const session = h.reads.session
    const explore = h.nav.class("account-card").attr("aria-labelledby", "explore-title").children(
      h.h2.id("explore-title").children("Explore"),
      h.ul.class("account-links").children(
        h.li(h.a.class("button").attr("href", AppRoute.Practice.href()).children("Start a practice session")),
        h.li(h.a.attr("href", AppRoute.Sessions.href()).children("Start a calibration session")),
        h.li(h.a.attr("href", AppRoute.Archive.href()).children("Browse the archive")),
        session._tag === "SignedIn" && h.li(h.a.attr("href", AppRoute.Settings.href()).children("Edit your profile"))
      )
    )
    if (session._tag !== "SignedIn") {
      return h.section.class("page account-page").children(
        h.h1("Dashboard"),
        session._tag === "Loading"
          ? h.p.class("muted").attr("role", "status").children("Checking whether you're signed in…")
          : h.div.class("account-card").children(
            h.h2("Sign in to keep your readings"),
            h.p(
              "Your dashboard gathers the blind readings you finish while signed in. Choose Sign in at the top of the page and we'll email you a link."
            )
          ),
        explore
      )
    }
    const firstName = AsyncResult.isSuccess(h.queries.profile) ? h.queries.profile.value.firstName : ""
    return h.section.class("page account-page").children(
      h.h1("Dashboard"),
      h.p.class("lede").children(firstName === "" ? "Welcome back." : `Welcome back, ${firstName}.`),
      AsyncResult.isSuccess(h.queries.notifications) &&
        NoticesView(h, h.queries.notifications.value.notifications, model.marking),
      AsyncResult.match(h.queries.readings, {
        onInitial: () => h.p.class("muted").attr("role", "status").children("Loading your readings…"),
        onFailure: () => h.p.attr("role", "alert").children("Your readings couldn't be loaded. Reload the page to try again."),
        onSuccess: ({ value }) => {
          const stats = dashboardStats(value)
          const stat = (figure: string, label: string) => h.div.class("account-stat").children(h.strong(figure), h.span(label))
          return h.div.children(
            h.section.class("account-stats").attr("aria-label", "Your readings in numbers").children(
              stat(String(stats.real), stats.real === 1 ? "calibration" : "calibrations"),
              stat(String(stats.practice), stats.practice === 1 ? "practice reading" : "practice readings"),
              stat(stats.last === null ? "Not yet" : formatDay(stats.last), "last reading"),
              stats.comparable > 0 && stat(`${stats.matched} of ${stats.comparable}`, "blind practice readings held Hawkins' published level")
            ),
            explore,
            ReadingsTable(h, {
              id: "real-title",
              title: "Your calibration sessions",
              caption: "Your finished calibrations, newest first",
              empty: { before: "No calibrations yet. When you're ready, ", link: "start a calibration session", href: AppRoute.Sessions.href(), after: "." },
              note: "Readings with a note stay here on your dashboard and aren't added to the community data.",
              practice: false
            }, value.real),
            AsyncResult.isSuccess(h.queries.runs) && AsyncResult.isSuccess(h.queries.keepRuns) &&
              RunsView(h, h.queries.runs.value.runs, h.queries.keepRuns.value.keep, model),
            ReadingsTable(h, {
              id: "practice-title",
              title: "Your practice sessions",
              caption: "Your finished practice readings, newest first",
              empty: { before: "No practice yet. ", link: "Your first practice session", href: AppRoute.Practice.href(), after: " is a click away." },
              note: "Practice stays yours: it's never added to the community data.",
              practice: true
            }, value.practice)
          )
        }
      })
    )
  }
})

// The member's notices, when they have any: each says only that their
// level rose, and when. Unread ones come with a way to mark them read.
const NoticesView = (h: Html.H<DashboardMessage>, notices: ReadonlyArray<Notification>, marking: boolean) =>
  notices.length > 0 &&
  h.section.class("account-card").attr("aria-labelledby", "notices-title").children(
    h.h2.id("notices-title").ref(NoticesTitle).attr("tabindex", "-1").children("Notices"),
    h.ul.class("account-notices").children(
      notices.map((notice) =>
        h.li.key(notice.id).children(
          h.strong(LEVEL_ROSE),
          // The day only, read at noon UTC so it's the same day everywhere.
          ` ${formatDay(`${notice.createdOn}T12:00:00Z`)}`,
          notice.read ? "" : h.span.class("account-new").children(" · New")
        )
      )
    ),
    h.p.class("muted").children(LEVEL_ROSE_NOTE),
    notices.some((notice) => !notice.read) &&
      // Not disabled while it saves, so keyboard focus stays on it.
      h.button.class("button secondary").attr("aria-disabled", marking ? "true" : "false").on("click", DashboardMessage.ClickedMarkNoticesRead())
        .children(marking ? "Marking as read…" : "Mark as read")
  )

// The member's kept navigations (Matt's decision of 2026-12-12): each
// issue and the article it found, seen only by them, each deletable after
// a confirmation; deleting one deletes the whole run (Matt, 2026-12-13). Shown when they keep navigations or still have some kept.
const RunsView = (
  h: Html.H<DashboardMessage>,
  runs: ReadonlyArray<PastNavigationRun>,
  keep: boolean,
  model: typeof DashboardModel.Type
) =>
  (keep || runs.length > 0) &&
  h.section.class("account-card").attr("aria-labelledby", "runs-title").children(
    h.h2.id("runs-title").ref(RunsTitle).attr("tabindex", "-1").children("Your navigations"),
    h.p.class("muted").children("Only you see these. Deleting one deletes the whole navigation from the server: the issue, the article it found and the date."),
    runs.length === 0
      ? h.p.children("No navigations kept yet. ", h.a.attr("href", AppRoute.Navigate.href()).children("Navigate an issue"), ".")
      : h.ul.class("account-runs").children(
        runs.map((run) =>
          h.li.key(run.id).class("account-run").children(
            h.p.class("account-run-issue").children(run.issue),
            h.p.children(
              "Article: ",
              h.a.attr("href", AppRoute.ArchiveTopic.href({ params: { id: run.article.id } })).children(run.article.title),
              ` · ${formatDay(run.finishedAt)}`
            ),
            model.deleting === run.id
              ? h.div.attr("role", "group").attr("aria-label", "Delete this navigation?").children(
                h.p("Delete this navigation, issue and all, for good? This can't be undone."),
                h.div.class("answer-row").children(
                  h.button.ref(ConfirmDeleteRun).class("button").attr("type", "button")
                    .attr("aria-disabled", model.sendingDelete ? "true" : undefined)
                    .on("click", DashboardMessage.ConfirmedDeleteRun())
                    .children(model.sendingDelete ? "Deleting…" : "Yes, delete it"),
                  h.button.class("link-button").attr("type", "button").disabled(model.sendingDelete)
                    .on("click", DashboardMessage.ClickedKeepRun()).children("Keep it")
                )
              )
              : h.button.class("link-button").attr("type", "button")
                .attr("aria-label", `Delete the navigation from ${formatDay(run.finishedAt)}: ${run.issue}`)
                .on("click", DashboardMessage.ClickedDeleteRun({ id: run.id })).children("Delete")
          )
        )
      ),
    model.deleteFailed !== null && h.p.attr("role", "alert").children(model.deleteFailed)
  )

// One kind of reading (real or practice), newest first. Practice shows
// Hawkins' published level and whether each was read blind.
const ReadingsTable = (
  h: Html.H<DashboardMessage>,
  options: {
    readonly id: string
    readonly title: string
    readonly caption: string
    // What to say when there's nothing yet, with a link to start.
    readonly empty: { readonly before: string; readonly link: string; readonly href: string; readonly after: string }
    readonly note: string
    readonly practice: boolean
  },
  list: ReadingList
) =>
  h.section.class("account-card").attr("aria-labelledby", options.id).children(
    h.h2.id(options.id).children(options.title),
    list.readings.length === 0
      ? h.p.children(options.empty.before, h.a.attr("href", options.empty.href).children(options.empty.link), options.empty.after)
      : h.div.class("account-table-wrap").children(
        h.table.class("account-table").children(
          h.caption.class("visually-hidden").children(options.caption),
          h.thead(h.tr(
            h.th.attr("scope", "col").children(options.practice ? "Statement" : "Item"),
            h.th.attr("scope", "col").children("Your range"),
            options.practice && h.th.attr("scope", "col").children("Published level"),
            options.practice && h.th.attr("scope", "col").children("Read"),
            h.th.attr("scope", "col").children("Notes"),
            h.th.attr("scope", "col").children("Date")
          )),
          h.tbody(
            list.readings.map((r) =>
              // A member is listed only as a member: no name, no level, no range.
              isMemberReading(r)
                ? h.tr.key(r.id).children(
                  h.th.attr("scope", "row").children(MEMBER_REVEALED),
                  h.td("Kept private"),
                  options.practice && h.td("None"),
                  options.practice && h.td(r.blind ? "Blind" : "Openly"),
                  h.td(readingNotes(r)),
                  h.td(formatDay(r.finishedAt))
                )
                : h.tr.key(r.id).children(
                h.th.attr("scope", "row").children(r.thing),
                h.td(rangeCell(r)),
                options.practice && h.td(r.reference ?? "None"),
                options.practice && h.td(r.blind ? "Blind" : "Openly"),
                h.td(readingNotes(r)),
                h.td(formatDay(r.finishedAt))
              )
            )
          )
        )
      ),
    list.readings.length > 0 && h.p.class("muted").children(options.note),
    list.total > list.readings.length &&
      h.p.class("muted").children(`Showing your latest ${list.readings.length} of ${list.total}.`)
  )

export const DashboardPage = DashboardPageNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(
      MyReadings.layer.pipe(Layer.provide(ReadingsClient.layer)),
      Layer.mergeAll(
        Profile.layer,
        Notifications.layer,
        ReadNotifications.layer,
        PastNavigationRuns.layer,
        NavigationRunsChoice.layer,
        DeleteNavigationRun.layer
      ).pipe(Layer.provide(AccountClient.layer))
    )
  )
)
