import { Effect } from "effect"
import { afterAll, describe, expect, it } from "vitest"
import { ENVELOPE_BYTES, ENVELOPE_HEIGHT, ENVELOPE_WIDTH, SEAL_BYTES, SEALED_TEXT_BYTES, sealOf } from "#domain/envelope"
import { wordStatement } from "#domain/narrowing"
import { topics } from "../catalog/catalog.ts"
import { makeTestApi } from "../testing.ts"
import { chooseVersion, DEV_ENVELOPE_KEY, envelopeFor, envelopeKey, padWords, unseal } from "./envelope.ts"
import { TOPIC_TEMPLATE } from "./items.ts"

const LOCAL = "http://localhost:5173"
const SITE = "https://simplycurious.example"
const REAL_KEY = btoa(String.fromCharCode(...Array.from({ length: 32 }, (_, i) => (i * 37 + 11) % 256)))
const devKey = Uint8Array.from(atob(DEV_ENVELOPE_KEY), (c) => c.charCodeAt(0))

describe("the envelope key", () => {
  it("is ENVELOPE_KEY when set, and the dev key only on localhost", () => {
    expect(envelopeKey({ envelopeKey: null, origin: LOCAL })).toEqual(devKey)
    expect(envelopeKey({ envelopeKey: REAL_KEY, origin: SITE })).toEqual(Uint8Array.from(atob(REAL_KEY), (c) => c.charCodeAt(0)))
    // Production never seals with the dev key, a malformed key or none.
    expect(envelopeKey({ envelopeKey: null, origin: SITE })).toBeNull()
    expect(envelopeKey({ envelopeKey: null, origin: null })).toBeNull()
    expect(envelopeKey({ envelopeKey: DEV_ENVELOPE_KEY, origin: SITE })).toBeNull()
    expect(envelopeKey({ envelopeKey: "not base64!", origin: SITE })).toBeNull()
    expect(envelopeKey({ envelopeKey: btoa("too short"), origin: SITE })).toBeNull()
  })

  it("splits sessions between A and B at random, and opens none in B without a key", () => {
    const versions = Array.from({ length: 64 }, () => chooseVersion({ envelopeKey: null, origin: LOCAL }))
    expect(new Set(versions)).toEqual(new Set(["A", "B"]))
    for (let i = 0; i < 32; i++) expect(chooseVersion({ envelopeKey: null, origin: SITE })).toBe("A")
  })
})

describe("padWords", () => {
  it("pads every item's words to the same length, and refuses words too long to seal", () => {
    const longest = topics.reduce((a, b) => (b.title.length > a.title.length ? b : a)).title
    for (const words of ["Hi", wordStatement(TOPIC_TEMPLATE, longest, true, 1000)]) {
      expect(padWords(words)).toHaveLength(SEALED_TEXT_BYTES)
    }
    expect(() => padWords("x".repeat(SEALED_TEXT_BYTES))).toThrow(RangeError)
  })
})

// Readings planted on chosen items, so very different items can be compared.
const api = await makeTestApi({ statements: true })
afterAll(() => api.dispose())

const shortest = topics.reduce((a, b) => (b.title.length < a.title.length ? b : a))
const longest = topics.reduce((a, b) => (b.title.length > a.title.length ? b : a))
const practiceId = (await api.db.prepare("SELECT id FROM statements WHERE deck = 'practice' ORDER BY id LIMIT 1").first<{ id: number }>())!.id
const practiceWords = (await api.db.prepare(
  "SELECT s.thing, d.template FROM statements s JOIN decks d ON d.id = s.deck WHERE s.id = ?"
).bind(practiceId).first<{ thing: string; template: string }>())!

let planted = 0
// A session in `version` whose live reading is of the given item, at its
// first step: "above 200".
const plant = async (kind: "topic" | "practice", ref: string, version: "A" | "B") => {
  const id = `planted-${++planted}`
  await api.db.prepare(
    `INSERT INTO calibration_sessions (id, user_id, signed_in, kind, mode, precision, item_count, deck, blind, reveal, envelope_version, created_at, reading_id)
     VALUES (?, NULL, 0, ?, 'calibration', 100, 1, NULL, NULL, 'each', ?, '2026-12-11', ?)`
  ).bind(`s-${id}`, kind === "topic" ? "real" : "practice", version, id).run()
  await api.db.prepare(
    `INSERT INTO readings (id, statement_id, user_id, precision, lo, hi, threshold, above, answered, done, created_at,
       session_id, item_kind, item_ref, signed_in, practice, envelope_version)
     VALUES (?, ?, NULL, 100, 0, 1000, 200, 1, 0, 0, '2026-12-11', ?, ?, ?, 0, ?, ?)`
  ).bind(id, kind === "practice" ? Number(ref) : null, `s-${id}`, kind, ref, kind === "practice" ? 1 : 0, version).run()
  return id
}

