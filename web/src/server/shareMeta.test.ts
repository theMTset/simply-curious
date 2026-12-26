// Link previews: each page's own title, description and picture, written into
// index.html by the Worker, with nothing private in them.
import { existsSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { hero } from "#domain/about"
import { features } from "#domain/featured"
import { topics } from "./catalog/catalog.ts"
import { DESCRIPTION_LIMIT, homeMeta, servePage, SHARE_IMAGE, shareMeta, summarize, withShareMeta } from "./shareMeta.ts"
import { makeTestDb } from "./testing.ts"

const db = makeTestDb()
const web = new URL("../../", import.meta.url)
const index = readFileSync(new URL("index.html", web), "utf8")
const at = (path: string) => new URL(path, "https://example.test")

const addArticle = (id: string, status: string, title: string) =>
  db.prepare(
    "INSERT INTO opinion_articles (id, subcategory, title, body, status, created_at, updated_at) VALUES (?, 'personal-growth', ?, ?, ?, '2026-12-01', '2026-12-01')"
  ).bind(id, title, "## Heading\n\nListening is *rare*. See [this](https://example.test).\n\nMore.", status).run()

describe("shareMeta", () => {
  it("gives pages their own title and description", async () => {
    expect(await shareMeta("/", db)).toEqual(homeMeta)
    expect(homeMeta.title).toBe(`Simply Curious: ${hero.tagline}`)
    expect((await shareMeta("/talk-with-matt/", db)).title).toBe("Jump Start Your Life with Matt · Simply Curious")
    expect(await shareMeta("/conversations", db)).toEqual(await shareMeta("/talk-with-matt", db))
    expect(await shareMeta("/archive/featured/mobius", db))
      .toEqual({ title: `${features.mobius.title} · Simply Curious`, description: features.mobius.summary })
    const topic = topics[0]!
    expect((await shareMeta(`/archive/page/${topic.id}`, db)).title).toBe(`${topic.title} · Simply Curious`)
    expect((await shareMeta("/archive/people", db)).title).toBe("People · Simply Curious")
    expect((await shareMeta("/archive/people/authors", db)).title).toBe("Authors · Simply Curious")
  })

  it("falls back to the site's for anything else", async () => {
    for (const path of ["/nowhere", "/settings", "/threads/abc", "/profiles/matt", "/archive/page/nothing", "/archive/featured/nothing", "/events/none"]) {
      expect(await shareMeta(path, db), path).toEqual(homeMeta)
    }
  })

  it("shows a published Opinion article, and nothing of one that isn't", async () => {
    await addArticle("shown", "published", "On listening")
    await addArticle("hidden", "draft", "A private draft")
    await addArticle("gone", "removed", "Taken down")
    expect(await shareMeta("/archive/opinion/article/shown", db))
      .toEqual({ title: "On listening · Simply Curious", description: "Listening is rare. See this." })
    expect(await shareMeta("/archive/opinion/article/hidden", db)).toEqual(homeMeta)
    expect(await shareMeta("/archive/opinion/article/gone", db)).toEqual(homeMeta)
  })

  it("cuts long text at a word", () => {
    const cut = summarize("word ".repeat(100))
    expect(cut.length).toBeLessThanOrEqual(DESCRIPTION_LIMIT)
    expect(cut.endsWith("word…")).toBe(true)
    expect(summarize(" one\n two ")).toBe("one two")
  })
})

describe("an article's own picture", () => {
  const assets = (has: boolean) => ({
    fetch: async (request: Request) =>
      new Response(index, {
        headers: { "content-type": has && request.url.endsWith(".png") ? "image/png" : "text/html" }
      })
  }) as unknown as Fetcher
  const path = "/archive/opinion/article/i-feel-therefore-the-oneness-is"

  it("is the preview's picture once its file exists, and the site's until then", async () => {
    const there = await (await servePage(new Request(at(path)), assets(true), db)).text()
    expect(there).toContain('<meta property="og:image" content="https://example.test/opinion/oneness-is.png" />')
    expect(there).not.toContain("og:image:width")
    const missing = await (await servePage(new Request(at(path)), assets(false), db)).text()
    expect(missing).toContain(`<meta property="og:image" content="https://example.test${SHARE_IMAGE}" />`)
    expect(missing).toContain("<title>I feel therefore the oneness is · Simply Curious</title>")
  })
})

describe("an article's picture, when the check fails or the article isn't published", () => {
  const path = "/archive/opinion/article/i-feel-therefore-the-oneness-is"
  const assets = {
    fetch: async (request: Request) => {
      if (request.method === "HEAD") throw new Error("assets down")
      return new Response(index, { headers: { "content-type": "text/html" } })
    }
  } as unknown as Fetcher

  it("keeps the article's words", async () => {
    const html = await (await servePage(new Request(at(path)), assets, db)).text()
    expect(html).toContain("<title>I feel therefore the oneness is · Simply Curious</title>")
    expect(html).toContain(`content="https://example.test${SHARE_IMAGE}"`)
  })

  it("shows nothing of a removed article's picture", async () => {
    await addArticle("pictured", "removed", "Taken down, with a picture")
    await db.prepare("UPDATE opinion_articles SET image = '/opinion/oneness-is.png', image_alt = 'x' WHERE id = 'pictured'").run()
    expect(await shareMeta("/archive/opinion/article/pictured", db)).toEqual(homeMeta)
  })
})

describe("withShareMeta", () => {
  it("swaps index.html's defaults for the page's, escaped", () => {
    const html = withShareMeta(index, { title: "A \"$&\" <b>", description: "B & C" }, at("/x?y=1"))
    expect(html).toContain("<title>A &quot;$&amp;&quot; &lt;b&gt;</title>")
    expect(html).toContain('<meta property="og:title" content="A &quot;$&amp;&quot; &lt;b&gt;" />')
    expect(html).toContain('<meta name="description" content="B &amp; C" />')
    expect(html).toContain('<meta property="og:url" content="https://example.test/x" />')
    expect(html).toContain(`<meta property="og:image" content="https://example.test${SHARE_IMAGE}" />`)
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />')
    expect(html.match(/og:title/g)).toHaveLength(1)
    expect(html).toContain('<div id="app"></div>')
  })

  it("has its picture, and index.html carries the home page's defaults", () => {
    expect(existsSync(new URL(`public${SHARE_IMAGE}`, web))).toBe(true)
    expect(index).toContain(`content="${homeMeta.description}"`)
    expect(index).toContain(`content="${homeMeta.title}"`)
    expect(index).toContain(`https://iamsimplycurious.com${SHARE_IMAGE}`)
  })
})

describe("servePage", () => {
  const assets = (type: string) => ({
    fetch: async (request: Request) =>
      request.headers.has("if-none-match")
        ? new Response(null, { status: 304 })
        : new Response(index, { headers: { "content-type": type, etag: "\"a\"" } })
  }) as unknown as Fetcher

  it("writes the preview into a page, and never answers 304 for one", async () => {
    const request = new Request(at("/about"), { headers: { "if-none-match": "\"a\"" } })
    const response = await servePage(request, assets("text/html; charset=utf-8"), db)
    expect(response.status).toBe(200)
    expect(response.headers.has("etag")).toBe(false)
    expect(await response.text()).toContain("<title>About Simply Curious · Simply Curious</title>")
  })

  it("passes a file through as it is", async () => {
    const response = await servePage(new Request(at("/logo/a.svg")), assets("image/svg+xml"), db)
    expect(await response.text()).toBe(index)
  })

  it("still serves the page when the database fails", async () => {
    const broken = { prepare: () => { throw new Error("no database") } } as unknown as D1Database
    const response = await servePage(new Request(at("/events/x")), assets("text/html"), broken)
    expect(await response.text()).toContain(`<title>${homeMeta.title.replace("'", "'")}</title>`)
  })
})
