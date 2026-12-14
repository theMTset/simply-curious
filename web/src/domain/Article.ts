import { Effect, Schema } from "effect"

// A written article, as the old site stored it: a title, a summary and
// blocks of rich text. The bodies are static JSON files, carried over
// unchanged.

export type Inline =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "em" | "strong"; readonly children: ReadonlyArray<Inline> }
  | { readonly kind: "link"; readonly url: string; readonly children: ReadonlyArray<Inline> }

const InlineChildren = Schema.Array(Schema.suspend((): Schema.Codec<Inline> => Inline))

export const Inline: Schema.Codec<Inline> = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("text"), text: Schema.String }),
  Schema.Struct({ kind: Schema.Literals(["em", "strong"]), children: InlineChildren }),
  Schema.Struct({ kind: Schema.Literal("link"), url: Schema.String, children: InlineChildren })
])

export const Block = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("heading"), level: Schema.Literals([2, 3]), children: Schema.Array(Inline) }),
  Schema.Struct({ kind: Schema.Literal("paragraph"), children: Schema.Array(Inline) }),
  Schema.Struct({
    kind: Schema.Literal("list"),
    ordered: Schema.optional(Schema.Boolean),
    items: Schema.Array(Schema.Array(Inline))
  }),
  Schema.Struct({
    kind: Schema.Literal("figure"),
    id: Schema.String,
    path: Schema.String,
    alt: Schema.String,
    caption: Schema.String
  })
])
export type Block = typeof Block.Type

export const Article = Schema.Struct({
  id: Schema.String,
  slug: Schema.String,
  title: Schema.String,
  summary: Schema.String,
  category: Schema.String,
  subcategory: Schema.String,
  aliases: Schema.String,
  kind: Schema.Literals(["ordinary", "feature"]),
  blocks: Schema.Array(Block)
})
export type Article = typeof Article.Type

// The old site's canonical form: keys sorted at every level, no spaces.
export const canonicalJson = (value: unknown): string => {
  const order = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(order)
      : v !== null && typeof v === "object"
      ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, order((v as Record<string, unknown>)[k])]))
      : v
  return JSON.stringify(order(value))
}

// The SHA-256 of a value's canonical JSON, in hex. Article files are named by
// it, so a fetched body can be checked against the name the catalog gave.
export const fingerprint = (value: unknown): Effect.Effect<string> =>
  Effect.promise(async () => {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonicalJson(value)))
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("")
  })
