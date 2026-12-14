import { Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Component, UiSchema } from "effect/ui"
import { Me } from "../queries/Me.ts"
import { SessionClient } from "../services/SessionClient.ts"

// Who is signed in, as every reader sees it.
export const SessionState = UiSchema.TaggedEnum({
  Loading: {},
  SignedOut: {},
  SignedIn: { email: Schema.String, readings: Schema.Int }
})
export type SessionState = typeof SessionState.Type

export const SessionMessage = UiSchema.TaggedEnum({
  ChangedMe: { state: SessionState }
})

// The app-wide session provider. Hosted on the root with `Component.provide`,
// it follows the `Me` query and shares the result, so any component can ask
// "who is signed in?" with `reads: { session: Session }`. Sign-in and sign-out
// invalidate `SessionTag`, which refetches `Me` and updates every reader.
const SessionNoDeps = Component.define({
  name: "Session",
  model: Schema.Struct({ state: SessionState }),
  message: SessionMessage,
  queries: {
    me: {
      query: Me,
      args: () => ({}),
      onChange: (result) =>
        AsyncResult.isSuccess(result)
          ? SessionMessage.ChangedMe({
            state: result.value.email === null
              ? SessionState.SignedOut()
              : SessionState.SignedIn({ email: result.value.email, readings: result.value.readings })
          })
          // A failed lookup reads as signed out, so the page never hangs on it.
          : AsyncResult.isFailure(result)
          ? SessionMessage.ChangedMe({ state: SessionState.SignedOut() })
          : undefined
    }
  },
  shares: { value: ({ model }) => model.state, schema: SessionState, receives: [] }
}).make({
  init: () => ({ state: SessionState.Loading() }),
  update: { ChangedMe: (_, { state }) => ({ state }) }
})

// The headless provider, and the Layer its `Me` query needs. The root hosts
// both: `Component.provide(App, [Session, SessionLayer])`.
export const Session = SessionNoDeps
export const SessionLayer = Me.layer.pipe(Layer.provide(SessionClient.layer))
