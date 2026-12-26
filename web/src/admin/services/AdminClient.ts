import { Context, Layer } from "effect"
import { HttpApiClient } from "effect/http-api"
import { AdminApi } from "#domain/Admin"

// The typed client for the site admins' endpoints.
export class AdminClient extends Context.Service<AdminClient, HttpApiClient.ForApi<typeof AdminApi>>()(
  "admin/AdminClient"
) {
  static readonly layer = Layer.effect(AdminClient, HttpApiClient.make(AdminApi))
}
