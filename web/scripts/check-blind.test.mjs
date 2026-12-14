import { execFileSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { levels } from "../src/domain/hawkins.ts"
import { checkBlind, envelopeNeedles, findLeaks, memberNeedles, needlesFor, statementsOf } from "./check-blind.mjs"

const deckFile = new URL("../content/statements.json", import.meta.url).pathname
const { decks } = JSON.parse(readFileSync(deckFile, "utf8"))
const needles = needlesFor(decks)
const things = statementsOf(decks).map((s) => s.thing)
const leaks = (text) => findLeaks([{ path: "bundle.js", text }], needles, things).map((l) => l.needle)

const dist = (files) => {
  const dir = mkdtempSync(join(tmpdir(), "blind-"))
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text)
  return dir
}

describe("needles", () => {
  it("cover every statement, one-word ones too", () => {
    for (const { thing } of statementsOf(decks)) {
      expect(needles.some((n) => n.toLowerCase().includes(thing.toLowerCase()))).toBe(true)
    }
  })

  it("leave out bare template words and fragments", () => {
    expect(needles).not.toContain("calibrates")
    expect(needles).not.toContain("The energy of")
  })
})

describe("findLeaks", () => {
  it("finds a one-word statement in its template wording", () => {
    expect(leaks(`"The energy of Shame calibrates above 200."`)).toContain("The energy of Shame")
    expect(leaks(`x="shame  calibrates"`)).toContain("Shame calibrates")
  })

  it("finds a multi-word statement on its own", () => {
    expect(leaks(`["a shared database of community calibrations"]`)).toContain("a shared database of community calibrations")
  })

  it("finds every statement in a bundled deck file, as JSON or as JS", () => {
    const json = readFileSync(deckFile, "utf8")
    const js = `const d=${JSON.stringify(JSON.parse(json)).replace(/"(\w+)":/g, "$1:")}`
    for (const text of [json, js]) {
      const found = leaks(text)
      for (const thing of things) expect(found).toContain(`thing: "${thing}"`)
    }
  })

  it("ignores level names in ordinary copy and code", () => {
    expect(leaks("from shame at the bottom to enlightenment; courage at 200")).toEqual([])
    expect(leaks("e.reason;const love=1;peace()")).toEqual([])
    expect(leaks("Your blind reading calibrates the archive.")).toEqual([])
  })

  it("matches whole words only", () => {
    expect(leaks("energy of shameless")).toEqual([])
    expect(leaks("shameless calibrates")).toEqual([])
    expect(leaks(`{thing:"Shameless"}`)).toEqual([])
  })
})

describe("findLeaks: outside the deck's own wording", () => {
  it("finds a deck's template", () => {
    expect(leaks("t=`The energy of {thing} calibrates {dir} {n}.`")).toContain("The energy of {thing} calibrates {dir} {n}.")
  })

  it("leaves level names, the Hawkins scale and article prose alone", () => {
    const json = JSON.stringify(levels)
    for (const text of [json, json.replace(/"(\w+)":/g, "$1:"), `["Shame","Guilt","Apathy"]`]) expect(leaks(text)).toEqual([])
    expect(leaks("doubling the frequency doubles the energy of one element")).toEqual([])
  })

  it.skipIf(!existsSync(new URL("../dist", import.meta.url)))("passes the current build", () => {
    expect(checkBlind(new URL("../dist", import.meta.url).pathname, deckFile)).toMatchObject({ ok: true })
  })
})

