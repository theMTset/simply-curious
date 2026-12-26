// Effect usage check: counts code that steps outside the Effect patterns in
// EFFECT.md, and fails when any count goes up. It runs with the tests
// (scripts/effect-check.test.mjs), so `npm test` gives a pass or a fail.
//
// Rules with a zero baseline are hard rules: one hit fails. Rules that
// existing code already breaks are a ratchet: the count may go down, never
// up. Lower the baseline when you clean code up (`npm run check:effect --
// --update`), never raise it to make a new hit pass; fix the code instead.
//
// Usage: node scripts/effect-check.mjs            report and check
//        node scripts/effect-check.mjs --update   write the current counts
import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join, relative } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const WEB = fileURLToPath(new URL("..", import.meta.url))
const SRC = join(WEB, "src")
export const BASELINE = join(WEB, "scripts", "effect-check.baseline.json")

const server = (file) => file.startsWith("src/server/")
const browser = (file) => !server(file)

// Each rule: where it applies, what it matches, and why it matters.
export const RULES = [
  { id: "run-effect", where: () => true, match: /\bEffect\.run(Promise|Sync|Fork|Callback)\b/g,
    why: "Effects are run by the runtime (the Worker's HttpApi layer, Effect UI Commands), never by hand." },
  { id: "math-random", where: () => true, match: /\bMath\.random\b/g,
    why: "In the UI, randomness is a Command so tests can control it; the server uses crypto.getRandomValues." },
  { id: "server-try-catch", where: server, match: /\btry\s*\{/g,
    why: "Server errors are typed failures: Effect.try / Effect.tryPromise, not try/catch." },
  { id: "server-throw", where: server, match: /\bthrow\b/g,
    why: "Fail with Effect.fail or a Schema.TaggedError instead of throwing." },
  { id: "server-then", where: server, match: /\.then\s*\(/g,
    why: "Chain with Effect.gen / pipe, not Promise .then." },
  { id: "server-raw-fetch", where: server, match: /(?<![.\w])fetch\s*\(/g,
    why: "Outside calls go through Effect.tryPromise with a typed error (or HttpClient)." },
  { id: "browser-try-catch", where: browser, match: /\btry\s*\{/g,
    why: "In the UI, failures belong in Commands and typed results, not try/catch." },
  { id: "browser-then", where: browser, match: /\.then\s*\(/g,
    why: "In the UI, async work is a Command ($.run), not a Promise chain." }
]

const skipped = (file) =>
  file.endsWith(".test.ts") || file.endsWith(".d.ts") || file.startsWith("src/testing/") || file === "src/server/testing.ts"

const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const path = join(dir, entry.name)
  return entry.isDirectory() ? files(path) : entry.name.endsWith(".ts") ? [path] : []
})

// Comments don't count: strip // and /* */ comments before matching.
const code = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1")

export const scan = (root = WEB) => {
  const counts = Object.fromEntries(RULES.map((rule) => [rule.id, 0]))
  const where = Object.fromEntries(RULES.map((rule) => [rule.id, {}]))
  for (const path of files(join(root, "src"))) {
    const file = relative(root, path).split("\\").join("/")
    if (skipped(file)) continue
    const text = code(readFileSync(path, "utf8"))
    for (const rule of RULES) {
      if (!rule.where(file)) continue
      const hits = text.match(rule.match)?.length ?? 0
      if (hits === 0) continue
      counts[rule.id] += hits
      where[rule.id][file] = hits
    }
  }
  return { counts, where }
}

export const readBaseline = () => JSON.parse(readFileSync(BASELINE, "utf8"))

// Rules whose count went above the baseline (a missing baseline entry is 0).
export const regressions = (counts, baseline) =>
  RULES.filter((rule) => counts[rule.id] > (baseline[rule.id] ?? 0))
    .map((rule) => ({ id: rule.id, now: counts[rule.id], allowed: baseline[rule.id] ?? 0, why: rule.why }))

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { counts, where } = scan()
  if (process.argv.includes("--update")) {
    writeFileSync(BASELINE, JSON.stringify(counts, null, 2) + "\n")
    console.log("Baseline written:", counts)
    process.exit(0)
  }
  const baseline = readBaseline()
  for (const rule of RULES) {
    const allowed = baseline[rule.id] ?? 0
    console.log(`${rule.id}: ${counts[rule.id]} (allowed ${allowed})${allowed === 0 ? " [hard rule]" : ""}`)
    for (const [file, hits] of Object.entries(where[rule.id])) console.log(`    ${file}: ${hits}`)
  }
  const bad = regressions(counts, baseline)
  for (const r of bad) console.error(`FAIL ${r.id}: ${r.now} > ${r.allowed}. ${r.why}`)
  process.exit(bad.length === 0 ? 0 : 1)
}
