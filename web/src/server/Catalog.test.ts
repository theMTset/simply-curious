import { afterAll, describe, expect, it } from "vitest"
import { makeHandler } from "./routes.ts"
import { makeTestEnv } from "./testing.ts"

const { handler, dispose } = makeHandler(makeTestEnv().env)
afterAll(() => dispose())
const get = (path: string) => handler(new Request(`http://localhost${path}`))

describe("catalog API", () => {
  it("lists topics with pagination", async () => {
    const res = await get("/api/catalog?limit=5")
    expect(res.status).toBe(200)
    const body = await res.json() as { topics: unknown[]; total: number; nextOffset: number | null }
    expect(body.topics).toHaveLength(5)
    expect(body.total).toBeGreaterThan(5)
    expect(body.nextOffset).toBe(5)
  })
  it("rejects a bad limit with 400", async () => {
    const res = await get("/api/catalog?limit=0")
    expect(res.status).toBe(400)
  })
  it("searches", async () => {
    const res = await get("/api/catalog?q=zzzzzzzzzz")
    const body = await res.json() as { total: number }
    expect(body.total).toBe(0)
  })
  it("returns a topic with its relationships, and 404 for unknown", async () => {
    const list = await (await get("/api/catalog?limit=1")).json() as { topics: { id: string }[] }
    const id = list.topics[0]!.id
    const ok = await get(`/api/catalog/${encodeURIComponent(id)}`)
    expect(ok.status).toBe(200)
    expect((await get("/api/catalog/no-such-topic")).status).toBe(404)
  })
  it("serves the taxonomy", async () => {
    const body = await (await get("/api/taxonomy")).json() as { categories: unknown[] }
    expect(body.categories.length).toBeGreaterThan(0)
  })
})

describe("catalog articles", () => {
  it("marks listed topics that have a written article", async () => {
    const body = await (await get("/api/catalog?q=awe&category=inner-world")).json() as {
      topics: { slug: string; hasArticle: boolean }[]
    }
    expect(body.topics.find((t) => t.slug === "awe")?.hasArticle).toBe(true)
  })
  it("returns a topic's article reference with its content-hashed body file", async () => {
    const body = await (await get("/api/catalog/eb87fb92-b21c-46a8-910c-0171e7edd66a")).json() as {
      article: { id: string; asset: string; hash: string } | null
    }
    expect(body.article?.id).toBe("eb87fb92-b21c-46a8-910c-0171e7edd66a")
    expect(body.article?.asset).toBe(`/article-data/${body.article?.id}.${body.article?.hash}.json`)
  })
  it("gives null for a topic with no article", async () => {
    const list = await (await get("/api/catalog?limit=100")).json() as { topics: { id: string; hasArticle: boolean }[] }
    const bare = list.topics.find((t) => !t.hasArticle)!
    const body = await (await get(`/api/catalog/${encodeURIComponent(bare.id)}`)).json() as { article: unknown }
    expect(body.article).toBeNull()
  })
  it("serves a featured article that has no topic, and 404 for an unknown one", async () => {
    const res = await get("/api/articles/sc-feature-mapping-emotions")
    expect(res.status).toBe(200)
    expect((await res.json() as { slug: string }).slug).toBe("mapping-emotions")
    expect((await get("/api/articles/no-such-article")).status).toBe(404)
  })
  it("counts the topics in each category", async () => {
    const body = await (await get("/api/taxonomy")).json() as {
      categories: { slug: string }[]
      counts: { topics: number }
      topicsByCategory: Record<string, number>
    }
    expect(Object.keys(body.topicsByCategory).sort()).toEqual(body.categories.map((c) => c.slug).sort())
    expect(Object.values(body.topicsByCategory).reduce((a, b) => a + b, 0)).toBe(body.counts.topics)
  })
})

describe("featured pages' calibration records", () => {
  it("files each featured page's community calibrations under a topic in the catalog", async () => {
    const { features, featureIds } = await import("#domain/featured")
    const { findTopic } = await import("./catalog/catalog.ts")
    const filed = featureIds.flatMap((id) => {
      const topicId = features[id].topicId
      return topicId === undefined ? [] : [[id, findTopic(topicId)?.title] as const]
    })
    expect(filed).toEqual([
      ["human-design", "Human Design — The System"],
      ["astrology", "Astrology — The System"],
      ["kabbalah", "Kabbalah"],
      ["chakra-system", "Chakra System"],
      ["sacred-geometry", "Sacred Geometry"]
    ])
  })
})