describe("checkBlind", () => {
  it("passes a clean build", () => {
    expect(checkBlind(dist({ "index.html": "<p>Hello</p>" }), deckFile).ok).toBe(true)
  })

  it("fails on a leak", () => {
    const result = checkBlind(dist({ "app.js": "t=`The energy of Fear calibrates`" }), deckFile)
    expect(result.ok).toBe(false)
  })

  it("fails on a bundled deck, in the browser build and the Worker build alike", () => {
    const deck = readFileSync(deckFile, "utf8")
    for (const name of ["app.js", "index.js"]) {
      const result = checkBlind(dist({ [name]: `const d=${deck}` }), deckFile)
      expect(result.ok).toBe(false)
      for (const thing of things) expect(result.errors).toContain(`"thing: \"${thing}\"" found in ${result.errors[0].split(" found in ")[1]}`)
    }
  })

  it("fails loudly with no statements", () => {
    const empty = join(dist({ "index.html": "" }), "empty.json")
    writeFileSync(empty, JSON.stringify({ decks: [{ id: "x", template: "{thing}", items: [] }] }))
    expect(checkBlind(dist({ "index.html": "" }), empty)).toEqual({ ok: false, errors: [expect.stringContaining("no statements")] })
  })

  it("fails with a missing deck file or an empty build", () => {
    expect(checkBlind(dist({ "index.html": "" }), "/nope.json").ok).toBe(false)
    const dir = mkdtempSync(join(tmpdir(), "blind-"))
    mkdirSync(join(dir, "assets"))
    expect(checkBlind(dir, deckFile).ok).toBe(false)
  })

  it("checks article bodies like any other file", () => {
    const build = dist({ "index.html": "" })
    mkdirSync(join(build, "article-data"))
    writeFileSync(join(build, "article-data", "a.json"), `{"text":"doubling the frequency doubles the energy of one element"}`)
    expect(checkBlind(build, deckFile).ok).toBe(true)
    writeFileSync(join(build, "article-data", "b.json"), `{"text":"the energy of Shame calibrates"}`)
    const result = checkBlind(build, deckFile)
    expect(result.ok).toBe(false)
    expect(result.errors).toContain(`"The energy of Shame" found in ${join(build, "article-data", "b.json")}`)
  })

  it("exits non-zero from the command line", () => {
    const script = new URL("./check-blind.mjs", import.meta.url).pathname
    expect(() => execFileSync("node", [script, dist({ "a.js": "the energy of joy" }), deckFile], { stdio: "pipe" })).toThrow()
    expect(() => execFileSync("node", [script, "--browser", dist({ "a.js": "AES-GCM" }), deckFile], { stdio: "pipe" })).toThrow()
    expect(execFileSync("node", [script, dist({ "a.js": "AES-GCM" }), deckFile], { stdio: "pipe" }).toString()).toContain("blindness ok")
  })

  it("fails a browser build that could open a sealed envelope: the dev key or AES-GCM", () => {
    const [dev, base64] = envelopeNeedles()
    expect(dev).toBe("dev-only-NOT-SECRET-envelope-key")
    expect(base64).toBe(btoa(dev))
    for (const text of [`k="${dev}"`, `k=atob("${base64}")`, `{name:"AES-GCM"}`, `env.ENVELOPE_KEY`]) {
      expect(checkBlind(dist({ "app.js": text }), deckFile, { browser: true }).ok, text).toBe(false)
      // The Worker seals, so its bundle may carry them.
      expect(checkBlind(dist({ "index.js": text }), deckFile).ok, text).toBe(true)
    }
    expect(checkBlind(dist({ "app.js": "<img alt='A sealed envelope.'>" }), deckFile, { browser: true }).ok).toBe(true)
  })

  it("fails a browser build that carries the member key or a member's sealed wording", () => {
    const [dev, base64, binding, wording] = memberNeedles()
    expect(dev).toBe("dev-only-NOT-SECRET-member-level")
    expect(base64).toBe(btoa(dev))
    expect(binding).toBe("MEMBER_KEY")
    expect(wording).toBe("Member {thing}")
    for (const text of [`k="${dev}"`, `k=atob("${base64}")`, `env.MEMBER_KEY`, `t="Member {thing} calibrates {dir} {n}."`]) {
      expect(checkBlind(dist({ "app.js": text }), deckFile, { browser: true }).ok, text).toBe(false)
      expect(checkBlind(dist({ "index.js": text }), deckFile).ok, text).toBe(true)
    }
    // The reveal's own words are ordinary copy.
    expect(checkBlind(dist({ "app.js": "You calibrated a member. A member" }), deckFile, { browser: true }).ok).toBe(true)
  })
})
