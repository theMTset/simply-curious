// The Opinion category's listings: every published article or one
// subcategory's, newest first, with the subcategory chips and "Write an
// article"; and "Your articles" (/archive/opinion/mine), the signed-in
// member's own, drafts included. Loaded on demand.
import "../archive/Archive.css"
import "./Opinion.css"
import { Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, Head, Router, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { CategoryIcon } from "#components/categoryIcon"
import {
  isOpinionSubcategory,
  LIST_PAGE,
  OPINION_SLUG,
  opinionCategory,
  type OpinionStatus,
  type OpinionSummary,
  opinionSubcategories,
  subcategoryLabel
} from "#domain/Opinion"
import { MyOpinions, OpinionList } from "#opinion/queries/Opinion"
import { OpinionClient } from "#opinion/services/OpinionClient"
import { AppRoute } from "#routes"
import { Session } from "#session/components/Session"

export const OpinionListRoute = AppRoute.subset(["Opinion", "OpinionSubcategory", "OpinionMine"])
export type OpinionListRoute = typeof OpinionListRoute.Type

const subOf = (route: OpinionListRoute) => route._tag === "OpinionSubcategory" ? route.params.subcategory : undefined
const pageOf = (route: OpinionListRoute) => route._tag === "OpinionMine" ? 1 : route.search.page

export const listArgs = (route: OpinionListRoute) => {
  if (route._tag === "OpinionMine") return undefined
  const sub = subOf(route)
  return {
    query: {
      ...(sub === undefined ? {} : { subcategory: sub }),
      offset: String((pageOf(route) - 1) * LIST_PAGE)
    }
  }
}

// Dates as "18 December 2026".
export const formatDay = (iso: string | null) =>
  iso === null ? "" : new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(iso))

const statusLabel: Record<OpinionStatus, string> = {
  draft: "Draft",
  published: "Published",
  removed: "Unpublished by a moderator"
}

export const OpinionListMessage = UiSchema.TaggedEnum({ ClickedPage: { page: Schema.Int } })

const titleOf = (route: OpinionListRoute) => {
  if (route._tag === "OpinionMine") return "Your opinion articles"
  const sub = subOf(route)
  return sub === undefined ? "Opinion" : isOpinionSubcategory(sub) ? subcategoryLabel(sub) : "Subcategory not found"
}

