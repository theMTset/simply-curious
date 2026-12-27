// "How you muscle test" on the settings page (Matt, 2026-12-26): the
// member's method, kept on their profile and recorded with each reading
// they make from then on. The walkthrough's method step sets it too.
import { Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { SaveTestingMethod, TestingMethodQuery } from "#account/queries/Profile"
import { AccountClient } from "#account/services/AccountClient"
import { TESTING_METHODS, TestingMethod } from "#domain/testingMethod"

const MethodMessage = UiSchema.TaggedEnum({
  Picked: { value: Schema.String },
  Saved: { method: Schema.NullOr(TestingMethod) },
  Failed: {}
})

const NONE = ""
const isMethod = Schema.is(TestingMethod)

export const MethodSettingNoDeps = Html.component({
  name: "MethodSetting",
  model: Schema.Struct({ picked: Schema.NullOr(Schema.String), status: Schema.String }),
  message: MethodMessage,
  queries: { method: { query: TestingMethodQuery, args: () => ({}) } }
}).make({
  init: () => ({ picked: null, status: "" }),
  update: ($, message) =>
    MethodMessage.match(message, {
      Picked: ({ value }) =>
        $.evolve({ picked: value, status: "Saving…" }).run(
          SaveTestingMethod.make({ payload: { method: isMethod(value) ? value : null } }).pipe(Command.match({
            onSuccess: (saved) => MethodMessage.Saved({ method: saved.method }),
            onFailure: () => MethodMessage.Failed()
          }))
        ),
      Saved: ({ method }) => $.evolve({ picked: method ?? NONE, status: "Saved." }),
      Failed: () => $.evolve({ status: "Your choice couldn't be saved. Check your connection, then try again." })
    }),
  view: (h, model) =>
    h.section.class("account-card").attr("aria-labelledby", "method-title").children(
      h.h2.id("method-title").children("How you muscle test"),
      h.p("People test in different ways. Your choice is saved with each reading you make from now on, so we can compare methods later."),
      AsyncResult.match(h.queries.method, {
        onInitial: () => h.p.class("muted").attr("role", "status").children("Loading…"),
        onFailure: () => h.p.attr("role", "alert").children("Your choice couldn't be loaded. Reload the page to try again."),
        onSuccess: ({ value }) =>
          h.div.children(
            h.label.attr("for", "testing-method").children("My method"),
            h.select.id("testing-method").value(model.picked ?? value.method ?? NONE)
              .on("change", ({ value: picked }) => MethodMessage.Picked({ value: picked }))
              .children(
                h.option.key("none").attr("value", NONE).children("Not chosen"),
                TESTING_METHODS.map((m) => h.option.key(m.id).attr("value", m.id).children(m.label))
              ),
            h.p.attr("role", "status").children(model.status)
          )
      })
    )
})

export const MethodSetting = MethodSettingNoDeps.pipe(
  Component.provide(Layer.mergeAll(TestingMethodQuery.layer, SaveTestingMethod.layer).pipe(Layer.provide(AccountClient.layer)))
)
