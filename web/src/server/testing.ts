import { readdirSync, readFileSync } from "node:fs"
import { DatabaseSync } from "node:sqlite"
import { readDecks, seedSql } from "../../scripts/seed-statements.mjs"
import { SESSION_COOKIE } from "#domain/Auth"
import type { Env } from "./Env.ts"
import { randomHex, sha256 } from "./tokens.ts"

// Each call waits a macrotask, as a real D1 round trip would, so concurrent
// requests interleave between queries the way they can in production.
const roundTrip = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

// The schema, then each migration in order, as a local database gets them
// (`wrangler d1 execute --local --file db/schema.sql`, then
// `wrangler d1 migrations apply --local`).
export const schemaSteps = (): ReadonlyArray<{ readonly name: string; readonly sql: string }> => {
  const db = new URL("../../db/", import.meta.url)
  const migrations = new URL("migrations/", db)
  return [
    { name: "schema.sql", sql: readFileSync(new URL("schema.sql", db), "utf8") },
    ...readdirSync(migrations).filter((name) => name.endsWith(".sql")).sort()
      .map((name) => ({ name, sql: readFileSync(new URL(name, migrations), "utf8") }))
  ]
}

// A D1 stand-in over node:sqlite, running the real schema and migrations, for tests.
// With `statements`, it also holds the real decks, loaded by the seed script;
// `seed` is more SQL to run first, such as rows a test needs.
export const makeTestDb = (options?: { readonly statements?: boolean; readonly seed?: string }): D1Database => {
  const sqlite = new DatabaseSync(":memory:")
  for (const step of schemaSteps()) sqlite.exec(step.sql)
  if (options?.statements === true) sqlite.exec(seedSql(readDecks()))
  if (options?.seed !== undefined) sqlite.exec(options.seed)
  const prepare = (sql: string) => {
    const make = (binds: ReadonlyArray<unknown>) => ({
      sql,
      binds,
      bind: (...next: ReadonlyArray<unknown>) => make(next),
      first: async () => {
        await roundTrip()
        return (sqlite.prepare(sql).get(...(binds as Array<never>)) as unknown) ?? null
      },
      all: async () => {
        await roundTrip()
        return { success: true, results: sqlite.prepare(sql).all(...(binds as Array<never>)), meta: {} }
      },
      run: async () => {
        await roundTrip()
        const { changes } = sqlite.prepare(sql).run(...(binds as Array<never>))
        return { success: true, results: [], meta: { changes: Number(changes) } }
      }
    })
    return make([])
  }
  // One round trip, then every statement in a transaction, as D1 runs a batch.
  const batch = async (statements: ReadonlyArray<{ sql: string; binds: ReadonlyArray<unknown> }>) => {
    await roundTrip()
    sqlite.exec("BEGIN")
    try {
      const results = statements.map(({ binds, sql }) => {
        const { changes } = sqlite.prepare(sql).run(...(binds as Array<never>))
        return { success: true, results: [], meta: { changes: Number(changes) } }
      })
      sqlite.exec("COMMIT")
      return results
    } catch (error) {
      sqlite.exec("ROLLBACK")
      throw error
    }
  }
  return { prepare, batch } as unknown as D1Database
}

export interface SentMail { to: string; subject: string; text: string; html: string }

export interface TestEnvOptions {
  readonly contributionDemo?: boolean
  // true: a working sender that records each message in `sent`; "fails":
  // one whose every send rejects, echoing the recipient, as a service might.
  readonly mail?: boolean | "fails"
  readonly origin?: string | null
  readonly testLinks?: boolean
  readonly statements?: boolean
  readonly seed?: string
  readonly envelopeKey?: string | null
  readonly memberKey?: string | null
  // false: everyone who signs in leaves the members' calibration pool
  // (step 9), so a test about topics never draws a member.
  readonly memberPool?: boolean
  // Site admins' addresses (ADMIN_EMAILS); none by default.
  readonly admins?: ReadonlyArray<string>
}

