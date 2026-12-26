import { Context, Effect } from "effect"
import { isEmail } from "./tokens.ts"

// What the Worker gets from Cloudflare. The entry module (worker.ts) builds the
// handler once per isolate from its bindings, and tests build it with fakes.
export interface Mail {
  send(message: { to: string; subject: string; text: string; html: string }): Promise<unknown>
}

export class Env extends Context.Service<Env, {
  readonly db: D1Database
  readonly contributionDemo?: boolean
  // The sign-in email sender, the one MAIL_PROVIDER names (signInEmail.ts
  // `pickMailer`): Brevo (`brevoSender`, needs the BREVO_API_KEY secret and
  // MAIL_FROM) or Cloudflare (`emailSender`, needs the EMAIL binding and
  // MAIL_FROM). Null while the chosen provider is missing a piece; then
  // sign-in is unavailable outside local development, and never returns a
  // link. BREVO_API_KEY (a secret, for Matt to set; never a var or a
  // committed value) stays inside the sender: it is never logged or
  // returned.
  readonly mail: Mail | null
  // APP_ORIGIN: the site's public origin, e.g. "https://simplycurious.com".
  readonly origin: string | null
  // AUTH_TEST_LINKS: with no mail, return the sign-in link in the response
  // instead of emailing it. Honoured only on localhost (see `testLinksAllowed`).
  readonly testLinks: boolean
  // ENVELOPE_KEY: the secret key that seals items into version B envelopes
  // (calibration/envelope.ts), base64 of 32 random bytes. Null when unset;
  // then only a localhost APP_ORIGIN seals, with the dev key.
  readonly envelopeKey: string | null
  // MEMBER_KEY: the secret key that files member readings under a keyed
  // pseudonym and seals each member's band at rest
  // (calibration/members.ts), base64 of 32 random bytes. Null when unset;
  // then only a localhost APP_ORIGIN uses the dev key, and elsewhere no
  // member is in the pool.
  readonly memberKey: string | null
  // ADMIN_EMAILS (a secret, for Matt to set): the site admins' sign-in
  // addresses, lowercased (`adminEmails`). Admins can remove any event.
  // Kept out of D1 and the repo, and never sent to anyone: a response tells
  // an admin only what they may do (e.g. `canRemove`), never who else is
  // an admin.
  readonly admins: ReadonlyArray<string>
  // Reads one of the site's static files (the ASSETS binding), parsed as
  // JSON, or null when there's no such file. The topic editor's proposals
  // are checked against the original article body this way.
  readonly readAsset: (path: string) => Promise<unknown | null>
}>()("simply-curious/Env") {}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"])

export const isLocalOrigin = (url: string | null): boolean => {
  if (url === null) return false
  try {
    return LOCAL_HOSTS.has(new URL(url).hostname)
  } catch {
    return false
  }
}

// APP_ORIGIN as an origin: "https://simplycurious.com/" (or with a path)
// becomes "https://simplycurious.com", so links are `${origin}/api/...` and
// the Origin-header checks compare like with like. Only https, or http on
// localhost; anything else is null, and sign-in says it isn't available
// rather than build links that can't work or travel in the clear.
export const appOrigin = (value: string | undefined): string | null => {
  if (value === undefined || !URL.canParse(value.trim())) return null
  const url = new URL(value.trim())
  if (url.protocol === "https:" || (url.protocol === "http:" && LOCAL_HOSTS.has(url.hostname))) return url.origin
  return null
}

// ADMIN_EMAILS as addresses: separated by commas, spaces or new lines,
// trimmed and lowercased; anything that isn't a plain address is dropped.
export const adminEmails = (value: string | undefined): ReadonlyArray<string> =>
  (value ?? "").split(/[\s,]+/).map((part) => part.trim().toLowerCase()).filter((part) => part !== "" && isEmail(part))

// Whether the signed-in member is a site admin.
export const isAdmin = (env: Env["Service"], email: string): boolean => env.admins.includes(email.trim().toLowerCase())

// Test links are a development aid: they need the explicit flag, a localhost
// APP_ORIGIN and a request that itself arrived on localhost.
export const testLinksAllowed = (env: Env["Service"], requestUrl: string | null): boolean =>
  env.testLinks && isLocalOrigin(env.origin) && isLocalOrigin(requestUrl)

// D1 calls as Effects. A failing query is a defect: nothing the caller can fix.
export const first = <T>(sql: string, ...binds: ReadonlyArray<unknown>) =>
  Effect.gen(function*() {
    const { db } = yield* Env
    return yield* Effect.promise(() => db.prepare(sql).bind(...binds).first<T>())
  })

// Returns the D1 result, so callers can read `meta.changes`.
export const run = (sql: string, ...binds: ReadonlyArray<unknown>) =>
  Effect.gen(function*() {
    const { db } = yield* Env
    return yield* Effect.promise(() => db.prepare(sql).bind(...binds).run())
  })

// Runs the statements in one transaction (D1's batch): all apply, or none,
// and nothing else runs between them. Returns each statement's result.
export const batch = (statements: ReadonlyArray<{ readonly sql: string; readonly binds: ReadonlyArray<unknown> }>) =>
  Effect.gen(function*() {
    const { db } = yield* Env
    return yield* Effect.promise(() => db.batch(statements.map(({ binds, sql }) => db.prepare(sql).bind(...binds))))
  })

export const all = <T>(sql: string, ...binds: ReadonlyArray<unknown>) =>
  Effect.gen(function*() {
    const { db } = yield* Env
    const { results } = yield* Effect.promise(() => db.prepare(sql).bind(...binds).all<T>())
    return results
  })
