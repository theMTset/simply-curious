import { Context, Layer } from "effect"
import { HttpApiClient } from "effect/http-api"
import { NavigationApi } from "#domain/Navigation"

// The typed client for the navigation endpoints. The session cookie rides
// along on same-origin requests, so a signed-in tester's run is theirs.
export class NavigationClient extends Context.Service<NavigationClient, HttpApiClient.ForApi<typeof NavigationApi>>()(
  "navigation/NavigationClient"
) {
  static readonly layer = Layer.effect(NavigationClient, HttpApiClient.make(NavigationApi))
}
