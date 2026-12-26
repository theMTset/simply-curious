// The Opinion category (Matt, 2026-12-18; domain/Opinion.ts). Anyone reads
// published articles and their comments. A signed-in member writes
// articles (drafts stay theirs alone), edits their own directly, proposes
// edits of others' (decided by calibration: calibration/opinions.ts),
// comments, and removes their own comments. A site admin edits the site's
// own writings (author_id NULL: Matt's), unpublishes any article, puts it
// back, and removes any comment. Authors and commenters are shown only by
// their public name (PUBLIC_NAME); user ids never leave the Worker, and no
// response carries any level. Who is an admin is never sent: `canModerate`
// tells only the viewer what they may do.
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "#domain/Api"
import { CurrentUser, Forbidden } from "#domain/Auth"
import {
  commentProblem,
  COMMENTS_PER_HOUR,
  COMMENTS_SHOWN,
  EDITS_PER_HOUR,
  InvalidComment,
  InvalidOpinion,
  isOpinionSubcategory,
  LIST_PAGE,
  MAX_DRAFTS,
  MAX_OPEN_EDITS,
  normalizeBody,
  NotYourOpinion,
  OpinionNotFound,
  opinionProblems,
  OPINIONS_PER_HOUR,
  type OpinionStatus,
  TooManyOpinions
} from "#domain/Opinion"
import { excerptOf } from "#domain/opinionText"
import { fromOwnOrigin, optionalUser } from "./Auth.ts"
import { editReadings, settleEdits } from "./calibration/opinions.ts"
import { findArticle } from "./catalog/articles.ts"
import { all, batch, Env, first, isAdmin, run } from "./Env.ts"
import { PUBLIC_NAME, PUBLIC_USERNAME } from "./publicName.ts"
import { randomHex } from "./tokens.ts"

interface ArticleRow {
  readonly id: string
  readonly author_id: string | null
  readonly title: string
  readonly subcategory: string
  readonly body: string | null
  readonly catalog_article: string | null
  readonly image: string | null
  readonly image_alt: string | null
  readonly status: OpinionStatus
  readonly calibrate: number
  readonly created_at: string
  readonly updated_at: string
  readonly published_at: string | null
  readonly author: string
  readonly authorProfile: string | null
}

// The site's own writings show their author_name; a member's, their
// public name.
const AUTHOR = `CASE WHEN a.author_id IS NULL THEN COALESCE(a.author_name, 'Simply Curious') ELSE ${PUBLIC_NAME} END AS author,
  CASE WHEN a.author_id IS NULL THEN NULL ELSE ${PUBLIC_USERNAME} END AS authorProfile`
const SELECT = `SELECT a.id, a.author_id, a.title, a.subcategory, a.body, a.catalog_article, a.image, a.image_alt,
  a.status, a.calibrate,
  a.created_at, a.updated_at, a.published_at, ${AUTHOR}
  FROM opinion_articles a LEFT JOIN profiles p ON p.user_id = a.author_id`

const HOUR_MS = 3_600_000
const now = () => new Date().toISOString()
const hourAgo = () => new Date(Date.now() - HOUR_MS).toISOString()

const excerpt = (row: Pick<ArticleRow, "body" | "catalog_article">) =>
  row.body !== null ? excerptOf(row.body) : findArticle(row.catalog_article ?? "")?.summary ?? ""

const summary = (row: ArticleRow) => ({
  id: row.id,
  title: row.title,
  subcategory: row.subcategory,
  author: row.author,
  authorProfile: row.authorProfile,
  publishedAt: row.published_at,
  calibrate: row.calibrate === 1,
  excerpt: excerpt(row)
})

const onlyFromSite = new Forbidden({ message: "Changes must come from the Simply Curious site." })
const notFound = (id: string) => new OpinionNotFound({ id })

const articleById = (id: string) => first<ArticleRow>(`${SELECT} WHERE a.id = ?`, id)

// Whether the user may edit the article directly: they wrote it, or it is
// one of the site's own writings and they are a site admin.
const owns = (row: Pick<ArticleRow, "author_id">, userId: string, admin: boolean) =>
  row.author_id === null ? admin : row.author_id === userId

const invalid = (problems: ReadonlyArray<{ readonly field: "title" | "subcategory" | "body"; readonly message: string }>) =>
  new InvalidOpinion({ message: problems[0]!.message, problems: [...problems] })

