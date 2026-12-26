import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "#domain/Api"
import { CurrentUser, Forbidden } from "#domain/Auth"
import {
  type Attempt,
  ContributionError,
  type Item,
  ITEMS_PER_HOUR,
  LOOKUPS_PER_HOUR,
  pullNumber,
  repo,
  TooManyContributions
} from "#domain/Contributions"
import { fromOwnOrigin } from "./Auth.ts"
import { all, batch, Env, first, isLocalOrigin, run } from "./Env.ts"
import { randomHex } from "./tokens.ts"

const invalid = (message: string) => new ContributionError({ message })
const hourAgo = () => new Date(Date.now() - 3_600_000).toISOString()
const tooMany = new TooManyContributions({ message: "That’s a lot for one hour. Please try again later." })
const fields = "SELECT id, kind, title, description, checks FROM contribution_items"
const find = (id: string) => Effect.gen(function*() {
  const item = yield* first<Item>(fields + " WHERE id=?", id)
  if (!item) return yield* invalid("That entry couldn't be found.")
  return item
})
const writer = Effect.gen(function*() {
  if (!(yield* fromOwnOrigin)) return yield* new Forbidden({ message: "Please post from Simply Curious." })
  return (yield* CurrentUser).id
})

// Read public metadata only. Never follow a URL supplied by a visitor.
const inspect = (number: number) => Effect.tryPromise({
  try: async () => {
    const response = await fetch("https://api.github.com/repos/" + repo + "/pulls/" + number, {
      headers: { "User-Agent": "Simply-Curious", Accept: "application/vnd.github+json" },
      redirect: "error", signal: AbortSignal.timeout(8000)
    })
    if (!response.ok) throw Error()
    const pr = await response.json() as {
      number: number; base: { ref: string; repo: { full_name: string } }
      head: { sha: string }; merged: boolean; state: string
    }
    if (pr.number !== number || pr.base.repo.full_name !== repo || pr.base.ref !== "effect-ui-port" ||
      !/^[a-f0-9]{40}$/.test(pr.head.sha) || typeof pr.merged !== "boolean" ||
      !["open", "closed"].includes(pr.state)) throw Error()
    return { revision: pr.head.sha, state: pr.merged ? "Merged" : pr.state === "closed" ? "Closed without merging" : "Open" }
  },
  catch: () => invalid("GitHub couldn’t confirm this public request against effect-ui-port. Check the link and repository access.")
})

export const ContributionsHandlers = HttpApiBuilder.group(Api, "contributions", Effect.fn(function*(handlers) {
  const env = yield* Env
  const provide = Effect.provideService(Env, env)
  const demo = isLocalOrigin(env.origin) && env.contributionDemo === true
  return handlers
    .handle("board", () => Effect.gen(function*() {
      return { items: yield* all<Item>(fields + " ORDER BY rowid DESC"), demo }
    }).pipe(provide))
    .handle("item", ({ params }) => Effect.gen(function*() {
      const item = yield* find(params.id)
      const rows = yield* all<Omit<Attempt, "current"> & { current: number }>(
        `SELECT a.number,r.revision,r.revision=a.revision AS current,a.state,a.observed,
          r.tests,r.preview,r.decision,r.released,r.advisory
         FROM contribution_attempts a JOIN contribution_revisions r USING(repo,number)
         WHERE a.item=? AND a.repo=? ORDER BY a.number DESC,current DESC,r.rowid DESC`, item.id, repo)
      return { item, demo, attempts: rows.map(row => ({ ...row, current: row.current === 1 })) }
    }).pipe(provide))
    .handle("create", ({ payload }) => Effect.gen(function*() {
      const author = yield* writer
      const { submission, kind } = payload
      const title = payload.title.trim(), description = payload.description.trim(), checks = payload.checks.trim()
      if (!title || !description || !checks || title.length > 100 || description.length > 2000 ||
        checks.length > 1000 || !/^[a-f0-9-]{32,36}$/.test(submission)) {
        return yield* invalid("Include a title, description and a way to check the result within the length limits.")
      }
      // The limit is counted in the insert itself, so requests at once can't
      // pass it together. A retry of an entry already saved is still answered.
      const added = yield* run(`INSERT INTO contribution_items(id,author,submission,kind,title,description,checks,created_at)
          SELECT ?,?,?,?,?,?,?,?
          WHERE (SELECT COUNT(*) FROM contribution_items WHERE author=? AND created_at>?) < ?
          ON CONFLICT(author,submission) DO NOTHING`,
        randomHex(16), author, submission, kind, title, description, checks, new Date().toISOString(),
        author, hourAgo(), ITEMS_PER_HOUR)
      const item = yield* first<Item>(fields + " WHERE author=? AND submission=?", author, submission)
      if (!item && added.meta.changes !== 1) return yield* tooMany
      if (!item || item.kind !== kind || item.title !== title || item.description !== description || item.checks !== checks)
        return yield* invalid("This form was already submitted. Reload to start another entry.")
      return { id: item.id }
    }).pipe(provide))
    .handle("link", ({ params, payload }) => Effect.gen(function*() {
      const user = yield* writer
      const number = pullNumber(payload.url)
      if (!number) return yield* invalid("Paste a Simply Curious pull request link ending in /pull/ and its number.")
      yield* find(params.id)
      // Each link is a GitHub API call: count it before making it, in the
      // insert itself, so requests at once can't pass the limit together.
      const since = hourAgo()
      const observed = new Date().toISOString()
      const [, counted] = yield* batch([
        { sql: "DELETE FROM contribution_lookups WHERE at<=?", binds: [since] },
        { sql: `INSERT INTO contribution_lookups(user_id,at) SELECT ?,?
            WHERE (SELECT COUNT(*) FROM contribution_lookups WHERE user_id=? AND at>?) < ?`,
          binds: [user, observed, user, since, LOOKUPS_PER_HOUR] }
      ])
      if (counted?.meta.changes !== 1) return yield* tooMany
      const { revision, state } = yield* inspect(number)
      yield* batch([
        { sql: `INSERT INTO contribution_attempts VALUES(?,?,?,?,?,?)
            ON CONFLICT(repo,number) DO UPDATE SET revision=excluded.revision,state=excluded.state,observed=excluded.observed
            WHERE item=excluded.item AND observed<=excluded.observed`,
          binds: [repo, number, params.id, revision, state, observed] },
        { sql: `INSERT OR IGNORE INTO contribution_revisions(repo,number,revision)
            SELECT repo,number,? FROM contribution_attempts WHERE repo=? AND number=? AND item=?`,
          binds: [revision, repo, number, params.id] }
      ])
      if (! (yield* first("SELECT 1 FROM contribution_attempts WHERE repo=? AND number=? AND item=?", repo, number, params.id)))
        return yield* invalid("That request already belongs to another entry.")
      return {}
    }).pipe(provide))
}))
