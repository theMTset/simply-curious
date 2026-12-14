import { Context, Effect, Layer } from "effect"

// Where the topic editor keeps its copies: this browser's local storage. A
// read or write that the browser refuses (private mode, storage full) fails.
export class LocalCopies extends Context.Service<LocalCopies, {
  readonly read: (key: string) => Effect.Effect<string | null, StorageRefused>
  readonly write: (key: string, value: string) => Effect.Effect<void, StorageRefused>
}>()("editor/LocalCopies") {
  static readonly layer = Layer.succeed(LocalCopies)({
    read: (key) => Effect.try({ try: () => globalThis.localStorage.getItem(key), catch: () => new StorageRefused() }),
    write: (key, value) => Effect.try({ try: () => globalThis.localStorage.setItem(key, value), catch: () => new StorageRefused() })
  })

  // An in-memory store, for tests.
  static memory = (entries: Map<string, string> = new Map()) =>
    Layer.succeed(LocalCopies)({
      read: (key) => Effect.succeed(entries.get(key) ?? null),
      write: (key, value) => Effect.sync(() => void entries.set(key, value))
    })
}

export class StorageRefused {
  readonly _tag = "StorageRefused"
}
