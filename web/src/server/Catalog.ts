import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "#domain/Api"
import { ArticleNotFound, InvalidCatalogQuery, TopicNotFound } from "#domain/Catalog"
import { opinionCategory } from "#domain/Opinion"
import { findArticle, hasArticle } from "./catalog/articles.ts"
import { categories, counts, findTopic, relatedTopics, selectTopics, topics } from "./catalog/catalog.ts"
import { parseCatalogQuery } from "./catalog/query.ts"

// The catalog's categories (`counts` counts only these), then Opinion (members' own articles, in D1:
// domain/Opinion.ts), which holds no catalog topics.
const taxonomyCategories = [...categories, opinionCategory]
const topicsByCategory: Record<string, number> = Object.fromEntries(
  taxonomyCategories.map((category) => [category.slug, topics.filter((topic) => topic.category === category.slug).length])
)

export const CatalogHandlers = HttpApiBuilder.group(
  Api,
  "catalog",
  Effect.fn(function*(handlers) {
    return handlers
      .handle("list", ({ query }) =>
        Effect.gen(function*() {
          const parsed = parseCatalogQuery(query)
          if (!parsed.ok) return yield* new InvalidCatalogQuery({ reason: parsed.reason })
          const { q, category, subcategory, offset, limit } = parsed.value
          const matches = selectTopics({ query: q, category, subcategory })
          return {
            topics: matches.slice(offset, offset + limit).map((topic) => ({ ...topic, hasArticle: hasArticle(topic.id) })),
            total: matches.length,
            nextOffset: offset + limit < matches.length ? offset + limit : null
          }
        }))
      .handle("taxonomy", () => Effect.succeed({ categories: taxonomyCategories, counts, topicsByCategory }))
      .handle("get", ({ params }) =>
        Effect.gen(function*() {
          const topic = findTopic(params.identity)
          if (topic === undefined) return yield* new TopicNotFound({ identity: params.identity })
          const article = hasArticle(topic.id) ? findArticle(topic.id) ?? null : null
          return { topic, relationships: relatedTopics(topic.id), article }
        }))
      .handle("article", ({ params }) =>
        Effect.gen(function*() {
          const article = findArticle(params.id)
          if (article === undefined) return yield* new ArticleNotFound({ id: params.id })
          return article
        }))
  })
)
