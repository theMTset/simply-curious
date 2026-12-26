// `npm run serve:local`: the whole site (pages and the Worker API) on
// http://localhost:8787 for graders, a grading tool (AGENTS.md, "Grading
// tools"). LOCAL ONLY: it runs `wrangler dev` with local D1 and never
// --remote, so no Cloudflare account, remote database or real secret is
// touched.
//
// Each run:
// 1. builds dist/ if it's missing (`npm run build`);
// 2. starts a fresh scratch area, web/.wrangler-grade/ (gitignored): the
//    local D1 state goes to .wrangler-grade/state (--keep reuses it);
// 3. applies db/schema.sql and the migrations to that local database, then
//    seeds the practice statements (scripts/seed-statements.mjs) and the
//    clearly fake demo data below;
// 4. writes .wrangler-grade/.dev.vars with local-only vars: AUTH_TEST_LINKS=1,
//    APP_ORIGIN=http://localhost:8787 and throwaway ENVELOPE_KEY and
//    MEMBER_KEY, new random keys every run (never committed, never used
//    anywhere else);
// 5. runs `wrangler dev` on 127.0.0.1:8787 with that env file, until Ctrl-C.
//
// Signing in locally: open http://localhost:8787, choose Sign in and enter
// any address (e.g. grader@example.com). With no mail binding, AUTH_TEST_LINKS
// and a localhost origin and request, the Worker answers with the sign-in
// link instead of emailing it; follow it and press Sign in. Signing in as
// demo-host@example.com makes you the demo thread's moderator. Production is
// unchanged: test links need the flag, a localhost APP_ORIGIN and a request
// that arrived on localhost (src/server/Env.ts, `testLinksAllowed`).
import { spawn, spawnSync } from "node:child_process"
import { randomBytes } from "node:crypto"
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { readDecks, seedSql } from "../seed-statements.mjs"

const WEB = resolve(dirname(fileURLToPath(import.meta.url)), "../..")
const SCRATCH = resolve(WEB, ".wrangler-grade")
const STATE = resolve(SCRATCH, "state")
const PORT = 8787
const ORIGIN = `http://localhost:${PORT}`
const DB = "simply-curious-web"
const keep = process.argv.includes("--keep")

// CI=1: no prompts (wrangler asks before applying migrations otherwise).
// No usage metrics from a grading run.
const ENV = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" }

const run = (cmd, args, options = {}) => {
  const result = spawnSync(cmd, args, { cwd: WEB, stdio: "inherit", env: ENV, ...options })
  if (result.status !== 0) {
    console.error(`serve:local: \`${cmd} ${args.join(" ")}\` failed (${result.status ?? result.signal}).`)
    process.exit(1)
  }
}

// Every wrangler call here is local: --local and the scratch --persist-to.
const wrangler = (...args) => run("npx", ["wrangler", ...args])
const d1File = (file) => wrangler("d1", "execute", DB, "--local", "--persist-to", STATE, "--file", file)

const q = (v) => (v == null ? "NULL" : typeof v === "number" ? String(v) : `'${String(v).replace(/'/g, "''")}'`)
const row = (table, values) =>
  `INSERT OR IGNORE INTO ${table} (${Object.keys(values).join(", ")}) VALUES (${Object.values(values).map(q).join(", ")});`

