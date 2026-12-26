import { describe, expect, it } from "vitest"
import { legacyHashToPath } from "./legacyRoutes.ts"

describe("legacyHashToPath", () => {
  it("maps hash routes to paths", () => {
    expect(legacyHashToPath("#/archive")).toBe("/archive")
    expect(legacyHashToPath("#/iching")).toBe("/archive/featured/i-ching")
    expect(legacyHashToPath("#/home")).toBe("/")
    expect(legacyHashToPath("#/")).toBe("/")
    expect(legacyHashToPath("#/dashboard/admin")).toBe("/dashboard")
    expect(legacyHashToPath("#/common-ground/")).toBe("/common-ground")
    expect(legacyHashToPath("#/conversations")).toBe("/talk-with-matt")
    expect(legacyHashToPath("#/mobius")).toBe("/archive/featured/mobius")
    for (const page of ["practice", "sessions", "navigate", "custom", "threads", "events", "editor", "dashboard", "settings"]) {
      expect(legacyHashToPath(`#/${page}`)).toBe(`/${page}`)
    }
  })
  it("maps the old threads forms", () => {
    expect(legacyHashToPath("#/threads-archive/sc-firm")).toBe("/threads?about=sc-firm")
    expect(legacyHashToPath("#/threads/abc123/reply/def456")).toBe("/threads/abc123#reply-def456")
    expect(legacyHashToPath("#/threads-compose/x")).toBe("/threads")
    expect(legacyHashToPath("#/threads-preview-draft/x")).toBe("/threads")
    expect(legacyHashToPath("#/threads/abc123")).toBe("/threads/abc123")
  })
  it("ignores non-route hashes", () => {
    expect(legacyHashToPath("")).toBeNull()
    expect(legacyHashToPath("#main")).toBeNull()
  })
})
