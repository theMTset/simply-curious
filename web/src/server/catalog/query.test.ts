import { describe, expect, it } from "vitest"
import { categories } from "./catalog.ts"
import { parseCatalogQuery } from "./query.ts"

describe("parseCatalogQuery", () => {
  it("applies defaults", () => {
    const r = parseCatalogQuery({})
    expect(r).toEqual({ ok: true, value: { q: "", category: "", subcategory: "", offset: 0, limit: 50 } })
  })
  it("rejects bad pagination", () => {
    for (const bad of [{ limit: "0" }, { limit: "101" }, { limit: "x" }, { offset: "-1" }, { offset: "12345678" }]) {
      expect(parseCatalogQuery(bad)).toEqual({ ok: false, reason: "invalid_pagination" })
    }
  })
  it("rejects long queries and unknown categories", () => {
    expect(parseCatalogQuery({ q: "a".repeat(201) })).toEqual({ ok: false, reason: "query_too_long" })
    expect(parseCatalogQuery({ category: "nope" })).toEqual({ ok: false, reason: "classification_not_found" })
  })
  it("accepts a real category and subcategory", () => {
    const c = categories[0]!
    const s = c.subcategories[0]
    const r = parseCatalogQuery({ category: c.slug, ...(s ? { subcategory: s.slug } : {}) })
    expect(r.ok).toBe(true)
  })
})