export const OpinionHandlers = HttpApiBuilder.group(
  Api,
  "opinion",
  Effect.fn(function*(handlers) {
    const env = yield* Env
    const provide = Effect.provideService(Env, env)
    return handlers
      .handle("list", ({ query }) =>
        Effect.gen(function*() {
          const sub = query.subcategory ?? ""
          if (sub !== "" && !isOpinionSubcategory(sub)) return { articles: [], total: 0, nextOffset: null }
          const offset = /^\d{1,6}$/.test(query.offset ?? "0") ? Number(query.offset ?? "0") : 0
          const where = `a.status = 'published'${sub === "" ? "" : " AND a.subcategory = ?"}`
          const binds = sub === "" ? [] : [sub]
          const total = (yield* first<{ n: number }>(`SELECT COUNT(*) AS n FROM opinion_articles a WHERE ${where}`, ...binds))?.n ?? 0
          const rows = yield* all<ArticleRow>(
            `${SELECT} WHERE ${where} ORDER BY a.published_at DESC, a.id LIMIT ? OFFSET ?`,
            ...binds,
            LIST_PAGE,
            offset
          )
          return {
            articles: rows.map(summary),
            total,
            nextOffset: offset + LIST_PAGE < total ? offset + LIST_PAGE : null
          }
        }).pipe(provide))
      .handle("mine", () =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          const admin = isAdmin(env, user.email)
          const rows = yield* all<ArticleRow>(
            `${SELECT} WHERE a.author_id = ? OR (a.author_id IS NULL AND ?) ORDER BY a.updated_at DESC, a.id`,
            user.id,
            admin ? 1 : 0
          )
          return { articles: rows.map((row) => ({ ...summary(row), status: row.status, updatedAt: row.updated_at })) }
        }).pipe(provide))
      .handle("get", ({ params }) =>
        Effect.gen(function*() {
          yield* settleEdits(params.id)
          const row = yield* articleById(params.id)
          if (row === null) return yield* notFound(params.id)
          const user = yield* optionalUser
          const admin = user !== null && isAdmin(env, user.email)
          const mine = user !== null && owns(row, user.id, admin)
          // A draft or an unpublished article reads as missing to anyone
          // but its author and the site admins.
          if (row.status !== "published" && !mine && !admin) return yield* notFound(params.id)
          const published = row.status === "published"
          const openEdits = (yield* first<{ n: number }>(
            "SELECT COUNT(*) AS n FROM opinion_edits WHERE article_id = ? AND status = 'proposed'",
            row.id
          ))?.n ?? 0
          const edits = user === null ? [] : yield* all<{
            id: string
            title: string
            body: string
            status: "proposed" | "accepted" | "declined" | "outdated" | "withdrawn"
            created_at: string
          }>(
            "SELECT id, title, body, status, created_at FROM opinion_edits WHERE article_id = ? AND user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 20",
            row.id,
            user.id
          )
          const counts = yield* editReadings(edits.map((e) => e.id))
          const comments = !published ? [] : yield* all<{
            id: string
            author: string
            authorProfile: string | null
            body: string
            created_at: string
            mine: number
          }>(
            `SELECT c.id, ${PUBLIC_NAME} AS author, ${PUBLIC_USERNAME} AS authorProfile, c.body, c.created_at,
                    CASE WHEN c.user_id = ? THEN 1 ELSE 0 END AS mine
             FROM opinion_comments c LEFT JOIN profiles p ON p.user_id = c.user_id
             WHERE c.article_id = ? AND c.removed_at IS NULL ORDER BY c.created_at, c.rowid LIMIT ?`,
            user?.id ?? null,
            row.id,
            COMMENTS_SHOWN
          )
          return {
            ...summary(row),
            status: row.status,
            updatedAt: row.updated_at,
            body: row.body,
            catalogArticle: row.catalog_article,
            picture: row.image === null ? null : { src: row.image, alt: row.image_alt ?? "" },
            mine,
            canEdit: mine,
            canPropose: user !== null && !mine && published && row.body !== null,
            canModerate: admin,
            openEdits,
            myEdits: edits.map((e) => ({
              id: e.id,
              title: e.title,
              body: e.body,
              status: e.status,
              createdAt: e.created_at,
              readings: counts.get(e.id)?.length ?? 0
            })),
            comments: comments.map((c) => ({
              id: c.id,
              author: c.author,
              authorProfile: c.authorProfile,
              body: c.body,
              createdAt: c.created_at,
              mine: c.mine === 1,
              canRemove: c.mine === 1 || admin
            })),
            canComment: user !== null && published
          }
        }).pipe(provide))
      .handle("create", ({ payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* onlyFromSite
          const user = yield* CurrentUser
          const problems = opinionProblems(payload)
          if (problems.length > 0) return yield* invalid(problems)
          const id = randomHex(12)
          const at = now()
          // Both limits are checked in the insert itself, so requests at
          // once can't pass them together.
          const added = yield* run(
            `INSERT INTO opinion_articles (id, author_id, subcategory, title, body, status, calibrate, created_at, updated_at, published_at)
             SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
             WHERE (SELECT COUNT(*) FROM opinion_articles WHERE author_id = ? AND created_at > ?) < ?
               AND (SELECT COUNT(*) FROM opinion_articles WHERE author_id = ? AND status = 'draft') < ?`,
            id,
            user.id,
            payload.subcategory,
            payload.title.trim(),
            normalizeBody(payload.body),
            payload.publish ? "published" : "draft",
            payload.calibrate ? 1 : 0,
            at,
            at,
            payload.publish ? at : null,
            user.id,
            hourAgo(),
            OPINIONS_PER_HOUR,
            user.id,
            payload.publish ? MAX_DRAFTS + 1 : MAX_DRAFTS
          )
          if (added.meta.changes !== 1) {
            return yield* new TooManyOpinions({
              message:
                `You can start ${OPINIONS_PER_HOUR} articles an hour and keep ${MAX_DRAFTS} drafts. Try again later, or finish a draft first.`
            })
          }
          return { id }
        }).pipe(provide))
      .handle("update", ({ params, payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* onlyFromSite
          const user = yield* CurrentUser
          const row = yield* articleById(params.id)
          const admin = isAdmin(env, user.email)
          if (row === null || (row.status !== "published" && !owns(row, user.id, admin))) return yield* notFound(params.id)
          if (!owns(row, user.id, admin)) {
            return yield* new NotYourOpinion({ message: "Only its author edits this article. You can propose an edit instead." })
          }
          const withBody = row.catalog_article === null
          const problems = opinionProblems(payload, withBody)
          if (problems.length > 0) return yield* invalid(problems)
          const title = payload.title.trim()
          const body = withBody ? normalizeBody(payload.body) : null
          // An unpublished (removed) article stays so: only a site admin
          // puts it back (moderate).
          const status: OpinionStatus = row.status === "removed" ? "removed" : payload.publish ? "published" : "draft"
          if (status === "draft" && row.status !== "draft") {
            const drafts = (yield* first<{ n: number }>(
              "SELECT COUNT(*) AS n FROM opinion_articles WHERE author_id IS ? AND status = 'draft'",
              row.author_id
            ))?.n ?? 0
            if (row.author_id !== null && drafts >= MAX_DRAFTS) {
              return yield* new TooManyOpinions({ message: `You can keep ${MAX_DRAFTS} drafts. Publish or finish one first.` })
            }
          }
          const changedText = title !== row.title || (withBody && body !== row.body)
          const at = now()
          const updated = yield* run(
            `UPDATE opinion_articles SET title = ?, subcategory = ?, body = COALESCE(?, body), calibrate = ?, status = ?,
               updated_at = CASE WHEN ? THEN ? ELSE updated_at END,
               published_at = CASE WHEN ? = 'published' THEN COALESCE(published_at, ?) ELSE published_at END
             WHERE id = ? AND updated_at = ? AND status = ?`,
            title,
            payload.subcategory,
            body,
            payload.calibrate ? 1 : 0,
            status,
            changedText || status !== row.status ? 1 : 0,
            at,
            status,
            at,
            row.id,
            row.updated_at,
            row.status
          )
          if (updated.meta.changes !== 1) {
            return yield* new TooManyOpinions({ message: "The article changed while you were editing it. Reload it, then try again." })
          }
          // Proposals were made against the old text: once the author
          // changes it, they no longer apply.
          if (changedText) {
            yield* run(
              "UPDATE opinion_edits SET status = 'outdated', decided_at = ? WHERE article_id = ? AND status = 'proposed'",
              at,
              row.id
            )
          }
          return { id: row.id }
        }).pipe(provide))
      .handle("moderate", ({ params, payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* onlyFromSite
          const user = yield* CurrentUser
          const row = yield* first<{ status: OpinionStatus }>("SELECT status FROM opinion_articles WHERE id = ?", params.id)
          const admin = isAdmin(env, user.email)
          if (row === null || (row.status !== "published" && !admin)) return yield* notFound(params.id)
          if (!admin) return yield* new NotYourOpinion({ message: "Only the site's moderators can unpublish an article." })
          const at = now()
          if (payload.removed) {
            yield* run(
              "UPDATE opinion_articles SET status = 'removed', removed_at = ? WHERE id = ? AND status = 'published'",
              at,
              params.id
            )
          } else {
            yield* run(
              `UPDATE opinion_articles SET status = 'published', removed_at = NULL, published_at = COALESCE(published_at, ?)
               WHERE id = ? AND status = 'removed'`,
              at,
              params.id
            )
          }
          return {}
        }).pipe(provide))
      .handle("propose", ({ params, payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* onlyFromSite
          const user = yield* CurrentUser
          const row = yield* articleById(params.id)
          if (row === null || row.status !== "published") return yield* notFound(params.id)
          const admin = isAdmin(env, user.email)
          if (owns(row, user.id, admin)) {
            return yield* new NotYourOpinion({ message: "This is your article: edit it directly." })
          }
          if (row.body === null) {
            return yield* new NotYourOpinion({ message: "This article can't take proposed edits yet." })
          }
          const problems = opinionProblems(payload, true)
          if (problems.length > 0) return yield* invalid(problems)
          const title = payload.title.trim()
          const body = normalizeBody(payload.body)
          if (title === row.title && body === row.body) {
            return yield* invalid([{ field: "body", message: "Change something before proposing the edit." }])
          }
          const at = now()
          // Only retire the old proposal if its replacement was accepted.
          // D1 executes both statements in a single transaction.
          const id = randomHex(12)
          const [added] = yield* batch([
            {
              sql: `INSERT INTO opinion_edits (id, article_id, user_id, title, body, base_updated_at, status, created_at)
                    SELECT ?, ?, ?, ?, ?, ?, 'proposed', ?
                    WHERE (SELECT COUNT(*) FROM opinion_edits WHERE user_id = ? AND created_at > ?) < ?
                      AND (SELECT COUNT(*) FROM opinion_edits
                           WHERE user_id = ? AND article_id <> ? AND status = 'proposed') < ?`,
              binds: [id, row.id, user.id, title, body, row.updated_at, at,
                user.id, hourAgo(), EDITS_PER_HOUR, user.id, row.id, MAX_OPEN_EDITS]
            },
            {
              sql: `UPDATE opinion_edits SET status = 'withdrawn', decided_at = ?
                    WHERE changes() = 1 AND article_id = ? AND user_id = ? AND status = 'proposed' AND id <> ?`,
              binds: [at, row.id, user.id, id]
            }
          ])
          if (added?.meta.changes !== 1) {
            return yield* new TooManyOpinions({
              message:
                `You can propose ${EDITS_PER_HOUR} edits an hour, with ${MAX_OPEN_EDITS} being calibrated at once. Try again once one is decided.`
            })
          }
          return { id }
        }).pipe(provide))
      .handle("withdraw", ({ params }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* onlyFromSite
          const user = yield* CurrentUser
          const done = yield* run(
            "UPDATE opinion_edits SET status = 'withdrawn', decided_at = ? WHERE id = ? AND user_id = ? AND status = 'proposed'",
            now(),
            params.id,
            user.id
          )
          if (done.meta.changes !== 1) return yield* notFound(params.id)
          return {}
        }).pipe(provide))
      .handle("comment", ({ params, payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* onlyFromSite
          const user = yield* CurrentUser
          const row = yield* first<{ status: string }>("SELECT status FROM opinion_articles WHERE id = ?", params.id)
          if (row === null || row.status !== "published") return yield* notFound(params.id)
          const problem = commentProblem(payload.body)
          if (problem !== null) return yield* new InvalidComment({ message: problem })
          const id = randomHex(12)
          const added = yield* run(
            `INSERT INTO opinion_comments (id, article_id, user_id, body, created_at)
             SELECT ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM opinion_comments WHERE user_id = ? AND created_at > ?) < ?`,
            id,
            params.id,
            user.id,
            normalizeBody(payload.body),
            now(),
            user.id,
            hourAgo(),
            COMMENTS_PER_HOUR
          )
          if (added.meta.changes !== 1) {
            return yield* new TooManyOpinions({ message: `You can post ${COMMENTS_PER_HOUR} comments an hour. Try again later.` })
          }
          return { id }
        }).pipe(provide))
      .handle("removeComment", ({ params }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* onlyFromSite
          const user = yield* CurrentUser
          const row = yield* first<{ user_id: string }>(
            "SELECT user_id FROM opinion_comments WHERE id = ? AND removed_at IS NULL",
            params.id
          )
          if (row === null) return yield* notFound(params.id)
          const admin = isAdmin(env, user.email)
          if (row.user_id !== user.id && !admin) {
            return yield* new NotYourOpinion({ message: "Only its writer or the site's moderators can remove a comment." })
          }
          yield* run("UPDATE opinion_comments SET removed_at = ? WHERE id = ? AND removed_at IS NULL", now(), params.id)
          return {}
        }).pipe(provide))
  })
)
