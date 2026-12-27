// Link previews (Matt's punch list, December 2026): the Open Graph and
// Twitter card tags a chat or social site reads when someone shares a page.
// Those readers don't run JavaScript, so the Worker writes each page's own
// title and description into index.html before sending it. index.html holds
// the site's defaults between the two `share` comments, which this replaces.
import { about, hero } from "#domain/about"
import { features, isFeatureId } from "#domain/featured"
import { mobiusPage } from "#domain/mobiusPage"
import { opinionCategory, opinionSubcategories } from "#domain/Opinion"
import { findArticle, hasArticle } from "./catalog/articles.ts"
import { categories, findTopic } from "./catalog/catalog.ts"

export const SITE_NAME = "Simply Curious"
export const SHARE_IMAGE = "/share/simply-curious.png"
const SHARE_IMAGE_ALT = `The Simply Curious logo, with the words “${hero.tagline}”`
export const DESCRIPTION_LIMIT = 200

export interface ShareMeta {
  // The document's title, as the app sets it ("X · Simply Curious").
  readonly title: string
  readonly description: string
  // The page's own picture, in place of the site's.
  readonly picture?: { readonly src: string; readonly alt: string }
}

const page = (title: string, description: string): ShareMeta => ({ title: `${title} · ${SITE_NAME}`, description })

export const homeMeta: ShareMeta = { title: `${SITE_NAME}: ${hero.tagline}`, description: hero.purpose }

// The pages whose words don't change with their address.
const fixed: Readonly<Record<string, ShareMeta>> = {
  "/": homeMeta,
  "/about": page(about.title, about.what.paragraphs[0]),
  "/contribute": page("Let’s build the site together", "Pick a bug to fix or a feature to build, using your own AI assistant, or bring your own idea."),
  "/archive": page("Archive", "Browse topics by category, read what’s written about them and see their community calibrations."),
  "/archive/featured": page("Featured", "Muscle testing, the Map of Consciousness, Human Design, sacred geometry, the Möbius rings and more."),
  "/archive/opinion": page(opinionCategory.name, opinionCategory.description),
  "/practice/guide": page("Try a blind reading", "Would we get similar readings if none of us knew what we were testing? Try one sealed envelope. No account needed."),
  "/practice": page("Practice", "Practice blind muscle testing at your own pace. Open to everyone, no sign-in needed."),
  "/navigate": page("Navigate", "Find the article that is highest and best for resolving an issue in your life, one blind test at a time."),
  "/sessions": page("Calibration sessions", "Calibrate catalog topics blind, so your mind can’t steer the answer."),
  "/talk-with-matt": page("Jump Start Your Life with Matt", "See your problems from a new perspective, and get things moving again. Book a free 30-minute intro call."),
  "/threads": page("Threads", "Open conversations about consciousness, practice and what we’re learning together."),
  "/events": page("Events", "Workshops, meetups and gatherings for curious people. Come along, online or in person."),
  "/common-ground": page("Common Ground", "Dream bigger. Build a life, together."),
  "/human-design-discovery-engine": page("Human Design Discovery Engine", "An idea in the works: using people’s charts to help them meet the right person at the right time."),
  "/muscle-testing-games": page("Muscle Testing Games", "An idea in the works: muscle test every move in a game before it starts, then watch it play out."),
  "/practice/start": page("Learn to muscle test", "A few short steps and your first blind practice reading. No sign-up needed."),
  "/donate": page("Support Simply Curious", "Donations help keep Simply Curious running and growing."),
  "/future-ideas": page("Future ideas", "Ideas we could build next, and how to help make them real."),
  "/currency-bypass": page("Currency Bypass", "Coming soon: what if we went straight to what we really want?"),
  "/mobius-animation": page(mobiusPage.title, features.mobius.summary)
}

// Old addresses share as the pages they redirect to.
const moved: Readonly<Record<string, string>> = {
  "/conversations": "/talk-with-matt",
  "/i-ching": "/archive/featured/i-ching",
  "/mobius": "/archive/featured/mobius"
}

