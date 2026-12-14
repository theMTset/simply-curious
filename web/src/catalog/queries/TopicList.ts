import { UiHttpApi } from "effect/ui"
import { CatalogApi } from "#domain/Catalog"
import { CatalogClient } from "../services/CatalogClient.ts"

// One page of topics: a search, a category or a subcategory, or all of them.
// The catalog only changes with a deploy, so it stays fresh for the visit.
export class TopicList extends UiHttpApi.QueryService<TopicList>()("catalog/TopicList", {
  api: CatalogApi,
  client: CatalogClient,
  group: "catalog",
  endpoint: "list",
  staleTime: "1 hour"
}) {}
