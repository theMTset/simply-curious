// Blindness check, scoped to calibration sessions: the statements a session
// calibrates must not be readable in a build (the browser bundle or the
// Worker bundle) before a reading finishes. Scans every file of a build for
// every statement in the source deck file, and exits non-zero on a leak or
// when there is nothing to check.
// Usage: node scripts/check-blind.mjs [dist-dir] [statements.json]
//
// What counts as a leak, matched case-insensitively as whole words:
//  - each statement in its template wording: "the energy of Shame",
//    "Shame calibrates".
//  - each statement of two or more words on its own.
//  - each statement as a deck entry (`thing: "Shame"`), as a bundled copy of
//    the deck file would carry it.
//  - a deck's template itself ("The energy of {thing} calibrates {dir} {n}.").
// Level names on their own, the Hawkins scale and article prose are ordinary
// copy: only the deck, in its own wording, is checked.
//
// With --browser (the browser bundle), it also checks that nothing there can
// open a version B envelope: no envelope key (the dev key, in either form)
// and no AES-GCM code. Only the Worker seals. Members (phase 5b step 9)
// too: no member key (MEMBER_KEY, or the dev key in either form), and not
// the wording a member is sealed in, so nothing in the browser can work out
// a pseudonym, open a sealed band or word a member's envelope.
// Usage: node scripts/check-blind.mjs [--browser] [dist-dir] [statements.json]
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { pathToFileURL } from "node:url"

export const SCANNED = /\.(js|mjs|html|json|map)$/

const words = (text) => text.trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w))
const isPhrase = (text) => words(text).length >= 2

// Statements in each deck, as the reading would show them.
export const statementsOf = (decks) =>
  decks.flatMap((deck) => (deck.items ?? []).map((item) => ({ template: String(deck.template ?? ""), thing: String(item.thing) })))

export const needlesFor = (decks) => {
  const needles = new Set()
  for (const { template, thing } of statementsOf(decks)) {
    const [before = "", after = ""] = template.split("{thing}")
    // The template text next to {thing}, up to the next placeholder.
    const lead = before.split(/\{[a-z]+\}/).at(-1)?.trim() ?? ""
    const tail = after.split(/\{[a-z]+\}/)[0]?.trim() ?? ""
    if (lead !== "") needles.add(`${lead} ${thing}`)
    if (tail !== "") needles.add(`${thing} ${tail}`)
    if (isPhrase(thing)) needles.add(thing)
  }
  for (const deck of decks) if (String(deck.template ?? "").includes("{thing}")) needles.add(String(deck.template))
  return [...needles]
}

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
// Whole words: no letter, digit or underscore on either side. Any run of
// whitespace in the needle matches any run in the text.
const matcher = (needle) =>
  new RegExp(`(?<![\\p{L}\\p{N}_])${words(needle).map(escape).join("\\s+")}(?![\\p{L}\\p{N}_])`, "iu")

// A deck entry as JSON or bundled JS: `"thing": "Shame"`, `thing:"Shame"`.
// Catches a bundled deck file with every statement, one-word ones included.
const entryMatcher = (thing) =>
  new RegExp(`["']?thing["']?\\s*:\\s*["'\`]${escape(thing)}["'\`]`, "i")

export const findLeaks = (files, needles, things = []) => {
  const matchers = [
    ...needles.map((needle) => ({ needle, re: matcher(needle) })),
    ...things.map((thing) => ({ needle: `thing: "${thing}"`, re: entryMatcher(thing) }))
  ]
  return files.flatMap(({ path, text }) => matchers.filter(({ re }) => re.test(text)).map(({ needle }) => ({ path, needle })))
}

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })

// What would let the browser open a sealed envelope: the dev key from
// src/server/calibration/envelope.ts, as written there and as base64, and
// the cipher's name. The real key is a Worker secret, never in the repo.
export const envelopeNeedles = () => {
  const file = new URL("../src/server/calibration/envelope.ts", import.meta.url)
  const dev = readFileSync(file, "utf8").match(/DEV_ENVELOPE_KEY = btoa\("([^"]+)"\)/)?.[1]
  if (dev === undefined) throw new Error("DEV_ENVELOPE_KEY not found in src/server/calibration/envelope.ts")
  return [dev, Buffer.from(dev).toString("base64"), "AES-GCM", "ENVELOPE_KEY", ...memberNeedles()]
}

// The member key's dev value (src/server/calibration/members.ts), in both
// forms, its binding's name and the member template's wording.
export const memberNeedles = () => {
  const text = readFileSync(new URL("../src/server/calibration/members.ts", import.meta.url), "utf8")
  const dev = text.match(/DEV_MEMBER_KEY = btoa\("([^"]+)"\)/)?.[1]
  if (dev === undefined) throw new Error("DEV_MEMBER_KEY not found in src/server/calibration/members.ts")
  const template = text.match(/MEMBER_TEMPLATE = "([^"]+)"/)?.[1]
  if (template === undefined) throw new Error("MEMBER_TEMPLATE not found in src/server/calibration/members.ts")
  return [dev, Buffer.from(dev).toString("base64"), "MEMBER_KEY", template.split("{thing}")[0].trim() + " {thing}"]
}

export const findKeys = (files, needles = envelopeNeedles()) =>
  files.flatMap(({ path, text }) => needles.filter((needle) => text.includes(needle)).map((needle) => ({ path, needle })))

export const checkBlind = (dist, source, options = {}) => {
  if (!existsSync(source)) return { ok: false, errors: [`deck file not found: ${source}`] }
  const decks = JSON.parse(readFileSync(source, "utf8")).decks ?? []
  const count = statementsOf(decks).length
  if (count === 0) return { ok: false, errors: [`no statements in ${source}: nothing to check`] }
  if (!existsSync(dist)) return { ok: false, errors: [`build folder not found: ${dist}`] }
  const files = walk(dist).filter((f) => SCANNED.test(f)).map((path) => ({ path, text: readFileSync(path, "utf8") }))
  if (files.length === 0) return { ok: false, errors: [`no .js/.html files in ${dist}: nothing to check`] }
  const needles = needlesFor(decks)
  const things = statementsOf(decks).map((s) => s.thing)
  const leaks = [...findLeaks(files, needles, things), ...(options.browser === true ? findKeys(files) : [])]
  return leaks.length > 0
    ? { ok: false, errors: leaks.map(({ path, needle }) => `"${needle}" found in ${path}`) }
    : {
      ok: true,
      summary: `${count} statements (${needles.length} phrases)${options.browser === true ? ", the envelope key and the member key" : ""} absent from ${files.length} files in ${dist}`
    }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const args = process.argv.slice(2)
  const browser = args.includes("--browser")
  const [dist = "dist", source = new URL("../content/statements.json", import.meta.url).pathname] = args
    .filter((a) => a !== "--browser")
  const result = checkBlind(dist, source, { browser })
  if (result.ok) {
    console.log(`blindness ok: ${result.summary}`)
  } else {
    for (const error of result.errors) console.error(`BLINDNESS CHECK FAILED: ${error}`)
    process.exit(1)
  }
}
