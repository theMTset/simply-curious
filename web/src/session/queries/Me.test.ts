import { expect, it } from "vitest"
import { Me, SessionTag } from "./Me.ts"

it("is tagged for invalidation", () => {
  expect(Me).toBeDefined()
  expect(SessionTag.name).toBe("session")
})
