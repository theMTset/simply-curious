// Threads: community conversations. Search and a topic filter live in the
// URL; a signed-in member can start a conversation. Loaded on demand.
import "./Threads.css"
import { Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, Head, Router, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import { ThreadAccess, THREADS_PAGE, threadProblem, ThreadTopic, threadTopics, topicLabel, type ThreadSummary } from "#domain/Threads"
import { formatDay } from "#domain/dates"
import { opinionOfAbout } from "#domain/Opinion"
import { aboutHref } from "#opinion/aboutHref"
import { AppRoute } from "#routes"
import { Session } from "#session/components/Session"
import { CreateThread, ThreadList } from "#threads/queries/Threads"
import { ThreadsClient } from "#threads/services/ThreadsClient"

const AppNavigation = Router.navigable(AppRoute)

export const ThreadsRoute = AppRoute.subset(["Threads"])
export type ThreadsRoute = typeof ThreadsRoute.Type

const isTopic = (topic: string | undefined): topic is ThreadTopic => threadTopics.some((t) => t.id === topic)

// The conversation a new one is started as similar to, from the URL.
const similarTo = (route: ThreadsRoute): string | null =>
  route.search.similar !== undefined && route.search.similar !== "" ? route.search.similar : null

export const listArgs = (route: ThreadsRoute) => ({
  query: {
    ...(route.search.q !== undefined && route.search.q !== "" ? { q: route.search.q } : {}),
    ...(isTopic(route.search.topic) ? { topic: route.search.topic } : {}),
    ...(route.search.about !== undefined && route.search.about !== "" ? { about: route.search.about } : {}),
    ...(route.search.page > 1 ? { offset: String((route.search.page - 1) * THREADS_PAGE) } : {})
  }
})


const Draft = Schema.Struct({ title: Schema.String, body: Schema.String, topic: ThreadTopic, access: ThreadAccess })
const ComposerStatus = UiSchema.TaggedEnum({ Closed: {}, Open: {}, Sending: {}, Failed: { reason: Schema.String } })
const ThreadsModel = Schema.Struct({ draft: Draft, edited: Schema.Boolean, composer: ComposerStatus })
type ThreadsModel = typeof ThreadsModel.Type

export const ThreadsMessage = UiSchema.TaggedEnum({
  UpdatedSearch: { text: Schema.String },
  ClickedTopic: { topic: Schema.NullOr(ThreadTopic) },
  ClickedPage: { page: Schema.Int },
  ClickedClearAbout: {},
  ClickedStartThread: {},
  ClickedCancelThread: {},
  UpdatedTitle: { title: Schema.String },
  UpdatedBody: { body: Schema.String },
  ChangedTopic: { topic: Schema.String },
  ChangedAccess: { access: Schema.String },
  SubmittedThreadForm: {},
  SucceededCreateThread: { id: Schema.String },
  FailedCreateThread: { reason: Schema.String }
})
export type ThreadsMessage = typeof ThreadsMessage.Type

const TitleInput = Html.ref("Threads.title", "input")
const StartButton = Html.ref("Threads.start", "button")
const focusTitle = HtmlCommand.focus(TitleInput, () => Component.noop)
const focusStart = HtmlCommand.focus(StartButton, () => Component.noop)

export const ThreadsPageNoDeps = Html.component({
  name: "ThreadsPage",
  props: Schema.Struct({ route: ThreadsRoute }),
  model: ThreadsModel,
  message: ThreadsMessage,
  reads: { session: Session },
  queries: {
    threads: { query: ThreadList, debounce: "300 millis", args: ({ props }) => listArgs(props.route) }
  }
}).make({
  // Starting a similar conversation (from one the person isn't in) opens
  // the composer with its topic.
  init: ($) => ({
    draft: {
      title: "",
      body: "",
      topic: isTopic($.props.route.search.topic) ? $.props.route.search.topic : "questions",
      access: "open" as const
    },
    edited: false,
    composer: similarTo($.props.route) !== null ? ComposerStatus.Open() : ComposerStatus.Closed()
  }),
  update: ($, message) => {
    const route = $.props.route
    const push = { history: "push", scroll: true } as const
    return ThreadsMessage.match(message, {
      // Typing replaces the history entry; a topic or a page is worth one.
      UpdatedSearch: ({ text }) =>
        $.run(Router.patchSearch(AppRoute, route, { q: text === "" ? undefined : text.slice(0, 200), page: undefined }).pipe(Command.asNoop)),
      ClickedTopic: ({ topic }) =>
        $.run(Router.patchSearch(AppRoute, route, { topic: topic ?? undefined, page: undefined }, push).pipe(Command.asNoop)),
      ClickedPage: ({ page }) => $.run(Router.patchSearch(AppRoute, route, { page }, push).pipe(Command.asNoop)),
      ClickedClearAbout: () =>
        $.run(Router.patchSearch(AppRoute, route, { about: undefined, page: undefined }, push).pipe(Command.asNoop)),
      ClickedStartThread: () => {
        // The page stays mounted when filters change. Only seed an untouched draft.
        const topic = isTopic(route.search.topic) ? route.search.topic : "questions"
        return $.evolve({
          composer: ComposerStatus.Open(),
          draft: $.model.edited ? $.model.draft : { ...$.model.draft, topic }
        }).run(focusTitle)
      },
      ClickedCancelThread: () =>
        $.evolve({ composer: ComposerStatus.Closed() }).run(
          focusStart,
          ...(similarTo(route) === null ? [] : [Router.patchSearch(AppRoute, route, { similar: undefined }).pipe(Command.asNoop)])
        ),
      UpdatedTitle: ({ title }) => $.evolve({ edited: true, draft: { ...$.model.draft, title } }),
      UpdatedBody: ({ body }) => $.evolve({ edited: true, draft: { ...$.model.draft, body } }),
      ChangedTopic: ({ topic }) => isTopic(topic) ? $.evolve({ edited: true, draft: { ...$.model.draft, topic } }) : $.model,
      ChangedAccess: ({ access }) =>
        access === "open" || access === "members" ? $.evolve({ edited: true, draft: { ...$.model.draft, access } }) : $.model,
      SubmittedThreadForm: () => {
        if ($.model.composer._tag === "Sending") return $.model
        const problem = threadProblem($.model.draft)
        if (problem !== null) return $.evolve({ composer: ComposerStatus.Failed({ reason: problem }) })
        const about = route.search.about !== undefined && route.search.about !== "" ? route.search.about : null
        return $.evolve({ composer: ComposerStatus.Sending() }).run(
          CreateThread.make({ payload: { ...$.model.draft, about, similarTo: similarTo(route) } }).pipe(Command.match({
            onSuccess: ({ id }) => ThreadsMessage.SucceededCreateThread({ id }),
            onFailure: (error) =>
              ThreadsMessage.FailedCreateThread({
                reason: error._tag === "InvalidPost" || error._tag === "TooManyPosts" || error._tag === "Unauthorized"
                  ? error.message
                  : "Your conversation couldn't be posted. Check your connection, then try again."
              })
          }))
        )
      },
      SucceededCreateThread: ({ id }) =>
        $.evolve({ composer: ComposerStatus.Closed(), edited: false, draft: { title: "", body: "", topic: $.model.draft.topic, access: "open" } })
          .run(AppNavigation.ThreadDetail.push({ params: { id } }).pipe(Command.asNoop)),
      FailedCreateThread: ({ reason }) => $.evolve({ composer: ComposerStatus.Failed({ reason }) })
    })
  },
  head: ({ props }) => [Head.title(props.route.search.q ? `“${props.route.search.q}” in Threads` : "Threads")],
  view: (h, model) => {
    const route = h.props.route
    const topic = isTopic(route.search.topic) ? route.search.topic : null
    const signedIn = h.reads.session._tag === "SignedIn"
    const about = route.search.about !== undefined && route.search.about !== "" ? route.search.about : null
    return h.section.class("page threads").children(
      h.h1("Threads"),
      h.p.class("lede").children(
        "Open conversations about consciousness, practice and what we're learning together. Ask, share what you noticed, and disagree kindly."
      ),
      about !== null && h.p.class("threads-about").children(
        "Conversations about ",
        h.a.attr("href", aboutHref(about)).children(opinionOfAbout(about) === null ? "this archive topic" : "this opinion article"),
        ". ",
        h.button.class("link-button").on("click", ThreadsMessage.ClickedClearAbout()).children("Remove this filter")
      ),
      Composer(h, model, signedIn, about, similarTo(route) !== null),
      h.search.class("threads-search").children(
        h.label.attr("for", "threads-q").children("Search conversations"),
        h.input.id("threads-q").attr("type", "search").value(route.search.q ?? "")
          .on("input", ({ value }) => ThreadsMessage.UpdatedSearch({ text: value }))
      ),
      h.div.class("pill-row").attr("role", "group").attr("aria-label", "Topic").children(
        [{ id: null, label: "All topics" }, ...threadTopics].map((t) =>
          h.button.key(t.id ?? "all")
            .class(t.id === topic ? "pill is-on" : "pill")
            .attr("aria-pressed", t.id === topic ? "true" : "false")
            .on("click", ThreadsMessage.ClickedTopic({ topic: t.id }))
            .children(t.label)
        )
      ),
      (route.search.q || topic) && h.p.children(
        h.a.attr("href", AppRoute.Threads.href({
          search: { ...route.search, q: undefined, topic: undefined, page: 1 }
        })).children("Clear search and topic")
      ),
      AsyncResult.match(h.queries.threads, {
        onInitial: () => h.p.class("muted").attr("role", "status").children("Loading conversations…"),
        onFailure: () => h.p.attr("role", "alert").children("The conversations couldn't be loaded. Check your connection, then reload."),
        onSuccess: ({ value, waiting }) =>
          h.div.attr("aria-busy", waiting ? "true" : "false").children(
            h.p.class("muted").attr("role", "status").children(
              value.total > 0 && value.threads.length === 0
                ? "There are no conversations on this page."
                : value.total === 0
                ? route.search.q || topic || about
                  ? "No conversations match yet."
                  : "No conversations yet. Yours could be the first."
                : `${value.total} ${value.total === 1 ? "conversation" : "conversations"}`
            ),
            value.threads.length === 0 && route.search.page > 1 &&
              h.button.class("link-button").on("click", ThreadsMessage.ClickedPage({ page: 1 })).children("Back to first page"),
            h.ul.class("threads-list").attr("aria-label", "Conversations").children(
              value.threads.map((thread) => ThreadRow(h, thread))
            ),
            value.threads.length > 0 && (route.search.page > 1 || value.nextOffset !== null) &&
              h.nav.class("threads-pages").attr("aria-label", "More conversations").children(
                route.search.page > 1 &&
                  h.button.class("link-button").on("click", ThreadsMessage.ClickedPage({ page: route.search.page - 1 })).children("Newer"),
                value.nextOffset !== null &&
                  h.button.class("link-button").on("click", ThreadsMessage.ClickedPage({ page: route.search.page + 1 })).children("Older")
              )
          )
      })
    )
  }
})

type H = Html.H<ThreadsMessage>

const ThreadRow = (h: H, thread: ThreadSummary) =>
  h.li.key(thread.id).class("threads-item").children(
    h.h2.class("threads-item-title").children(
      h.a.attr("href", AppRoute.ThreadDetail.href({ params: { id: thread.id } })).children(thread.title)
    ),
    h.p.class("threads-meta").children(
      `${topicLabel(thread.topic)} · ${thread.author} · ${thread.replies} ${thread.replies === 1 ? "reply" : "replies"} · ${formatDay(thread.lastActivity)}`,
      thread.access === "members" && h.span.class("threads-state").children(" · Members only"),
      thread.state !== "open" && h.span.class("threads-state").children(thread.state === "locked" ? " · Resting" : " · Closed")
    )
  )

const Composer = (h: H, model: ThreadsModel, signedIn: boolean, about: string | null, similar: boolean) => {
  if (!signedIn) {
    return h.p.class("threads-invite").children(
      similar
        ? "Sign in to start a similar conversation of your own."
        : "Sign in to start a conversation or reply. Anyone can read open conversations. Members-only posts and replies are private to each group."
    )
  }
  if (model.composer._tag === "Closed") {
    return h.p(h.button.class("button").ref(StartButton).on("click", ThreadsMessage.ClickedStartThread()).children("Start a conversation"))
  }
  const sending = model.composer._tag === "Sending"
  return h.form.class("threads-composer").attr("aria-labelledby", "composer-title")
    .on("submit", ThreadsMessage.SubmittedThreadForm())
    .children(
      h.h2.id("composer-title").children(similar ? "Start a similar conversation" : "Start a conversation"),
      similar && h.p.class("muted").children("It will be linked to the conversation you came from, and you'll be its moderator."),
      about !== null && h.p.class("muted").children(
        `It will be linked to the ${opinionOfAbout(about) === null ? "archive topic" : "opinion article"} you came from.`
      ),
      h.label.attr("for", "thread-title").children("Title"),
      h.input.id("thread-title").ref(TitleInput).attr("maxlength", "140").value(model.draft.title)
        .on("input", ({ value }) => ThreadsMessage.UpdatedTitle({ title: value })),
      h.label.attr("for", "thread-topic").children("Topic"),
      h.select.id("thread-topic").value(model.draft.topic)
        .on("change", ({ value }) => ThreadsMessage.ChangedTopic({ topic: value }))
        .children(threadTopics.map((t) => h.option.key(t.id).attr("value", t.id).children(t.label))),
      h.label.attr("for", "thread-access").children("Who can read it?"),
      h.select.id("thread-access").attr("aria-describedby", "thread-visibility").value(model.draft.access)
        .on("change", ({ value }) => ThreadsMessage.ChangedAccess({ access: value }))
        .children(
          h.option.key("open").attr("value", "open").children("Everyone"),
          h.option.key("members").attr("value", "members").children("Members only (others can ask to join)")
        ),
      h.p.id("thread-visibility").class("muted").attr("role", "status").attr("aria-label", "Visibility").children(
        model.draft.access === "members"
          ? "Only members can read the post and replies. Everyone can see its title, topic and what it's about, your public name, when it started and was last active, and how many members and replies it has."
          : "Anyone can read the post and replies. Anyone signed in can reply."
      ),
      h.label.attr("for", "thread-body").children("What's on your mind?"),
      h.textarea.id("thread-body").attr("rows", "6").attr("maxlength", "5000").value(model.draft.body)
        .on("input", ({ value }) => ThreadsMessage.UpdatedBody({ body: value })),
      model.composer._tag === "Failed" && h.p.attr("role", "alert").children(model.composer.reason),
      h.div.class("answer-row").children(
        h.button.class("button").attr("type", "submit").disabled(sending).children(sending ? "Posting…" : "Post"),
        h.button.class("link-button").attr("type", "button").on("click", ThreadsMessage.ClickedCancelThread()).children("Cancel")
      )
    )
}

export const ThreadsPage = ThreadsPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(ThreadList.layer, CreateThread.layer).pipe(Layer.provide(ThreadsClient.layer)))
)
