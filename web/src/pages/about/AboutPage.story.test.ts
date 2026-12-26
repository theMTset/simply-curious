import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { Story } from "effect/ui/testing"
import { AboutPage } from "./AboutPage.ts"

describe("AboutPage", () => {
  it.effect("is static: it starts with nothing to run", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(AboutPage, {})
      assert.deepStrictEqual(s.model, {})
      assert.lengthOf(s.pending, 0)
    }))
})