// Clearly fake demo data, so graders see real pages: three members, a
// conversation with replies, an upcoming event, and finished readings by
// the demo members of three archive topics (their articles and descriptions are
// the site's own static content), so those topics show calibrations.
export const demoSql = (now = new Date()) => {
  const iso = (minutesAgo) => new Date(now.getTime() - minutesAgo * 60_000).toISOString()
  const out = ["-- Demo data for local grading only (scripts/grade/serve-local.mjs). Nothing here is real."]
  const members = [
    { id: "demo-user-host", email: "demo-host@example.com", first_name: "Demo Host", username: "demo_host", bio: "A made-up member for local testing." },
    { id: "demo-user-river", email: "demo-river@example.com", first_name: "Demo River", username: "demo_river", bio: "Also made up." },
    { id: "demo-user-sky", email: "demo-sky@example.com", first_name: "Demo Sky", username: "demo_sky", bio: "Made up as well." }
  ]
  for (const m of members) {
    out.push(row("users", { id: m.id, email: m.email, created_at: iso(60 * 24 * 7) }))
    out.push(row("profiles", { user_id: m.id, first_name: m.first_name, username: m.username, location: "", bio: m.bio, updated_at: iso(60 * 24 * 7), in_pool: 0 }))
  }

  const thread = "demo-thread-1"
  const replies = [
    ["demo-user-river", "I read it as quite high when I tried, but I'd like to hear how others got on. (Demo reply.)"],
    ["demo-user-sky", "Mine came out a little lower. Maybe the wording matters? (Demo reply.)"],
    ["demo-user-host", "Good point. Let's each try it again blind and compare. (Demo reply.)"]
  ]
  out.push(row("threads", {
    id: thread,
    user_id: "demo-user-host",
    title: "Demo: how did your reading of Awe go?",
    body: "This is a demo conversation for local testing. Did anyone else calibrate the Awe article this week?",
    topic: "practice",
    about: "eb87fb92-b21c-46a8-910c-0171e7edd66a",
    state: "open",
    reply_count: replies.length,
    created_at: iso(300),
    last_activity: iso(60),
    access: "open"
  }))
  out.push(row("thread_members", { id: "demo-member-host", thread_id: thread, user_id: "demo-user-host", role: "moderator", added_by: "demo-user-host", created_at: iso(300) }))
  replies.forEach(([user, body], i) => out.push(row("replies", { id: `demo-reply-${i + 1}`, thread_id: thread, user_id: user, body, created_at: iso(240 - i * 90) })))

  const start = Math.floor(now.getTime() / 1000) + 14 * 24 * 3600
  out.push(row("events", {
    id: "demo-event-1",
    title: "Demo meetup: calibrating together",
    description: "A made-up event for local testing. Bring a question to calibrate as a group.",
    type: "Meetup",
    is_virtual: 1,
    starts_at: start,
    ends_at: start + 2 * 3600,
    status: "active",
    created_by: "demo-user-host",
    link: "https://example.com/demo-meetup"
  }))

  // Finished, official readings by the demo members (only signed-in
  // readings count: real calibration needs sign-in), outside any session
  // (so they count as revealed): ranges on the 25-point grid at precision 100.
  const topics = {
    "eb87fb92-b21c-46a8-910c-0171e7edd66a": [[500, 600], [500, 600], [400, 500], [600, 700]], // Awe
    "0b31b8d1-5f49-45f2-9f6a-902e836089e6": [[500, 600], [400, 500], [500, 600]], // Gratitude
    "4aa351c5-e20d-4ac1-a7ab-58df4edbaf7d": [[500, 600], [500, 600], [500, 600], [400, 500], [600, 700]] // Compassion
  }
  let n = 0
  for (const [ref, ranges] of Object.entries(topics)) {
    for (const [lo, hi] of ranges) {
      n++
      out.push(row("readings", {
        id: `demo-reading-${n}`, statement_id: null, user_id: members[n % members.length].id, precision: 100, lo, hi, threshold: lo, above: 1,
        answered: 4, done: 1, created_at: iso(2000 - n * 10), finished_at: iso(1990 - n * 10), session_id: null,
        item_kind: "topic", item_ref: ref, signed_in: 1, practice: 0, blind: 1, envelope_version: "A"
      }))
    }
    out.push(row("item_stats", { item_kind: "topic", item_ref: ref, reading_count: ranges.length, last_read_at: iso(1000) }))
  }
  return out.join("\n") + "\n"
}

const main = async () => {
  if (!existsSync(resolve(WEB, "dist/index.html"))) {
    console.log("serve:local: no dist/, building first.")
    run("npm", ["run", "build"])
  }

  if (!keep) rmSync(SCRATCH, { recursive: true, force: true })
  mkdirSync(STATE, { recursive: true })
  const fresh = !keep || !existsSync(resolve(SCRATCH, "seeded"))
  if (fresh) {
    d1File("db/schema.sql")
    wrangler("d1", "migrations", "apply", DB, "--local", "--persist-to", STATE)
    const statements = resolve(SCRATCH, "statements.sql")
    writeFileSync(statements, seedSql(readDecks()))
    d1File(statements)
    const demo = resolve(SCRATCH, "demo.sql")
    writeFileSync(demo, demoSql())
    d1File(demo)
    writeFileSync(resolve(SCRATCH, "seeded"), new Date().toISOString() + "\n")
  }

  // Throwaway keys, new each run, two different values (the Worker refuses
  // a MEMBER_KEY equal to ENVELOPE_KEY).
  const envFile = resolve(SCRATCH, ".dev.vars")
  writeFileSync(
    envFile,
    [
      "# Local grading only; written by scripts/grade/serve-local.mjs each run.",
      "AUTH_TEST_LINKS=1",
      `APP_ORIGIN=${ORIGIN}`,
      `ENVELOPE_KEY=${randomBytes(32).toString("base64")}`,
      `MEMBER_KEY=${randomBytes(32).toString("base64")}`,
      ""
    ].join("\n"),
    { mode: 0o600 }
  )

  console.log(`\nserve:local: starting ${ORIGIN} (local only). Sign in with any address; the link comes back on the page.\n`)
  // Its own process group, so stopping this script stops npx, wrangler and
  // workerd together, however it's stopped (Ctrl-C, SIGTERM).
  const child = spawn(
    "npx",
    ["wrangler", "dev", "--local", "--ip", "127.0.0.1", "--port", String(PORT), "--persist-to", STATE, "--env-file", envFile, "--show-interactive-dev-session=false"],
    { cwd: WEB, stdio: "inherit", env: ENV, detached: true }
  )
  const stop = () => {
    try {
      process.kill(-child.pid, "SIGTERM")
    } catch {
      // already gone
    }
  }
  process.on("SIGINT", stop)
  process.on("SIGTERM", stop)
  process.on("exit", stop)
  child.on("exit", (code) => process.exit(code ?? 0))
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main()
