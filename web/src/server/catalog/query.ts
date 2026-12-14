import { categories } from "./catalog.ts"

export interface ParsedQuery {
  readonly q: string
  readonly category: string
  readonly subcategory: string
  readonly offset: number
  readonly limit: number
}

export type QueryResult =
  | { readonly ok: true; readonly value: ParsedQuery }
  | { readonly ok: false; readonly reason: string }

// The same rules as the old site's /api/catalog: bounded pagination, search
// text up to 200 characters, and a category that exists.
export const parseCatalogQuery = (input: {
  readonly q?: string | undefined
  readonly category?: string | undefined
  readonly subcategory?: string | undefined
  readonly offset?: string | undefined
  readonly limit?: string | undefined
}): QueryResult => {
  const offsetText = input.offset ?? "0"
  const limitText = input.limit ?? "50"
  if (!/^\d{1,7}$/.test(offsetText) || !/^\d{1,3}$/.test(limitText)) return { ok: false, reason: "invalid_pagination" }
  const offset = Number(offsetText)
  const limit = Number(limitText)
  if (limit < 1 || limit > 100) return { ok: false, reason: "invalid_pagination" }
  const q = input.q ?? ""
  if (q.length > 200) return { ok: false, reason: "query_too_long" }
  const category = input.category ?? ""
  const subcategory = input.subcategory ?? ""
  const known = (category === "" || categories.some((c) => c.slug === category)) &&
    (subcategory === "" ||
      categories.some((c) => (category === "" || c.slug === category) && c.subcategories.some((s) => s.slug === subcategory)))
  if (!known) return { ok: false, reason: "classification_not_found" }
  return { ok: true, value: { q, category, subcategory, offset, limit } }
}
