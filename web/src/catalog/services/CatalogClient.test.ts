import { assert, layer } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { ServerHttpClient } from "#testing/ServerHttpClient"
import { CatalogClient } from "./CatalogClient.ts"

layer(CatalogClient.layer.pipe(Layer.provide(ServerHttpClient)))("CatalogClient", (it) => {
  it.effect("reads the taxonomy from the server", () =>
    Effect.gen(function*() {
      const client = yield* CatalogClient
      const { categories } = yield* client.catalog.taxonomy()
      assert.isAbove(categories.length, 5)
      assert.isAbove(categories[0]!.subcategories.length, 0)
    }))
})