export const OpinionListPageNoDeps = Html.component({
  name: "OpinionListPage",
  props: Schema.Struct({ route: OpinionListRoute }),
  model: Schema.Struct({}),
  message: OpinionListMessage,
  reads: { session: Session },
  queries: {
    list: { query: OpinionList, args: ({ props }) => listArgs(props.route) },
    mine: {
      query: MyOpinions,
      args: ({ props, reads }) => props.route._tag === "OpinionMine" && reads.session._tag === "SignedIn" ? {} : undefined
    }
  }
}).make({
  init: () => ({}),
  update: ($, message) =>
    OpinionListMessage.match(message, {
      ClickedPage: ({ page }) =>
        $.props.route._tag === "OpinionMine"
          ? $.model
          : $.run(Router.patchSearch(AppRoute, $.props.route, { page }, { history: "push", scroll: true }).pipe(Command.asNoop))
    }),
  head: ({ props }) => [Head.title(titleOf(props.route))],
  view: (h) => {
    const route = h.props.route
    const signedIn = h.reads.session._tag === "SignedIn"
    const sub = subOf(route)
    const chip = (href: string, label: string, current = false) =>
      h.a.class("archive-chip").attr("href", href).attr("aria-current", current ? "page" : undefined).children(label)
    const links = h.nav.attr("aria-label", "Archive").children(
      h.ul.class("archive-links").children(
        h.li(chip(AppRoute.Archive.href(), "All categories")),
        (sub !== undefined || route._tag === "OpinionMine") && h.li(chip(AppRoute.Opinion.href({ search: {} }), "All of Opinion")),
        signedIn && route._tag !== "OpinionMine" && h.li(chip(AppRoute.OpinionMine.href(), "Your articles")),
        signedIn && h.li(chip(AppRoute.OpinionWrite.href(), "Write an article"))
      )
    )

    const card = (article: OpinionSummary, extra: string | null) =>
      h.li.key(article.id).class("archive-card opinion-card").children(
        h.p.class("eyebrow").children(subcategoryLabel(article.subcategory)),
        h.h2.class("archive-card-title").children(
          h.a.attr("href", AppRoute.OpinionArticle.href({ params: { id: article.id } })).children(article.title)
        ),
        article.excerpt !== "" && h.p.class("opinion-excerpt").children(article.excerpt),
        h.p.class("archive-card-meta").children(
          [`By ${article.author}`, formatDay(article.publishedAt), article.calibrate ? "Being calibrated" : null, extra]
            .filter((part) => part !== null && part !== "").join(" · ")
        )
      )

    if (route._tag === "OpinionMine") {
      return h.section.class("archive").children(
        h.p.class("eyebrow").children("Opinion"),
        h.h1("Your opinion articles"),
        links,
        !signedIn
          ? h.p.class("lede").children(
            h.reads.session._tag === "Loading"
              ? "Checking whether you're signed in…"
              : "Sign in to see your articles. Choose Sign in at the top of the page."
          )
          : AsyncResult.match(h.queries.mine, {
            onInitial: () => h.p.class("muted").attr("role", "status").children("Loading your articles…"),
            onFailure: () => h.p.attr("role", "alert").children("Your articles couldn't be loaded. Check your connection, then reload."),
            onSuccess: ({ value }) =>
              value.articles.length === 0
                ? h.p.class("lede").children("You haven't written an opinion article yet.")
                : h.ul.class("archive-grid opinion-list").children(
                  value.articles.map((article) => card(article, statusLabel[article.status]))
                )
          })
      )
    }

    if (sub !== undefined && !isOpinionSubcategory(sub)) {
      return h.section.class("archive").children(
        h.h1("Subcategory not found"),
        h.p.class("lede").children("That isn't one of Opinion's subcategories."),
        links
      )
    }

    const page = pageOf(route)
    const pageButton = (label: string, target: number, atEdge: boolean) => {
      const button = h.button.class("archive-button").attrs({ type: "button", "aria-disabled": `${atEdge}` })
      return (atEdge ? button : button.on("click", OpinionListMessage.ClickedPage({ page: target }))).children(label)
    }

    return h.section.class("archive").children(
      sub !== undefined && h.p.class("eyebrow").children("Opinion"),
      h.div.class("opinion-heading").children(
        sub === undefined && CategoryIcon(h, OPINION_SLUG),
        h.h1(titleOf(route))
      ),
      sub === undefined && h.p.class("lede").children(opinionCategory.description),
      links,
      h.nav.class("archive-subcategories").attr("aria-label", "Subcategories").children(
        h.ul.children(
          opinionSubcategories.map((s) =>
            h.li.key(s.slug).children(
              chip(AppRoute.OpinionSubcategory.href({ params: { subcategory: s.slug }, search: {} }), s.label, s.slug === sub)
            )
          )
        )
      ),
      !signedIn && h.reads.session._tag !== "Loading" &&
        h.p.class("muted").children("Signed-in members can write their own articles here. Choose Sign in at the top of the page."),
      h.p.class("archive-count").attr("role", "status").children(
        AsyncResult.match(h.queries.list, {
          onInitial: () => "Finding articles…",
          onFailure: () => "The articles couldn't be loaded right now. Please try again in a moment.",
          onSuccess: ({ value }) =>
            value.total === 0
              ? "No articles here yet."
              : `${value.total} ${value.total === 1 ? "article" : "articles"}`
        })
      ),
      AsyncResult.isSuccess(h.queries.list) && h.queries.list.value.articles.length > 0 &&
        h.ul.class("archive-grid opinion-list").children(h.queries.list.value.articles.map((a) => card(a, null))),
      AsyncResult.isSuccess(h.queries.list) && h.queries.list.value.total > LIST_PAGE && (() => {
        const pages = Math.ceil(h.queries.list.value.total / LIST_PAGE)
        return h.nav.class("archive-pagination").attr("aria-label", "Result pages").children(
          pageButton("Previous", page - 1, page <= 1),
          h.span(`Page ${Math.min(page, pages)} of ${pages}`),
          pageButton("Next", page + 1, page >= pages)
        )
      })()
    )
  }
})

export const OpinionListPage = OpinionListPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(OpinionList.layer, MyOpinions.layer).pipe(Layer.provide(OpinionClient.layer)))
)