// Defaults to local development: no mail, test links on, a localhost origin.
export const makeTestEnv = (options?: TestEnvOptions): { env: Env["Service"]; sent: Array<SentMail>; db: D1Database } => {
  const sent: Array<SentMail> = []
  const db = makeTestDb({ statements: options?.statements ?? false, ...(options?.seed === undefined ? {} : { seed: options.seed }) })
  const mail = options?.mail === true
    ? { send: async (m: SentMail) => void sent.push(m) }
    : options?.mail === "fails"
    ? { send: async (m: SentMail) => Promise.reject(new Error(`Sender not verified; could not deliver to ${m.to.toUpperCase()}`)) }
    : null
  const origin = options?.origin === undefined ? "http://localhost:5173" : options.origin
  const testLinks = options?.testLinks ?? true
  const envelopeKey = options?.envelopeKey ?? null
  const memberKey = options?.memberKey ?? null
  // Static files come from public/, as the ASSETS binding serves them.
  const publicDir = new URL("../../public/", import.meta.url)
  const readAsset = async (path: string) => {
    if (!path.startsWith("/") || path.includes("..")) return null
    try {
      return JSON.parse(readFileSync(new URL(`.${path}`, publicDir), "utf8")) as unknown
    } catch {
      return null
    }
  }
  const admins = options?.admins ?? []
  return { env: { contributionDemo: options?.contributionDemo === true, db, mail, origin, testLinks, envelopeKey, memberKey, admins, readAsset }, sent, db }
}

// The Worker handlers over a test D1, with helpers for JSON calls from the
// site's own origin and for signing in. For server tests.
export const makeTestApi = async (options?: TestEnvOptions) => {
  const { makeHandler } = await import("./routes.ts")
  const t = makeTestEnv(options)
  const h = makeHandler(t.env)
  const call = (path: string, init: RequestInit = {}) => h.handler(new Request(new URL(path, "http://localhost:8787"), init))
  const send = (method: string, path: string, body: unknown, headers: Record<string, string> = {}) =>
    call(path, {
      method,
      headers: { "content-type": "application/json", origin: t.env.origin ?? "", ...headers },
      body: JSON.stringify(body)
    })
  const signIn = async (email: string): Promise<string> => {
    const { testLink } = await (await send("POST", "/api/auth/request", { email })).json() as { testLink: string }
    const verified = await call("/api/auth/verify", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", origin: t.env.origin ?? "" },
      body: new URLSearchParams({ token: new URL(testLink).searchParams.get("token")! }).toString(),
      redirect: "manual"
    })
    if (options?.memberPool === false) {
      await t.db.prepare(
        `INSERT INTO profiles (user_id, in_pool, keep_navigation_runs, updated_at) SELECT id, 0, 1, '' FROM users WHERE email = ?
         ON CONFLICT (user_id) DO UPDATE SET in_pool = 0`
      ).bind(email.trim().toLowerCase()).run()
    }
    return verified.headers.get("set-cookie")!.split(";")[0]!
  }
  // A signed-in member made straight in D1, for tests that need many
  // (signing in through the API is limited per address). The same as
  // `signIn` otherwise: an ordinary account, no role or approval.
  const quickMember = async (email: string): Promise<string> => {
    const id = randomHex(16)
    const token = randomHex(32)
    await t.db.prepare("INSERT INTO users (id, email, created_at) VALUES (?, ?, ?)").bind(id, email.trim().toLowerCase(), new Date().toISOString()).run()
    await t.db.prepare("INSERT INTO sessions (id_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
      .bind(await sha256(token), id, new Date().toISOString(), new Date(Date.now() + 86400_000).toISOString()).run()
    if (options?.memberPool === false) {
      await t.db.prepare("INSERT INTO profiles (user_id, in_pool, keep_navigation_runs, updated_at) VALUES (?, 0, 1, '')").bind(id).run()
    }
    return `${SESSION_COOKIE}=${token}`
  }
  return { ...t, call, send, signIn, quickMember, dispose: h.dispose }
}