// Plain text of one line, cut at a word to fit a preview card.
export const summarize = (text: string): string => {
  const line = text.replace(/\s+/g, " ").trim()
  if (line.length <= DESCRIPTION_LIMIT) return line
  const cut = line.slice(0, DESCRIPTION_LIMIT - 1)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), DESCRIPTION_LIMIT / 2)).replace(/[\s,;:.]+$/, "")}…`
}

// The first paragraph of an Opinion article's text (domain/opinionText.ts),
// without its marks.
const firstParagraph = (body: string): string => {
  const block = body.split(/\n\s*\n/).map((part) => part.trim()).find((part) => part !== "" && !/^(#|[-*] |\d+\. )/.test(part)) ?? ""
  return block.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/\*+/g, "")
}

const opinionMeta = async (db: D1Database, id: string): Promise<ShareMeta | null> => {
  // Published only: a draft's or an unpublished article's title stays private.
  const row = await db.prepare("SELECT title, body, catalog_article AS catalogArticle, image, image_alt AS imageAlt FROM opinion_articles WHERE id = ? AND status = 'published'")
    .bind(id).first<{ title: string; body: string | null; catalogArticle: string | null; image: string | null; imageAlt: string | null }>()
  if (row === null) return null
  const text = row.body === null ? findArticle(row.catalogArticle ?? "")?.summary ?? "" : firstParagraph(row.body)
  const meta = page(row.title, summarize(text) || opinionCategory.description)
  return row.image === null ? meta : { ...meta, picture: { src: row.image, alt: row.imageAlt ?? "" } }
}

const eventMeta = async (db: D1Database, id: string): Promise<ShareMeta | null> => {
  const row = await db.prepare("SELECT title, description FROM events WHERE id = ? AND status = 'active'")
    .bind(id).first<{ title: string; description: string }>()
  if (row === null) return null
  return page(row.title, summarize(row.description) || fixed["/events"]!.description)
}

const topicMeta = (identity: string): ShareMeta | null => {
  const topic = findTopic(identity)
  if (topic === undefined) return null
  const summary = hasArticle(topic.id) ? findArticle(topic.id)?.summary : undefined
  return page(topic.title, summarize(summary ?? `${topic.title} in the Simply Curious archive.`))
}

const categoryMeta = (slug: string, sub: string | undefined): ShareMeta | null => {
  const category = categories.find((c) => c.slug === slug)
  if (category === undefined) return null
  if (sub === undefined) return page(category.name, category.description)
  const label = category.subcategories.find((s) => s.slug === sub)?.label
  return label === undefined ? null : page(label, category.description)
}

const decode = (segment: string): string => {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

// The preview for a page's path. A page with nothing of its own to say (a
// conversation, a profile, settings, an unknown address) gets the site's.
export const shareMeta = async (pathname: string, db: D1Database): Promise<ShareMeta> => {
  const trimmed = pathname.replace(/\/+$/, "") || "/"
  const path = moved[trimmed] ?? trimmed
  const known = fixed[path]
  if (known !== undefined) return known
  const [first, second, third, fourth] = path.slice(1).split("/").map(decode)
  let found: ShareMeta | null = null
  if (first === "events" && second !== undefined && second !== "new" && third === undefined) {
    found = await eventMeta(db, second)
  } else if (first === "archive" && second === "featured" && third !== undefined) {
    found = isFeatureId(third) ? page(features[third].title, features[third].summary) : null
  } else if (first === "archive" && second === "page" && third !== undefined) {
    found = topicMeta(third)
  } else if (first === "archive" && second === "opinion") {
    if (third === "article" && fourth !== undefined) found = await opinionMeta(db, fourth)
    else {
      const label = opinionSubcategories.find((s) => s.slug === third)?.label
      found = label === undefined ? null : page(`${label} opinions`, opinionCategory.description)
    }
  } else if (first === "archive" && second !== undefined && fourth === undefined) {
    found = categoryMeta(second, third)
  }
  return found ?? homeMeta
}

const escape = (value: string): string =>
  value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

// The tags between index.html's share comments. `url` is the page's own
// address; the picture's address is absolute on the same origin.
export const shareTags = (meta: ShareMeta, url: URL): string => {
  const image = `${url.origin}${meta.picture?.src ?? SHARE_IMAGE}`
  const tag = (kind: "name" | "property", key: string, value: string) => `<meta ${kind}="${key}" content="${escape(value)}" />`
  return [
    tag("name", "description", meta.description),
    tag("property", "og:type", "website"),
    tag("property", "og:site_name", SITE_NAME),
    tag("property", "og:title", meta.title),
    tag("property", "og:description", meta.description),
    tag("property", "og:url", `${url.origin}${url.pathname}`),
    tag("property", "og:image", image),
    // The site's picture is 1200 × 630; another's size isn't known here.
    ...(meta.picture ? [] : [tag("property", "og:image:width", "1200"), tag("property", "og:image:height", "630")]),
    tag("property", "og:image:alt", meta.picture?.alt ?? SHARE_IMAGE_ALT),
    tag("name", "twitter:card", "summary_large_image"),
    tag("name", "twitter:title", meta.title),
    tag("name", "twitter:description", meta.description),
    tag("name", "twitter:image", image)
  ].join("\n    ")
}

const BLOCK = /<!-- share -->[\s\S]*?<!-- \/share -->/

// Functions as replacements, so a `$` in a title is only a `$`.
export const withShareMeta = (html: string, meta: ShareMeta, url: URL): string =>
  html
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escape(meta.title)}</title>`)
    .replace(BLOCK, () => shareTags(meta, url))

// A page's own picture, only if the site has the file: a missing one answers
// with index.html, so the type is checked, and the site's picture stands in.
const withPicture = async (meta: ShareMeta, assets: Fetcher, url: URL): Promise<ShareMeta> => {
  if (meta.picture === undefined) return meta
  // A failed check costs only the picture, not the page's words.
  const file = await assets.fetch(new Request(new URL(meta.picture.src, url), { method: "HEAD" })).catch(() => null)
  if (file?.ok && file.headers.get("content-type")?.startsWith("image/")) return meta
  const { picture: _, ...rest } = meta
  return rest
}

// A page from the assets (index.html, for every address the app draws) with
// its own preview. Anything else passes through as it is.
export const servePage = async (request: Request, assets: Fetcher, db: D1Database): Promise<Response> => {
  if (request.method !== "GET") return assets.fetch(request)
  // Asked afresh: a 304 would keep a page whose preview has since changed.
  const headers = new Headers(request.headers)
  headers.delete("if-none-match")
  headers.delete("if-modified-since")
  const response = await assets.fetch(new Request(request, { headers }))
  if (response.status !== 200 || !response.headers.get("content-type")?.startsWith("text/html")) return response
  const url = new URL(request.url)
  const meta = await shareMeta(url.pathname, db).then((found) => withPicture(found, assets, url)).catch((error: unknown) => {
    // The page still loads if the database can't be read.
    console.error("Link preview: couldn't read the page's details.", error)
    return homeMeta
  })
  const out = new Headers(response.headers)
  out.delete("etag")
  out.delete("last-modified")
  out.delete("content-length")
  return new Response(withShareMeta(await response.text(), meta, url), { status: 200, headers: out })
}
