import { Context, Layer } from "effect"
import { HttpApiClient } from "effect/http-api"
import { CatalogApi } from "#domain/Catalog"

// The typed client for the catalog endpoints.
export class CatalogClient extends Context.Service<CatalogClient, HttpApiClient.ForApi<typeof CatalogApi>>()(
  "catalog/CatalogClient"
) {
  static readonly layer = Layer.effect(CatalogClient, HttpApiClient.make(CatalogApi))
}