const fetchEnvelope = async (id: string) => {
  const res = await api.call(`/api/readings/${id}/image?step=0`)
  return { res, bytes: new Uint8Array(await res.arrayBuffer()) }
}
const size = (png: Uint8Array) => {
  const view = new DataView(png.buffer, png.byteOffset)
  return [view.getUint32(16), view.getUint32(20)]
}
const contains = (haystack: Uint8Array, text: string) => {
  const needle = new TextEncoder().encode(text)
  outer: for (let i = 0; i + needle.length <= haystack.length; i++) {
    for (let j = 0; j < needle.length; j++) if (haystack[i + j] !== needle[j]) continue outer
    return true
  }
  return false
}

const items = [
  { name: "the shortest topic title", kind: "topic" as const, ref: shortest.id, words: wordStatement(TOPIC_TEMPLATE, shortest.title, true, 200) },
  { name: "the longest topic title", kind: "topic" as const, ref: longest.id, words: wordStatement(TOPIC_TEMPLATE, longest.title, true, 200) },
  {
    name: "a practice statement",
    kind: "practice" as const,
    ref: String(practiceId),
    words: wordStatement(practiceWords.template, practiceWords.thing, true, 200)
  }
]

describe("every envelope is the same file size, whatever the item", () => {
  it("has one size, width, height, status and set of headers for every item, in both versions", async () => {
    expect(shortest.title.length).toBeLessThan(10)
    expect(longest.title.length).toBeGreaterThan(50)
    const seen: Array<{ status: number; headers: Array<[string, string]>; length: number; size: Array<number> }> = []
    for (const version of ["A", "B"] as const) {
      for (const item of items) {
        const { res, bytes } = await fetchEnvelope(await plant(item.kind, item.ref, version))
        seen.push({ status: res.status, headers: [...res.headers].sort(), length: bytes.length, size: size(bytes) })
      }
    }
    expect(seen[0]).toEqual({
      status: 200,
      headers: [["content-length", String(ENVELOPE_BYTES)], ["content-type", "image/png"]],
      length: ENVELOPE_BYTES,
      size: [ENVELOPE_WIDTH, ENVELOPE_HEIGHT]
    })
    for (const s of seen) expect(s).toEqual(seen[0])
  })

  it("never carries the item's words in plain form", async () => {
    for (const version of ["A", "B"] as const) {
      for (const item of items) {
        const { bytes } = await fetchEnvelope(await plant(item.kind, item.ref, version))
        const thing = item.kind === "topic" ? topics.find((t) => t.id === item.ref)!.title : practiceWords.thing
        for (const text of [item.words, thing, ...(item.kind === "topic" ? [item.ref] : [])]) {
          expect(contains(bytes, text), `${version}, ${item.name}: ${text}`).toBe(false)
          expect(contains(bytes, btoa(text)), `${version}, ${item.name}: base64 of ${text}`).toBe(false)
        }
      }
    }
  })

  it("seals the item in version B, readable only with the server's key", async () => {
    for (const item of items) {
      const id = await plant(item.kind, item.ref, "B")
      const seal = sealOf((await fetchEnvelope(id)).bytes)!
      expect(seal).toHaveLength(SEAL_BYTES)
      expect(await unseal(seal, devKey, id, 0)).toBe(item.words)
      const otherKey = Uint8Array.from(atob(REAL_KEY), (c) => c.charCodeAt(0))
      await expect(unseal(seal, otherKey, id, 0)).rejects.toThrow()
    }
  })

  it("carries nothing of the item in version A: its seal is the same whatever the item", async () => {
    const id = await plant("topic", longest.id, "A")
    const before = sealOf((await fetchEnvelope(id)).bytes)!
    await api.db.prepare("UPDATE readings SET item_ref = ? WHERE id = ?").bind(shortest.id, id).run()
    expect(sealOf((await fetchEnvelope(id)).bytes)).toEqual(before)
    await expect(unseal(before, devKey, id, 0)).rejects.toThrow()
  })

  it("draws the same envelope however often it's fetched", async () => {
    for (const version of ["A", "B"] as const) {
      const id = await plant("topic", longest.id, version)
      expect((await fetchEnvelope(id)).bytes).toEqual((await fetchEnvelope(id)).bytes)
    }
  })
})

