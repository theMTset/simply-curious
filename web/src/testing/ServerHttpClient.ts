import { existsSync, readFileSync } from "node:fs"
import { Effect, Layer } from "effect"
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http"
import { makeHandler } from "#server/routes"
import { makeTestEnv } from "#server/testing"

// The static files the Worker's asset binding would serve: article bodies.
const publicFolder = new URL("../../public/", import.meta.url)
const staticFile = (pathname: string): Response | null => {
  if (!pathname.startsWith("/article-data/")) return null
  const file = new URL(`.${pathname}`, publicFolder)
  return existsSync(file)
    ? new Response(readFileSync(file), { headers: { "content-type": "application/json" } })
    : new Response("Not found", { status: 404 })
}

// A platform HttpClient that answers from the real Worker handlers over a
// test D1 holding the real decks, so browser clients can be checked against
// the real server, and serves the static article bodies from public/. Like a
// browser, it keeps the cookies the server sets (the session) and sends them
// back. `seed` is SQL to run on the test D1 first.
// `admins` are the site admins' addresses (ADMIN_EMAILS).
export const serverHttpClient = (seed?: string, admins: ReadonlyArray<string> = []) => Layer.effect(
  HttpClient.HttpClient,
  Effect.gen(function*() {
    const { handler, dispose } = makeHandler(makeTestEnv({ statements: true, admins, ...(seed === undefined ? {} : { seed }) }).env)
    yield* Effect.addFinalizer(() => Effect.promise(() => dispose()))
    const jar = new Map<string, string>()
    return HttpClient.make((request, url) =>
      Effect.promise(async () => {
        const headers = new Headers(Object.entries(request.headers))
        headers.set("origin", "http://localhost:5173")
        if (jar.size > 0) headers.set("cookie", [...jar].map(([k, v]) => `${k}=${v}`).join("; "))
        const init: RequestInit = { method: request.method, headers, redirect: "manual" }
        if (request.body._tag === "Uint8Array") init.body = request.body.body as BodyInit
        const response = staticFile(url.pathname) ?? await handler(new Request(url, init))
        for (const cookie of response.headers.getSetCookie()) {
          const [pair = "", ...attributes] = cookie.split(";")
          const [name = "", value = ""] = pair.split("=")
          if (attributes.some((a) => /^\s*max-age=0\s*$/i.test(a)) || value === "") jar.delete(name.trim())
          else jar.set(name.trim(), value.trim())
        }
        return HttpClientResponse.fromWeb(request, response)
      })
    ).pipe(HttpClient.mapRequestInput(HttpClientRequest.prependUrl("http://localhost:8787")))
  })
)

export const ServerHttpClient = serverHttpClient()

// Signs in through the real sign-in link flow, as a reader clicking the
// emailed link would. The session cookie stays in the client's jar.
export const signInAs = (email: string) =>
  Effect.gen(function*() {
    const client = yield* HttpClient.HttpClient
    const requested = yield* client.execute(HttpClientRequest.post("/api/auth/request").pipe(HttpClientRequest.bodyJsonUnsafe({ email })))
    const { testLink } = (yield* requested.json) as { testLink: string }
    const token = new URL(testLink).searchParams.get("token")!
    yield* client.execute(HttpClientRequest.post("/api/auth/verify").pipe(HttpClientRequest.bodyUrlParams({ token })))
  }).pipe(Effect.orDie)

// Approves `email` as a calibrator through the admin endpoint, signed in
// as `admin` (who must be in the client's `admins`), then signs back in as
// `email`. The member signs in first, so their account exists.
export const approveCalibrator = (email: string, admin: string) =>
  Effect.gen(function*() {
    yield* signInAs(email)
    yield* signInAs(admin)
    const client = yield* HttpClient.HttpClient
    const listed = yield* client.execute(HttpClientRequest.get("/api/admin/calibrators"))
    const { members } = (yield* listed.json) as { members: ReadonlyArray<{ id: string; email: string }> }
    const id = members.find((m) => m.email === email)!.id
    const approved = yield* client.execute(
      HttpClientRequest.put(`/api/admin/calibrators/${id}`).pipe(HttpClientRequest.bodyJsonUnsafe({ approved: true }))
    )
    if (approved.status !== 200) return yield* Effect.die(new Error(`Approving ${email} answered ${approved.status}`))
    yield* signInAs(email)
  }).pipe(Effect.orDie)
