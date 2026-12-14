import { Context, Layer } from "effect"
import { HttpApiClient } from "effect/http-api"
import { AuthApi } from "#domain/Auth"

// The typed client for the sign-in endpoints, over the platform HttpClient
// (fetch in the browser, a fake in tests). Cookies ride along on same-origin
// requests.
export class SessionClient extends Context.Service<SessionClient, HttpApiClient.ForApi<typeof AuthApi>>()(
  "session/SessionClient"
) {
  static readonly layer = Layer.effect(SessionClient, HttpApiClient.make(AuthApi))
}
