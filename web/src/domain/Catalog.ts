import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup } from "effect/http-api"

export const Topic = Schema.Struct({
  id: Schema.String,
  slug: Schema.String,
  title: Schema.String,
  category: Schema.String,
  subcategory: Schema.String,
  aliases: Schema.Array(Schema.String)
})
export type Topic = typeof Topic.Type

export const Category = Schema.Struct({
  slug: Schema.String,
  name: Schema.String,
  description: Schema.String,
  subcategories: Schema.Array(Schema.Struct({ slug: Schema.String, label: Schema.String }))
})
export type Category = typeof Category.Type

export const Relationship = Schema.Struct({
  subjectId: Schema.String,
  predicate: Schema.String,
  objectId: Schema.String
})

export const RelatedTopic = Schema.Struct({
  direction: Schema.Literals(["incoming", "outgoing"]),
  predicate: Schema.String,
  topic: Topic
})

export const Counts = Schema.Struct({ topics: Schema.Int, categories: Schema.Int, relationships: Schema.Int })

// A topic in a listing, with whether it has a written article.
export const ListedTopic = Schema.Struct({ ...Topic.fields, hasArticle: Schema.Boolean })
export type ListedTopic = typeof ListedTopic.Type

// Where a written article's body lives. Bodies are static files named by the
// SHA-256 of their canonical JSON, so the browser can check what it fetched.
export const ArticleRef = Schema.Struct({
  id: Schema.String,
  slug: Schema.String,
  title: Schema.String,
  summary: Schema.String,
  asset: Schema.String,
  hash: Schema.String
})
export type ArticleRef = typeof ArticleRef.Type

// The categories, the catalog's size, and how many topics each category holds.
export const Taxonomy = Schema.Struct({
  categories: Schema.Array(Category),
  counts: Counts,
  topicsByCategory: Schema.Record(Schema.String, Schema.Int)
})
export type Taxonomy = typeof Taxonomy.Type

export const TopicPage = Schema.Struct({
  topics: Schema.Array(ListedTopic),
  total: Schema.Int,
  nextOffset: Schema.NullOr(Schema.Int)
})

export const TopicDetail = Schema.Struct({
  topic: Topic,
  relationships: Schema.Array(RelatedTopic),
  article: Schema.NullOr(ArticleRef)
})
export type TopicDetail = typeof TopicDetail.Type

export class TopicNotFound extends Schema.TaggedError<TopicNotFound>()(
  "TopicNotFound",
  { identity: Schema.String },
  { httpApiStatus: 404 }
) {}

export class ArticleNotFound extends Schema.TaggedError<ArticleNotFound>()(
  "ArticleNotFound",
  { id: Schema.String },
  { httpApiStatus: 404 }
) {}

export class InvalidCatalogQuery extends Schema.TaggedError<InvalidCatalogQuery>()(
  "InvalidCatalogQuery",
  { reason: Schema.String },
  { httpApiStatus: 400 }
) {}

// Query values arrive as strings. The same limits as the old site: offset up
// to 7 digits, limit 1 to 100, search text up to 200 characters.
export const CatalogQuery = {
  q: Schema.optional(Schema.String),
  category: Schema.optional(Schema.String),
  subcategory: Schema.optional(Schema.String),
  offset: Schema.optional(Schema.String),
  limit: Schema.optional(Schema.String)
}

export const CatalogGroup = HttpApiGroup.make("catalog").add(
  HttpApiEndpoint.get("list", "/catalog", {
    query: CatalogQuery,
    success: TopicPage,
    error: InvalidCatalogQuery
  }),
  HttpApiEndpoint.get("taxonomy", "/taxonomy", {
    success: Taxonomy
  }),
  HttpApiEndpoint.get("get", "/catalog/:identity", {
    params: { identity: Schema.String },
    success: TopicDetail,
    error: TopicNotFound
  }),
  // A written article by its catalog id, including the featured articles that
  // have no topic of their own.
  HttpApiEndpoint.get("article", "/articles/:id", {
    params: { id: Schema.String },
    success: ArticleRef,
    error: ArticleNotFound
  })
)

// The catalog endpoints alone, for the browser: the slice's client covers only
// these, and pages that don't use them don't load them. Same paths as `Api`.
export class CatalogApi extends HttpApi.make("simply-curious-catalog").add(CatalogGroup).prefix("/api") {}
