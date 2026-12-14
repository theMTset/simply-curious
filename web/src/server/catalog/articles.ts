import { Schema } from "effect"
import { ArticleRef } from "#domain/Catalog"
import indexSeed from "./seed/article-index.json" with { type: "json" }

// The written articles, carried over unchanged from the old site's index.
// Each entry names its body's static file and the SHA-256 of its canonical JSON.
const IndexEntry = Schema.Struct({ ...ArticleRef.fields, kind: Schema.Literals(["ordinary", "feature"]) })
const entries = Schema.decodeUnknownSync(Schema.Array(IndexEntry))(indexSeed.articles)

const byId = new Map(entries.map((entry) => [entry.id, entry]))
if (byId.size !== entries.length) throw new Error("Article identities must be unique")

const toRef = ({ id, slug, title, summary, asset, hash }: typeof IndexEntry.Type): ArticleRef => ({
  id,
  slug,
  title,
  summary,
  asset,
  hash
})

export const findArticle = (id: string): ArticleRef | undefined => {
  const entry = byId.get(id)
  return entry === undefined ? undefined : toRef(entry)
}

// Topics with an article. Featured articles have no topic, so they don't count.
export const hasArticle = (topicId: string): boolean => byId.get(topicId)?.kind === "ordinary"
