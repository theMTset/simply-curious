// How a page shows an article body it loads (the ArticleBody query): a
// skeleton of the article's shape while it loads, an alert with a way to try
// again if it fails, then the article. The page owns the query, so it knows
// when the article has settled and can hold back what sits below it (links,
// stats) until then: nothing below the article moves when it arrives.
import "./Article.css"
import { AsyncResult } from "effect/reactivity"
import type { Html } from "effect/ui/html"
import type { Article } from "#domain/Article"
import type { ArticleUnavailable } from "../services/ArticleFiles.ts"
import { ArticleView } from "./articleViews.ts"

export type ArticleBodyResult = AsyncResult.AsyncResult<Article, ArticleUnavailable>

export const LOADING_ARTICLE = "Loading the article…"

// Paragraph-shaped grey lines, taller than most screens, so the page below
// (and the footer) stays out of view until the article is in. The words are
// for screen readers; the lines are hidden from them.
export const ArticleSkeleton = <M>(h: Html.H<M>) =>
  h.div.class("article-skeleton").attr("role", "status").attr("aria-busy", "true").children(
    h.span.class("visually-hidden").children(LOADING_ARTICLE),
    h.div.class("article-skeleton-lines").attr("aria-hidden", "true").children(
      Array.from({ length: 4 }, (_, block) =>
        h.div.key(String(block)).class("article-skeleton-block").children(
          Array.from({ length: 5 }, (_, line) => h.span.key(String(line)).class("skeleton-line"))
        ))
    )
  )

// Whether the article is in, or has failed: either way the rest of the page
// can show. A retry after a failure counts as settled, so nothing hides again.
export const articleSettled = (result: ArticleBodyResult) => !AsyncResult.isInitial(result)

export const articleBodyView = <M>(h: Html.H<M>, result: ArticleBodyResult, tryAgain: M) =>
  AsyncResult.match(result, {
    onInitial: () => ArticleSkeleton(h),
    onFailure: ({ waiting }) =>
      h.div.class("article-status").attr("role", "alert").children(
        h.p(waiting ? "Trying again…" : "The article couldn't be loaded. Check your connection, then try again."),
        h.button.class("archive-button").attr("type", "button").on("click", tryAgain).children("Try again")
      ),
    onSuccess: ({ value }) => ArticleView(h, value)
  })
