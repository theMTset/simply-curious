// `npm run lighthouse`: Lighthouse on Home and one article page of the local
// site, a grading tool (AGENTS.md, "Grading tools"). Start the site first
// with `npm run serve:local` (another terminal). Simulated mobile (the
// Lighthouse default), headless Chromium from /opt/pw-browsers/chromium
// (CHROME_PATH overrides it). Prints the performance, accessibility,
// best-practices and SEO scores and every failing accessibility audit, and
// writes each page's full report to reports/lighthouse/<page>.json
// (gitignored).
//   npm run lighthouse                      # http://localhost:8787
//   npm run lighthouse -- --url http://localhost:4173
// Exit code is 0 whatever the scores (no gate yet); 1 if a page can't load.
import { spawn } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import lighthouse from "lighthouse"

const WEB = resolve(dirname(fileURLToPath(import.meta.url)), "../..")
const OUT = resolve(WEB, "reports/lighthouse")
const CHROME = process.env.CHROME_PATH ?? "/opt/pw-browsers/chromium"
const urlArg = process.argv.indexOf("--url")
const BASE = (urlArg > -1 ? process.argv[urlArg + 1] : process.env.GRADE_URL ?? "http://localhost:8787").replace(/\/$/, "")

// Home, and the Awe article (a topic with an article, seeded with readings
// by serve:local).
const PAGES = [
  { name: "home", path: "/" },
  { name: "article", path: "/archive/page/eb87fb92-b21c-46a8-910c-0171e7edd66a" }
]
const CATEGORIES = ["performance", "accessibility", "best-practices", "seo"]

const launchChrome = () =>
  new Promise((resolveLaunch, reject) => {
    const profile = mkdtempSync(join(tmpdir(), "sc-lighthouse-"))
    const chrome = spawn(CHROME, [
      "--headless=new",
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-component-update",
      "--disable-background-networking",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "about:blank"
    ], { stdio: ["ignore", "ignore", "pipe"] })
    let err = ""
    chrome.stderr.on("data", (chunk) => {
      err += chunk
      const match = /DevTools listening on ws:\/\/[^:]+:(\d+)\//.exec(err)
      if (match) {
        resolveLaunch({
          port: Number(match[1]),
          stop: () => {
            chrome.kill("SIGKILL")
            rmSync(profile, { recursive: true, force: true })
          }
        })
      }
    })
    chrome.on("exit", (code) => reject(new Error(`Chromium exited (${code}) before it was ready:\n${err}`)))
  })

const reachable = async () => {
  try {
    return (await fetch(BASE + "/")).ok
  } catch {
    return false
  }
}

if (!(await reachable())) {
  console.error(`Nothing answers at ${BASE}. Start the site first: npm run serve:local`)
  process.exit(1)
}

mkdirSync(OUT, { recursive: true })
const chrome = await launchChrome()
let failed = false
try {
  for (const page of PAGES) {
    const url = BASE + page.path
    const result = await lighthouse(url, { port: chrome.port, output: "json", logLevel: "error", onlyCategories: CATEGORIES })
    if (result === undefined) throw new Error(`Lighthouse returned nothing for ${url}`)
    const { lhr, report } = result
    writeFileSync(resolve(OUT, `${page.name}.json`), Array.isArray(report) ? report[0] : report)
    if (lhr.runtimeError !== undefined) {
      failed = true
      console.error(`${page.name}: ${lhr.runtimeError.code} ${lhr.runtimeError.message}`)
      continue
    }
    const score = (id) => {
      const s = lhr.categories[id]?.score
      return s == null ? "n/a" : String(Math.round(s * 100))
    }
    console.log(`\n${page.name} (${url})`)
    console.log(`  performance ${score("performance")} · accessibility ${score("accessibility")} · best-practices ${score("best-practices")} · seo ${score("seo")}`)
    const a11y = lhr.categories.accessibility?.auditRefs ?? []
    const failing = a11y
      .map((ref) => lhr.audits[ref.id])
      .filter((audit) => audit !== undefined && audit.score !== null && audit.score < 1 && audit.scoreDisplayMode !== "notApplicable" && audit.scoreDisplayMode !== "manual" && audit.scoreDisplayMode !== "informative")
    if (failing.length === 0) console.log("  accessibility: no failing audits")
    for (const audit of failing) {
      const items = audit.details?.items ?? []
      console.log(`  a11y fail: ${audit.id}: ${audit.title} (${items.length} element${items.length === 1 ? "" : "s"})`)
      for (const item of items.slice(0, 5)) {
        const node = item.node
        if (node !== undefined) console.log(`    - ${node.selector ?? ""} ${node.snippet ? node.snippet.slice(0, 120) : ""}`)
      }
    }
    const seoFailing = (lhr.categories.seo?.auditRefs ?? [])
      .map((ref) => lhr.audits[ref.id])
      .filter((audit) => audit !== undefined && audit.score !== null && audit.score < 1 && audit.scoreDisplayMode === "binary")
    for (const audit of seoFailing) console.log(`  seo fail: ${audit.id}: ${audit.title}`)
    const perf = ["first-contentful-paint", "largest-contentful-paint", "total-blocking-time", "cumulative-layout-shift", "speed-index"]
      .map((id) => lhr.audits[id] && `${lhr.audits[id].title} ${lhr.audits[id].displayValue ?? ""}`)
      .filter(Boolean)
    console.log(`  ${perf.join(" · ")}`)
  }
} finally {
  chrome.stop()
}
console.log(`\nReports in ${OUT}`)
process.exit(failed ? 1 : 0)
