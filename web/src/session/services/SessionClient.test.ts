import { assert, layer } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { ServerHttpClient } from "#testing/ServerHttpClient"
import { SessionClient } from "./SessionClient.ts"

layer(SessionClient.layer.pipe(Layer.provide(ServerHttpClient)))("SessionClient", (it) => {
  it.effect("asks the server who is signed in, and asks for a link", () =>
    Effect.gen(function*() {
      const client = yield* SessionClient
      assert.deepStrictEqual(yield* client.auth.me(), { email: null, readings: 0 })
      const link = yield* client.auth.requestLink({ payload: { email: "ada@example.com" } })
      assert.isFalse(link.sent)
      assert.match(link.testLink ?? "", /^http:\/\/localhost:5173\/api\/auth\/verify\?token=/)
    }))
})