describe("version B's seal", () => {
  const seal = async (readingId: string, step: number, words: string) =>
    sealOf(await Effect.runPromise(envelopeFor("B", readingId, step, words, devKey)))!
  const nonce = (s: Uint8Array) => Array.from(s.subarray(0, 12))

  it("never uses one nonce for two different texts, even for the same reading and step", async () => {
    // A step's words can change while it's read: a title or deck edited.
    const first = await seal("r1", 0, "The energy of joy calibrates above 200.")
    const edited = await seal("r1", 0, "The energy of delight calibrates above 200.")
    expect(nonce(edited)).not.toEqual(nonce(first))
    // The same words give the same seal, so refetching shows nothing new.
    expect(await seal("r1", 0, "The energy of joy calibrates above 200.")).toEqual(first)
  })

  it("opens only as the reading and step it was sealed for", async () => {
    const sealed = await seal("r1", 2, "The energy of joy calibrates above 200.")
    expect(await unseal(sealed, devKey, "r1", 2)).toBe("The energy of joy calibrates above 200.")
    await expect(unseal(sealed, devKey, "r2", 2)).rejects.toThrow()
    await expect(unseal(sealed, devKey, "r1", 3)).rejects.toThrow()
    // A tampered seal fails its tag check rather than opening to garbage.
    const tampered = sealed.slice()
    tampered[40]! ^= 1
    await expect(unseal(tampered, devKey, "r1", 2)).rejects.toThrow()
  })
})

describe("the A/B test", () => {
  it("tags each session and its readings with the session's version", async () => {
    const cookie = await api.signIn("tester@envelope.example")
    const versions = new Set<string>()
    for (let i = 0; i < 24; i++) {
      const opened = await api.send("POST", "/api/calibration-sessions", {
        kind: "real",
        mode: "calibration",
        precision: 100,
        itemCount: 1,
        reveal: "each"
      }, { "cf-connecting-ip": `192.0.2.${i}`, cookie })
      const session = (await opened.json() as { id: string }).id
      const reading = (await (await api.send("POST", `/api/calibration-sessions/${session}/readings`, {}, {
        "cf-connecting-ip": `192.0.2.${i}`,
        cookie
      })).json() as { id: string }).id
      const row = await api.db.prepare(
        `SELECT s.envelope_version AS session, r.envelope_version AS reading FROM readings r
         JOIN calibration_sessions s ON s.id = r.session_id WHERE r.id = ?`
      ).bind(reading).first<{ session: string; reading: string }>()
      expect(row!.reading).toBe(row!.session)
      versions.add(row!.session)
    }
    expect(versions).toEqual(new Set(["A", "B"]))
  })

  it("opens every session in A without the key in production, and refuses a version B picture", async () => {
    const site = await makeTestApi({ statements: true, origin: SITE })
    const opened = await site.send("POST", "/api/calibration-sessions", {
      kind: "practice",
      mode: "calibration",
      precision: 100,
      itemCount: 1,
      reveal: "each"
    })
    expect(opened.status).toBe(200)
    const versions = await site.db.prepare("SELECT DISTINCT envelope_version AS v FROM calibration_sessions").all<{ v: string }>()
    expect(versions.results).toEqual([{ v: "A" }])
    // A version B reading left from before the key went missing shows nothing.
    await site.db.prepare(
      `INSERT INTO calibration_sessions (id, user_id, signed_in, kind, mode, precision, item_count, deck, blind, reveal, envelope_version, created_at, reading_id)
       VALUES ('sb', NULL, 0, 'real', 'calibration', 100, 1, NULL, NULL, 'each', 'B', '2026-12-11', 'rb')`
    ).run()
    await site.db.prepare(
      `INSERT INTO readings (id, statement_id, user_id, precision, lo, hi, threshold, above, answered, done, created_at,
         session_id, item_kind, item_ref, signed_in, practice, envelope_version)
       VALUES ('rb', NULL, NULL, 100, 0, 1000, 200, 1, 0, 0, '2026-12-11', 'sb', 'topic', ?, 0, 0, 'B')`
    ).bind(longest.id).run()
    expect((await site.call("/api/readings/rb/image?step=0")).status).toBe(404)
    await site.dispose()

    const keyed = await makeTestApi({ statements: true, origin: SITE, envelopeKey: REAL_KEY })
    const both = new Set<string>()
    for (let i = 0; i < 24; i++) {
      await keyed.send("POST", "/api/calibration-sessions", {
        kind: "practice",
        mode: "calibration",
        precision: 100,
        itemCount: 1,
        reveal: "each"
      }, { "cf-connecting-ip": `198.51.100.${i}` })
    }
    for (const { v } of (await keyed.db.prepare("SELECT envelope_version AS v FROM calibration_sessions").all<{ v: string }>()).results) {
      both.add(v)
    }
    expect(both).toEqual(new Set(["A", "B"]))
    await keyed.dispose()
  })
})
