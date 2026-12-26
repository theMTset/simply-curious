// One opinion article: its text (the article format, or a written article
// of the catalog for the two that moved here from Featured), its author by
// public name, and what the viewer may do: edit it (its author), propose an
// edit (anyone else signed in; calibration decides), unpublish it (a site
// admin), start a conversation about it, and comment. An article its
// author chose to calibrate shows its community calibrations, counted only
// from revealed readings like a topic's. Loaded on demand.
import "../archive/Archive.css"
import "./Opinion.css"
import { Layer, Option, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, Head, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import { articleBodyView, ArticleSkeleton, articleSettled } from "#articles/components/ArticleReader"
import { EmotionSources } from "#articles/components/emotionSources"
import { ArticleBody, RetryArticleBody } from "#articles/queries/ArticleBody"
import { ArticleFiles } from "#articles/services/ArticleFiles"
import { ArticleRef, RetryArticleRef } from "#catalog/queries/ArticleRef"
import { CatalogClient } from "#catalog/services/CatalogClient"
import {
  COMMENT_LIMITS,
  commentProblem,
  EDIT_READINGS,
  type EditStatus,
  type OpinionDetail,
  opinionAbout,
  subcategoryLabel
} from "#domain/Opinion"
import { OpinionBody } from "#opinion/components/OpinionBody"
import { OpinionPicture } from "#opinion/components/OpinionPicture"
import { ModerateOpinion, OpinionArticle, PostComment, RemoveComment, WithdrawEdit } from "#opinion/queries/Opinion"
import { OpinionClient } from "#opinion/services/OpinionClient"
import { AppRoute } from "#routes"
import { Session } from "#session/components/Session"
import { calibrationsFallback, calibrationsKey } from "#stats/components/calibrations"
import { LazyCalibrationHistogram } from "#stats/components/LazyCalibrationHistogram"
import { formatDay } from "./OpinionListPage.ts"

type DetailResult = AsyncResult.AsyncResult<OpinionDetail, { readonly _tag: string }>
const isMissing = (result: DetailResult) => Option.exists(AsyncResult.error(result), (e) => e._tag === "OpinionNotFound")

const fileOf = (ref: AsyncResult.AsyncResult<{ readonly asset: string; readonly hash: string }, unknown>) =>
  AsyncResult.isSuccess(ref) ? { asset: ref.value.asset, hash: ref.value.hash } : undefined
const catalogOf = (result: DetailResult) => AsyncResult.isSuccess(result) ? result.value.catalogArticle : null

export const editStatusText: Record<EditStatus, string> = {
  proposed: "Being calibrated",
  accepted: "Accepted by calibration and applied",
  declined: "Not accepted by calibration",
  outdated: "Set aside: the article changed first",
  withdrawn: "Withdrawn"
}

const Busy = UiSchema.TaggedEnum({ Idle: {}, Sending: {}, Failed: { reason: Schema.String } })
const Moderation = UiSchema.TaggedEnum({ Idle: {}, Asking: {}, Sending: {}, Failed: { reason: Schema.String } })

export const OpinionArticleMessage = UiSchema.TaggedEnum({
  ClickedTryAgain: {},
  ClickedTryAgainArticle: {},
  UpdatedComment: { value: Schema.String },
  SubmittedComment: {},
  SucceededComment: {},
  FailedComment: { reason: Schema.String },
  ClickedRemoveComment: { id: Schema.String },
  SucceededRemoveComment: {},
  FailedRemoveComment: { reason: Schema.String },
  ClickedWithdrawEdit: { id: Schema.String },
  SucceededWithdrawEdit: {},
  FailedWithdrawEdit: { reason: Schema.String },
  ClickedUnpublish: {},
  ClickedKeepPublished: {},
  ConfirmedModeration: { removed: Schema.Boolean },
  SucceededModeration: {},
  FailedModeration: { reason: Schema.String }
})

const Unpublish = Html.ref("Opinion.unpublish", "button")
const ConfirmUnpublish = Html.ref("Opinion.confirmUnpublish", "button")
const CommentBox = Html.ref("Opinion.comment", "textarea")
const focus = (ref: typeof Unpublish | typeof ConfirmUnpublish) => HtmlCommand.focus(ref, () => Component.noop)

const trouble = "That didn't go through. Check your connection, then try again."
const reasonOf = (error: { readonly _tag: string; readonly message?: string }) =>
  error.message !== undefined && error._tag !== "OpinionNotFound" ? error.message : trouble

export const OpinionArticlePageNoDeps = Html.component({
  name: "OpinionArticlePage",
  props: Schema.Struct({ id: Schema.String }),
  model: Schema.Struct({ comment: Schema.String, commentStatus: Busy, other: Busy, moderation: Moderation }),
  message: OpinionArticleMessage,
  reads: { session: Session },
  queries: {
    detail: { query: OpinionArticle, args: ({ props }) => ({ params: { id: props.id } }) },
    article: {
      query: ArticleRef,
      args: ({ queries }) => {
        const id = catalogOf(queries.detail)
        return id === null ? undefined : { params: { id } }
      }
    },
    body: { query: ArticleBody, args: ({ queries }) => fileOf(queries.article) }
  }
}).make({
  init: () => ({ comment: "", commentStatus: Busy.Idle(), other: Busy.Idle(), moderation: Moderation.Idle() }),
  update: ($, message) =>
    OpinionArticleMessage.match(message, {
      ClickedTryAgain: () => {
        const id = catalogOf($.queries.detail)
        return id === null ? $.model : $.run(RetryArticleRef.make({ id }).pipe(Command.asNoop))
      },
      ClickedTryAgainArticle: () => {
        const file = fileOf($.queries.article)
        return file === undefined ? $.model : $.run(RetryArticleBody.make(file).pipe(Command.asNoop))
      },
      UpdatedComment: ({ value }) => $.evolve({ comment: value }),
      SubmittedComment: () => {
        if ($.model.commentStatus._tag === "Sending") return $.model
        const problem = commentProblem($.model.comment)
        if (problem !== null) return $.evolve({ commentStatus: Busy.Failed({ reason: problem }) })
        return $.evolve({ commentStatus: Busy.Sending() }).run(
          PostComment.make({ params: { id: $.props.id }, payload: { body: $.model.comment } }).pipe(Command.match({
            onSuccess: () => OpinionArticleMessage.SucceededComment(),
            onFailure: (error) => OpinionArticleMessage.FailedComment({ reason: reasonOf(error) })
          }))
        )
      },
      SucceededComment: () => $.evolve({ comment: "", commentStatus: Busy.Idle() }),
      FailedComment: ({ reason }) => $.evolve({ commentStatus: Busy.Failed({ reason }) }),
      ClickedRemoveComment: ({ id }) =>
        $.model.other._tag === "Sending" ? $.model : $.evolve({ other: Busy.Sending() }).run(
          RemoveComment.make({ params: { id } }).pipe(Command.match({
            onSuccess: () => OpinionArticleMessage.SucceededRemoveComment(),
            onFailure: (error) => OpinionArticleMessage.FailedRemoveComment({ reason: reasonOf(error) })
          }))
        ),
      SucceededRemoveComment: () => $.evolve({ other: Busy.Idle() }),
      FailedRemoveComment: ({ reason }) => $.evolve({ other: Busy.Failed({ reason }) }),
      ClickedWithdrawEdit: ({ id }) =>
        $.model.other._tag === "Sending" ? $.model : $.evolve({ other: Busy.Sending() }).run(
          WithdrawEdit.make({ params: { id } }).pipe(Command.match({
            onSuccess: () => OpinionArticleMessage.SucceededWithdrawEdit(),
            onFailure: (error) => OpinionArticleMessage.FailedWithdrawEdit({ reason: reasonOf(error) })
          }))
        ),
      SucceededWithdrawEdit: () => $.evolve({ other: Busy.Idle() }),
      FailedWithdrawEdit: ({ reason }) => $.evolve({ other: Busy.Failed({ reason }) }),
      ClickedUnpublish: () => $.evolve({ moderation: Moderation.Asking() }).run(focus(ConfirmUnpublish)),
      ClickedKeepPublished: () => $.evolve({ moderation: Moderation.Idle() }).run(focus(Unpublish)),
      ConfirmedModeration: ({ removed }) =>
        $.model.moderation._tag === "Sending" ? $.model : $.evolve({ moderation: Moderation.Sending() }).run(
          ModerateOpinion.make({ params: { id: $.props.id }, payload: { removed } }).pipe(Command.match({
            onSuccess: () => OpinionArticleMessage.SucceededModeration(),
            onFailure: (error) => OpinionArticleMessage.FailedModeration({ reason: reasonOf(error) })
          }))
        ),
      SucceededModeration: () => $.evolve({ moderation: Moderation.Idle() }),
      FailedModeration: ({ reason }) => $.evolve({ moderation: Moderation.Failed({ reason }) })
    }),
  head: ({ queries }) => [
    Head.title(
      AsyncResult.isSuccess(queries.detail)
        ? queries.detail.value.title
        : isMissing(queries.detail)
        ? "Article not found"
        : "Opinion"
    )
  ],
  view: (h, model) => {
    const back = h.nav.attr("aria-label", "Archive").children(
      h.ul.class("archive-links").children(
        h.li(h.a.class("archive-chip").attr("href", AppRoute.Opinion.href({ search: {} })).children("All of Opinion"))
      )
    )
    const signedIn = h.reads.session._tag === "SignedIn"
    return AsyncResult.match(h.queries.detail, {
      onInitial: () => h.section.class("archive archive-reading").children(back, h.p.class("eyebrow").children("Opinion"), ArticleSkeleton(h)),
      onFailure: () =>
        h.section.class("archive archive-reading").children(
          back,
          h.h1(isMissing(h.queries.detail) ? "Article not found" : "Opinion"),
          h.p.attr("role", "alert").children(
            isMissing(h.queries.detail)
              ? "That article isn't published. Every published article is listed under Opinion."
              : "The article couldn't be loaded. Check your connection, then reload."
          )
        ),
      onSuccess: ({ value: a }) => {
        const catalog = a.catalogArticle !== null
        const settled = !catalog || AsyncResult.isFailure(h.queries.article) || articleSettled(h.queries.body)
        const item = { kind: "opinion", ref: a.id }
        const body = catalog
          ? AsyncResult.match(h.queries.article, {
            onInitial: () => ArticleSkeleton(h),
            onFailure: () =>
              h.div.class("article-status").attr("role", "alert").children(
                h.p("The article couldn't be loaded. Check your connection, then try again."),
                h.button.class("archive-button").attr("type", "button")
                  .on("click", OpinionArticleMessage.ClickedTryAgain()).children("Try again")
              ),
            onSuccess: () => articleBodyView(h, h.queries.body, OpinionArticleMessage.ClickedTryAgainArticle())
          })
          : OpinionBody(h, a.body ?? "")
        const threadHref = AppRoute.Threads.href({ search: { about: opinionAbout(a.id), topic: "consciousness", page: 1 } })
        const moderation = model.moderation
        return h.section.class("archive archive-reading").children(
          back,
          h.article.attr("aria-labelledby", "opinion-title").children(
            h.p.class("eyebrow").children(
              h.a.attr("href", AppRoute.OpinionSubcategory.href({ params: { subcategory: a.subcategory }, search: {} }))
                .children(`Opinion · ${subcategoryLabel(a.subcategory)}`)
            ),
            h.h1.id("opinion-title").children(a.title),
            h.p.class("opinion-byline").children(
              "By ",
              a.authorProfile === null
                ? a.author
                : h.a.attr("href", AppRoute.MemberProfile.href({ params: { username: a.authorProfile } })).children(a.author),
              a.publishedAt !== null && ` · ${formatDay(a.publishedAt)}`
            ),
            (a.status !== "published" || a.calibrate) && h.ul.class("opinion-badges").children(
              a.status === "draft" && h.li.class("opinion-badge").children("Draft: only you can see it"),
              a.status === "removed" && h.li.class("opinion-badge").children("Unpublished by a moderator"),
              a.calibrate && h.li.class("opinion-badge").children("Being calibrated")
            ),
            a.picture !== null && OpinionPicture(h, a.picture),
            body,
            catalog && a.catalogArticle === "sc-feature-mapping-emotions" && AsyncResult.isSuccess(h.queries.body) && EmotionSources(h)
          ),
          settled && a.calibrate && a.status === "published" && LazyCalibrationHistogram(h, {
            key: calibrationsKey(item, a.title),
            props: { item, title: a.title },
            fallback: calibrationsFallback(h)
          }),
          settled && h.section.class("opinion-section").attr("aria-labelledby", "opinion-do").children(
            h.h2.id("opinion-do").children(a.mine ? "Your article" : "Take part"),
            h.div.class("opinion-actions").children(
              a.canEdit && h.a.class("button secondary").attr("href", AppRoute.OpinionEdit.href({ params: { id: a.id } }))
                .children("Edit this article"),
              a.canPropose && h.a.class("button secondary").attr("href", AppRoute.OpinionEdit.href({ params: { id: a.id } }))
                .children("Propose an edit"),
              signedIn && a.status === "published" && h.a.class("button secondary").attr("href", threadHref)
                .children("Start a conversation about it")
            ),
            !signedIn && h.p.class("muted").children(
              "Sign in to comment, propose an edit or start a conversation about this article."
            ),
            a.status === "published" && h.p.class("muted").children(
              a.openEdits === 0
                ? "Edits others propose are decided by calibration."
                : `${a.openEdits} proposed ${a.openEdits === 1 ? "edit is" : "edits are"} being calibrated. Calibration decides each one.`
            ),
            a.canModerate && a.status !== "draft" && (
              a.status === "removed"
                ? h.button.class("button secondary").attr("type", "button")
                  .on("click", OpinionArticleMessage.ConfirmedModeration({ removed: false })).children("Publish it again")
                : moderation._tag === "Asking" || moderation._tag === "Sending"
                ? h.div.attr("role", "group").attr("aria-label", "Unpublish this article?").children(
                  h.p("Unpublish this article? It disappears for everyone but its author until you publish it again."),
                  h.div.class("opinion-actions").children(
                    h.button.ref(ConfirmUnpublish).class("button").attr("type", "button")
                      .attr("aria-disabled", moderation._tag === "Sending" ? "true" : undefined)
                      .on("click", OpinionArticleMessage.ConfirmedModeration({ removed: true }))
                      .children(moderation._tag === "Sending" ? "Unpublishing…" : "Yes, unpublish it"),
                    h.button.class("link-button").attr("type", "button")
                      .on("click", OpinionArticleMessage.ClickedKeepPublished()).children("Keep it published")
                  )
                )
                : h.button.ref(Unpublish).class("button secondary").attr("type", "button")
                  .on("click", OpinionArticleMessage.ClickedUnpublish()).children("Unpublish this article")
            ),
            moderation._tag === "Failed" && h.p.attr("role", "alert").children(moderation.reason),
            a.myEdits.length > 0 && h.div.children(
              h.h3("Your proposed edits"),
              h.ul.class("opinion-edits").children(
                a.myEdits.map((edit) =>
                  h.li.key(edit.id).children(
                    `“${edit.title}”, ${formatDay(edit.createdAt)}: ${editStatusText[edit.status]}`,
                    edit.status === "proposed" && ` (${Math.min(edit.readings, EDIT_READINGS)} of ${EDIT_READINGS} readings). `,
                    edit.status === "proposed" && h.button.class("link-button").attr("type", "button")
                      .on("click", OpinionArticleMessage.ClickedWithdrawEdit({ id: edit.id })).children("Withdraw it")
                  )
                )
              )
            )
          ),
          settled && a.status === "published" && h.section.class("opinion-section").attr("aria-labelledby", "opinion-comments").children(
            h.h2.id("opinion-comments").children("Comments"),
            a.comments.length === 0
              ? h.p.class("muted").children("No comments yet.")
              : h.ul.class("opinion-comments").children(
                a.comments.map((c) =>
                  h.li.key(c.id).class("opinion-comment").children(
                    h.p.class("opinion-comment-meta").children(
                      c.authorProfile === null
                        ? c.author
                        : h.a.attr("href", AppRoute.MemberProfile.href({ params: { username: c.authorProfile } })).children(c.author),
                      ` · ${formatDay(c.createdAt)}`
                    ),
                    h.p.class("opinion-comment-body").children(c.body),
                    c.canRemove && h.button.class("link-button").attr("type", "button")
                      .attr("aria-label", c.mine ? "Remove your comment" : `Remove the comment by ${c.author}`)
                      .on("click", OpinionArticleMessage.ClickedRemoveComment({ id: c.id })).children("Remove")
                  )
                )
              ),
            model.other._tag === "Failed" && h.p.attr("role", "alert").children(model.other.reason),
            a.canComment && h.form.class("opinion-form").attr("novalidate", "").attr("aria-label", "Add a comment")
              .on("submit", OpinionArticleMessage.SubmittedComment()).children(
                h.div.class("opinion-field").children(
                  h.label.attr("for", "opinion-comment").children("Your comment"),
                  h.p.class("opinion-hint").id("opinion-comment-hint").children(
                    `Shown with your public name. Up to ${COMMENT_LIMITS.max.toLocaleString("en-US")} characters.`
                  ),
                  h.textarea.ref(CommentBox).id("opinion-comment").class("opinion-comment-box").attrs({
                    rows: "4",
                    maxlength: String(COMMENT_LIMITS.max),
                    "aria-describedby": "opinion-comment-hint"
                  }).value(model.comment).on("input", ({ value }) => OpinionArticleMessage.UpdatedComment({ value }))
                ),
                model.commentStatus._tag === "Failed" && h.p.class("opinion-error").attr("role", "alert").children(model.commentStatus.reason),
                h.div(
                  h.button.class("button").attr("type", "submit")
                    .attr("aria-disabled", model.commentStatus._tag === "Sending" ? "true" : undefined)
                    .children(model.commentStatus._tag === "Sending" ? "Posting…" : "Post comment")
                )
              )
          )
        )
      }
    })
  }
})

export const OpinionArticlePage = OpinionArticlePageNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(
      Layer.mergeAll(OpinionArticle.layer, PostComment.layer, RemoveComment.layer, WithdrawEdit.layer, ModerateOpinion.layer)
        .pipe(Layer.provide(OpinionClient.layer)),
      Layer.mergeAll(ArticleRef.layer, RetryArticleRef.layer).pipe(Layer.provide(CatalogClient.layer)),
      Layer.mergeAll(ArticleBody.layer, RetryArticleBody.layer).pipe(Layer.provide(ArticleFiles.layer))
    )
  )
)
