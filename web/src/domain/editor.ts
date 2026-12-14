// The topic editor's document rules: which parts of an article are editable
// text, how an edit applies, and how a stored local copy is checked. An
// edit changes words, link targets, image descriptions and captions, heading
// levels and list numbering; the structure and identity stay as they are.
import type { Article, Inline } from "./Article.ts"
import { legacyHashToPath } from "./legacyRoutes.ts"

export type Path = ReadonlyArray<string | number>
export interface Field {
  readonly path: Path
  readonly value: string
  readonly choices?: ReadonlyArray<string>
}

export const pathKey = (path: Path): string => JSON.stringify(path)

// A link target an edit may set: a complete http(s) address without
// credentials, or an archive link in the old #/ form.
export const safeLink = (url: string): boolean => {
  if (url.startsWith("#/")) {
    const path = legacyHashToPath(url)
    return url.length <= 200 && path !== null && /^\/archive\/[A-Za-z0-9/_-]+$/.test(path)
  }
  if (!/^https?:\/\//i.test(url) || /[\s\u0000-\u001f\u007f]/.test(url)) return false
  try {
    const u = new URL(url)
    return u.hostname !== "" && u.username === "" && u.password === ""
  } catch {
    return false
  }
}

// Every editable leaf, in reading order.
export const fields = (article: Article): Array<Field> => {
  const out: Array<Field> = [{ path: ["summary"], value: article.summary }]
  const inline = (nodes: ReadonlyArray<Inline>, at: Path) =>
    nodes.forEach((node, i) => {
      const here = [...at, i]
      if (node.kind === "text") out.push({ path: [...here, "text"], value: node.text })
      else {
        if (node.kind === "link") out.push({ path: [...here, "url"], value: node.url })
        inline(node.children, [...here, "children"])
      }
    })
  article.blocks.forEach((block, i) => {
    const at: Path = ["blocks", i]
    switch (block.kind) {
      case "figure":
        out.push({ path: [...at, "alt"], value: block.alt }, { path: [...at, "caption"], value: block.caption })
        break
      case "list":
        out.push({
          path: [...at, "ordered"],
          value: block.ordered === undefined ? "absent" : String(block.ordered),
          choices: ["absent", "false", "true"]
        })
        block.items.forEach((item, j) => inline(item, [...at, "items", j]))
        break
      case "heading":
        out.push({ path: [...at, "level"], value: String(block.level), choices: ["2", "3"] })
        inline(block.children, [...at, "children"])
        break
      case "paragraph":
        inline(block.children, [...at, "children"])
    }
  })
  return out
}

export class EditRefused extends Error {}

// The article with one editable leaf changed. Throws EditRefused for a path
// that isn't editable, a choice that isn't offered, or an unsafe link.
export const edit = (article: Article, path: Path, value: string): Article => {
  const field = fields(article).find((f) => pathKey(f.path) === pathKey(path))
  if (field === undefined) throw new EditRefused("That part of the article isn't editable.")
  if (field.choices !== undefined && !field.choices.includes(value)) throw new EditRefused("Choose one of the options.")
  if (path.at(-1) === "url" && !safeLink(value)) {
    throw new EditRefused("Enter a complete https:// or http:// address, or an archive link. Your text is kept here until it is valid.")
  }
  const copy = structuredClone(article) as unknown as Record<string | number, unknown>
  let node = copy
  for (const key of path.slice(0, -1)) node = node[key] as Record<string | number, unknown>
  const key = path.at(-1)!
  if (key === "ordered") {
    if (value === "absent") delete node[key]
    else node[key] = value === "true"
  } else node[key] = key === "level" ? Number(value) : value
  return copy as unknown as Article
}

const deepEqual = (a: unknown, b: unknown): boolean => {
  if (Object.is(a, b)) return true
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false
  const left = a as Record<string, unknown>
  const right = b as Record<string, unknown>
  const keys = Object.keys(left)
  return keys.length === Object.keys(right).length && keys.every((k) => Object.hasOwn(right, k) && deepEqual(left[k], right[k]))
}

// Whether `value` is `original` with only editable leaves changed, each to a
// value an edit allows.
export const isEditOf = (value: unknown, original: Article): value is Article => {
  if (value === null || typeof value !== "object") return false
  try {
    let normalized = original
    for (const f of fields(original)) {
      let v: unknown = value
      for (const k of f.path) v = v !== null && typeof v === "object" ? (v as Record<string | number, unknown>)[k] : undefined
      const last = f.path.at(-1)
      if (last === "ordered") {
        if (v !== undefined && typeof v !== "boolean") return false
        v = v === undefined ? "absent" : String(v)
      } else if (last === "level") v = String(v)
      if (typeof v !== "string") return false
      normalized = edit(normalized, f.path, v)
    }
    return deepEqual(value, normalized)
  } catch {
    return false
  }
}

// What's kept in the browser for one article: the saved copy, a recovery
// draft, or both. The same format as the old site's editor.
export const SOURCE_REVISION = "native-article-v1"
export interface StoredCopy {
  readonly schema: 1
  readonly articleId: string
  readonly sourceRevision: string
  readonly sourceHash: string
  readonly revision: number
  readonly saved: Article | null
  readonly draft: Article | null
}
export const storageKey = (id: string) => `sc-topic-editor:1:${id}`

// Reads a stored copy for `original` (whose catalog hash is `hash`), or says
// why it can't be used.
export const decodeStored = (
  raw: string,
  original: Article,
  hash: string
): { readonly ok: true; readonly copy: StoredCopy } | { readonly ok: false; readonly reason: string } => {
  let v: unknown
  try {
    v = JSON.parse(raw)
  } catch {
    return { ok: false, reason: "The copy kept in this browser couldn't be read." }
  }
  if (v === null || typeof v !== "object") return { ok: false, reason: "The copy kept in this browser couldn't be read." }
  const r = v as Record<string, unknown>
  const keys = Object.keys(r).sort().join(",")
  if (
    keys !== "articleId,draft,revision,saved,schema,sourceHash,sourceRevision" || r.schema !== 1 ||
    r.articleId !== original.id || r.sourceRevision !== SOURCE_REVISION || typeof r.revision !== "number" ||
    !Number.isSafeInteger(r.revision) || r.revision < 1
  ) return { ok: false, reason: "The copy kept in this browser is for a different article or format." }
  if (r.sourceHash !== hash) {
    return { ok: false, reason: "The copy kept in this browser was made from an earlier version of this article." }
  }
  if ((r.saved !== null && !isEditOf(r.saved, original)) || (r.draft !== null && !isEditOf(r.draft, original))) {
    return { ok: false, reason: "The copy kept in this browser changes more than the editable text." }
  }
  if (r.saved === null && r.draft === null) return { ok: false, reason: "The copy kept in this browser is empty." }
  return { ok: true, copy: r as unknown as StoredCopy }
}

// Everything needed to recover work by hand: the document, its source, and
// any typed values not yet valid.
export const recoveryJson = (input: {
  readonly hash: string
  readonly revision: number
  readonly document: Article
  readonly pending: Readonly<Record<string, string>>
}): string =>
  JSON.stringify(
    {
      sourceRevision: SOURCE_REVISION,
      sourceHash: input.hash,
      expectedRevision: input.revision,
      document: input.document,
      uncommittedFieldValues: input.pending
    },
    null,
    2
  )

// A field's label, numbered in reading order.
export const fieldLabel = (field: Field, index: number): string => {
  if (field.path[0] === "summary") return "Summary"
  const leaf = field.path.at(-1)
  const name = leaf === "url"
    ? "Link destination"
    : leaf === "alt"
    ? "Image description"
    : leaf === "caption"
    ? "Caption"
    : leaf === "level"
    ? "Heading level"
    : leaf === "ordered"
    ? "Numbered list"
    : "Text"
  return `${name} ${index + 1}`
}
