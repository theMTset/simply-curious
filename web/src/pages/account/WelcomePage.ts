// The welcome step: a new account's first sign-in lands here (the sign-in
// link's verify redirects to /welcome only when it made the account). It
// shows the calibration pool setting (phase 5b step 9), on by default:
// the member can turn it off, or keep it, and go on either way. They can
// change it later in Settings. Loaded on demand.
import "./Account.css"
import { Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, Head, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { PoolChoice, type PoolSaving } from "#account/components/PoolChoice"
import { Pool, SavePool } from "#account/queries/Profile"
import { AccountClient } from "#account/services/AccountClient"
import { AppRoute } from "#routes"
import { Session } from "#session/components/Session"

export const WelcomeMessage = UiSchema.TaggedEnum({
  ToggledInPool: {},
  SucceededSavePool: { inPool: Schema.Boolean },
  FailedSavePool: {}
})
export type WelcomeMessage = typeof WelcomeMessage.Type

export const WelcomeModel = Schema.Struct({
  // The member's latest saved choice, once they change it here; null shows
  // the loaded one (on, unless they turned it off before).
  inPool: Schema.NullOr(Schema.Boolean),
  saving: Schema.Literals(["idle", "saving", "saved", "failed"])
})

export const WelcomePageNoDeps = Html.component({
  name: "WelcomePage",
  model: WelcomeModel,
  message: WelcomeMessage,
  reads: { session: Session },
  queries: {
    pool: {
      query: Pool,
      args: ({ reads }) => reads.session._tag === "SignedIn" ? {} : undefined,
      dropPrevious: true
    }
  }
}).make({
  init: () => ({ inPool: null, saving: "idle" as const }),
  update: ($, message) =>
    WelcomeMessage.match(message, {
      ToggledInPool: () => {
        const loaded = AsyncResult.isSuccess($.queries.pool) ? $.queries.pool.value.inPool : null
        const current = $.model.inPool ?? loaded
        if (current === null || $.model.saving === "saving") return $.model
        return $.evolve({ saving: "saving" as const }).run(
          SavePool.make({ payload: { inPool: !current } }).pipe(Command.match({
            onSuccess: (saved) => WelcomeMessage.SucceededSavePool({ inPool: saved.inPool }),
            onFailure: () => WelcomeMessage.FailedSavePool()
          }))
        )
      },
      SucceededSavePool: ({ inPool }) => $.evolve({ inPool, saving: "saved" as const }),
      FailedSavePool: () => $.evolve({ saving: "failed" as const })
    }),
  head: () => [Head.title("Welcome")],
  view: (h, model) => {
    const session = h.reads.session
    const title = h.h1("Welcome to Simply Curious")
    if (session._tag !== "SignedIn") {
      return h.section.class("page account-page").children(
        title,
        session._tag === "Loading"
          ? h.p.class("muted").attr("role", "status").children("Checking whether you're signed in…")
          : h.div.class("account-card").children(
            h.h2("Sign in to get started"),
            h.p("Choose Sign in at the top of the page and we'll email you a link. No password needed.")
          )
      )
    }
    const saving: PoolSaving = model.saving === "failed"
      ? { failed: "Your choice couldn't be saved. Check your connection, then try again." }
      : model.saving
    return h.section.class("page account-page").children(
      title,
      h.p.class("lede").children("You're signed in. One choice before you go on: keep it or change it now, or any time later in Settings."),
      h.section.class("account-card").attr("aria-labelledby", "pool-title").children(
        h.h2.id("pool-title").children("Calibration pool"),
        h.p("Members are in the pool by default, so the community can calibrate one another as well as ideas."),
        AsyncResult.match(h.queries.pool, {
          onInitial: () => h.p.class("muted").attr("role", "status").children("Loading your choice…"),
          onFailure: () => h.p.attr("role", "alert").children("Your choice couldn't be loaded. You can set it in Settings."),
          onSuccess: ({ value }) =>
            PoolChoice(h, { inPool: model.inPool ?? value.inPool, saving, toggled: WelcomeMessage.ToggledInPool() })
        })
      ),
      h.p.children(h.a.class("button secondary").attr("href", AppRoute.Sessions.href()).children("Start a calibration session")),
      h.p.children(h.a.class("button").attr("href", AppRoute.Dashboard.href()).children("Continue to your dashboard"))
    )
  }
})

export const WelcomePage = WelcomePageNoDeps.pipe(
  Component.provide(Layer.mergeAll(Pool.layer, SavePool.layer).pipe(Layer.provide(AccountClient.layer)))
)
