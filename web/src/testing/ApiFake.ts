import { Effect, Layer } from "effect"
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http"

// A fake of the JSON API for whole-app tests. A test swaps the platform's
// `HttpClient`, never the app's services, so every component runs its real code.
// Outside a DOM a relative URL has no base, so the fake gives it one.
// `signInAvailable` (default true) is what `/api/auth/status` answers.
export const ApiFake = (options?: { readonly signedInAs?: string; readonly signInAvailable?: boolean }) =>
  Layer.sync(HttpClient.HttpClient, () => {
    let email: string | null = options?.signedInAs ?? null
    return HttpClient.make((request, url) =>
      Effect.sync(() => {
        const respond = (body: unknown, status = 200) => HttpClientResponse.fromWeb(request, Response.json(body, { status }))
        if (url.pathname === "/api/auth/me") return respond({ email, readings: 0 })
        if (url.pathname === "/api/auth/status") return respond({ available: options?.signInAvailable ?? true })
        if (url.pathname === "/api/auth/signout") {
          email = null
          return respond({ signedOut: true })
        }
        // No catalog topic is found: a topic address reads as unknown.
        if (url.pathname.startsWith("/api/catalog/")) {
          return respond({ _tag: "TopicNotFound", identity: decodeURIComponent(url.pathname.slice("/api/catalog/".length)) }, 404)
        }
        if (url.pathname === "/api/auth/request") return respond({ sent: false, testLink: "https://sc.test/api/auth/verify?token=abc" })
        return respond({ error: "not found" }, 404)
      })
    ).pipe(HttpClient.mapRequestInput(HttpClientRequest.prependUrl("http://sc.test")))
  })
