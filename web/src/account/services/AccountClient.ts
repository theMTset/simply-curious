import { Context, Layer } from "effect"
import { HttpApiClient } from "effect/http-api"
import { AccountApi } from "#domain/Account"

// The typed client for the signed-in member's own account.
export class AccountClient extends Context.Service<AccountClient, HttpApiClient.ForApi<typeof AccountApi>>()(
  "account/AccountClient"
) {
  static readonly layer = Layer.effect(AccountClient, HttpApiClient.make(AccountApi))
}
