import { UiHttpApi } from "effect/ui"
import { CatalogApi } from "#domain/Catalog"
import { CatalogClient } from "../services/CatalogClient.ts"

// The categories, their subcategories and topic counts. Fixed data, so it
// stays fresh for the whole visit.
export class Taxonomy extends UiHttpApi.QueryService<Taxonomy>()("catalog/Taxonomy", {
  api: CatalogApi,
  client: CatalogClient,
  group: "catalog",
  endpoint: "taxonomy",
  staleTime: "1 hour"
}) {}
