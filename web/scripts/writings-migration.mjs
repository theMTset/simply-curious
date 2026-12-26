// Matt's writings for the Opinion category (briefs/writings/*.md), as a D1
// migration: `npm run writings`. Each file is one article: front matter
// (title, author, date, subcategory, calibrate: yes|no, status, and
// catalog_article for an article whose body is a written article of the
// catalog, and image with image_alt for a picture at the top, a file in
// public/), then the text in the article format (src/domain/opinionText.ts).
// A first "# Title" line equal to the title is left out (the page shows the
// title). The article's id is the file's name.
//
// It writes one new migration, db/migrations/NNNN-writings.sql, with
// every writing no earlier migration holds (each is marked
// "-- writing: <id>"), as INSERT OR IGNORE rows of the site's own writings
// (author_id NULL, shown by `author`, edited by site admins). Nothing new:
// it writes nothing. A status starting with "draft" stores a draft, seen
// only by site admins; anything else publishes it. Once published, changes
// are made on the site, not here.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

export const WRITINGS = fileURLToPath(new URL("../../briefs/writings/", import.meta.url))
export const MIGRATIONS = fileURLToPath(new URL("../db/migrations/", import.meta.url))

export const parseWriting = (text, id) => {
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text.replace(/\r\n?/g, "\n"))
  if (match === null) throw new Error(`${id}: no front matter`)
  const meta = Object.fromEntries(match[1].split("\n").flatMap((line) => {
    const i = line.indexOf(":")
    return i === -1 ? [] : [[line.slice(0, i).trim(), line.slice(i + 1).trim()]]
  }))
  if (!meta.title || !meta.author || !meta.subcategory) throw new Error(`${id}: title, author and subcategory are needed`)
  if (meta.image && !meta.image_alt) throw new Error(`${id}: a picture needs image_alt, its description`)
  let body = match[2].trim()
  const heading = /^#\s+(.*)\n/.exec(`${body}\n`)
  if (heading !== null && heading[1].trim() === meta.title) body = body.slice(heading[0].length).trim()
  const catalog = meta.catalog_article || null
  return {
    id,
    title: meta.title,
    author: meta.author,
    date: /^\d{4}-\d{2}-\d{2}$/.test(meta.date ?? "") ? `${meta.date}T12:00:00.000Z` : new Date().toISOString(),
    subcategory: meta.subcategory,
    calibrate: /^yes$/i.test(meta.calibrate ?? ""),
    draft: /^draft/i.test(meta.status ?? ""),
    catalogArticle: catalog,
    image: meta.image || null,
    imageAlt: meta.image_alt || null,
    body: catalog === null ? body : null
  }
}

export const readWritings = (dir = WRITINGS) =>
  existsSync(dir)
    ? readdirSync(dir).filter((name) => /^[a-z0-9-]+\.md$/.test(name)).sort()
      .map((name) => parseWriting(readFileSync(dir + name, "utf8"), name.slice(0, -3)))
    : []

const q = (value) => value === null ? "NULL" : `'${String(value).replaceAll("'", "''")}'`

export const writingSql = (w) => {
  // The picture's columns (migration 0021) only where there's a picture.
  const picture = w.image ? [", image, image_alt", `, ${q(w.image)}, ${q(w.imageAlt)}`] : ["", ""]
  return `-- writing: ${w.id}
INSERT OR IGNORE INTO opinion_articles
  (id, author_id, author_name, subcategory, title, body, catalog_article, status, calibrate, created_at, updated_at, published_at${picture[0]})
VALUES (${q(w.id)}, NULL, ${q(w.author)}, ${q(w.subcategory)}, ${q(w.title)}, ${q(w.body)}, ${q(w.catalogArticle)}, ${
    q(w.draft ? "draft" : "published")
  }, ${w.calibrate ? 1 : 0}, ${q(w.date)}, ${q(w.date)}, ${w.draft ? "NULL" : q(w.date)}${picture[1]});
`
}

// The ids earlier migrations already hold.
export const migratedIds = (dir = MIGRATIONS) =>
  new Set(readdirSync(dir).filter((n) => n.endsWith(".sql")).flatMap((n) =>
    [...readFileSync(dir + n, "utf8").matchAll(/^-- writing: ([a-z0-9-]+)$/gm)].map((m) => m[1])
  ))

export const nextMigration = (dir = MIGRATIONS, id) => {
  const last = Math.max(0, ...readdirSync(dir).map((n) => Number(/^(\d{4})-/.exec(n)?.[1] ?? 0)))
  return `${String(last + 1).padStart(4, "0")}-writings.sql`
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const done = migratedIds()
  const fresh = readWritings().filter((w) => !done.has(w.id))
  if (fresh.length === 0) {
    console.log("No new writings: every file in briefs/writings is in a migration already.")
  } else {
    const name = nextMigration(MIGRATIONS, fresh[0].id)
    writeFileSync(
      MIGRATIONS + name,
      `-- Matt's writings for the Opinion category, from briefs/writings (npm run writings).\n\n${fresh.map(writingSql).join("\n")}`
    )
    console.log(`Wrote db/migrations/${name}: ${fresh.map((w) => w.id).join(", ")}`)
  }
}
