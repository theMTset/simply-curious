import { readdirSync, readFileSync } from "node:fs"
import { assert, describe, it } from "@effect/vitest"
import { Effect, Schema } from "effect"
import { Article, canonicalJson, fingerprint } from "./Article.ts"

const folder = new URL("../../public/article-data/", import.meta.url)
const files = readdirSync(folder).filter((name) => name.endsWith(".json"))

describe("Article", () => {
  it("writes canonical JSON with keys sorted at every level", () => {
    assert.strictEqual(canonicalJson({ b: 1, a: [{ d: 2, c: 3 }] }), `{"a":[{"c":3,"d":2}],"b":1}`)
  })

  it.effect("decodes every article body, and each one's fingerprint is the hash in its name", () =>
    Effect.gen(function*() {
      assert.isAbove(files.length, 1500)
      for (const name of files) {
        const [id, hash] = name.replace(/\.json$/, "").split(/\.(?=[0-9a-f]{64}$)/)
        const raw: unknown = JSON.parse(readFileSync(new URL(name, folder), "utf8"))
        const article = Schema.decodeUnknownSync(Article)(raw)
        assert.strictEqual(article.id, id, name)
        assert.strictEqual(yield* fingerprint(raw), hash, name)
      }
    }), 60_000)
})
