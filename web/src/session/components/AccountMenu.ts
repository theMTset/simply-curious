import { Layer, Schema } from "effect"
import { Command, Component, UiHttpApi, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import { AuthApi, LINK_MINUTES } from "#domain/Auth"
import { AppRoute } from "#routes"
import { SessionTag } from "../queries/Me.ts"
import { SessionClient } from "../services/SessionClient.ts"
import { Session } from "./Session.ts"

class RequestLink extends UiHttpApi.CommandService<RequestLink>()("session/RequestLink", {
  api: AuthApi,
  client: SessionClient,
  group: "auth",
  endpoint: "requestLink"
}) {}

class SignOut extends UiHttpApi.CommandService<SignOut>()("session/SignOut", {
  api: AuthApi,
  client: SessionClient,
  group: "auth",
  endpoint: "signOut",
  invalidates: () => [SessionTag]
}) {}

const Status = UiSchema.TaggedEnum({
  Idle: {},
  Sending: {},
  // `testLink` is set only while email sending isn't configured yet.
  Sent: { to: Schema.String, testLink: Schema.NullOr(Schema.String) },
  Failed: { reason: Schema.String }
})

export const AccountMessage = UiSchema.TaggedEnum({
  ClickedSignIn: {},
  ClickedClose: {},
  PressedEscape: {},
  UpdatedEmail: { email: Schema.String },
  SubmittedEmailForm: {},
  SucceededRequestLink: { to: Schema.String, testLink: Schema.NullOr(Schema.String) },
  FailedRequestLink: { reason: Schema.String },
  ClickedSignOut: {},
  CompletedSignOut: {}
})

// Only the sign-in request's own errors carry a message for people. Anything
// else (offline, a platform error page) is a client error whose message is
// for developers, e.g. "StatusCodeError (503)".
const SAYS = new Set(["InvalidEmail", "TooManyLinks", "SignInUnavailable"])
const reasonOf = (error: { readonly _tag: string }) =>
  SAYS.has(error._tag) && "message" in error && typeof error.message === "string"
    ? error.message
    : "Something went wrong. Please try again."

// Focus goes into the panel when it opens and back to the button when it
// closes, so keyboard and screen-reader users never lose their place.
const SignInButton = Html.ref("AccountMenu.signIn", "button")
const EmailInput = Html.ref("AccountMenu.email", "input")
const focusButton = HtmlCommand.focus(SignInButton, () => Component.noop)
const focusEmail = HtmlCommand.focus(EmailInput, () => Component.noop)
const PANEL_ID = "sign-in-panel"

// Sign-in by email link. Who is signed in comes from the app-wide `Session`;
// asking for a link and signing out are Commands. Signing out invalidates
// `SessionTag`, so `Me` refetches and every reader updates.
const AccountMenuBare = Html.component({
  name: "AccountMenu",
  model: Schema.Struct({ open: Schema.Boolean, email: Schema.String, status: Status }),
  message: AccountMessage,
  reads: { session: Session }
}).make({
  init: () => ({ open: false, email: "", status: Status.Idle() }),
  update: ($, message) =>
    AccountMessage.match(message, {
      ClickedSignIn: () =>
        $.model.open
          ? $.evolve({ open: false, status: Status.Idle() })
          : $.evolve({ open: true }).run(focusEmail),
      ClickedClose: () => $.evolve({ open: false, status: Status.Idle() }).run(focusButton),
      PressedEscape: () => $.model.open ? $.evolve({ open: false, status: Status.Idle() }).run(focusButton) : $.model,
      UpdatedEmail: ({ email }) => $.evolve({ email }),
      SubmittedEmailForm: () => {
        const to = $.model.email.trim()
        return to === ""
          ? $.model
          : $.evolve({ status: Status.Sending() }).run(
            RequestLink.make({ payload: { email: to } }).pipe(
              Command.match({
                onSuccess: (result) => AccountMessage.SucceededRequestLink({ to, testLink: result.testLink }),
                onFailure: (error) =>
                  AccountMessage.FailedRequestLink({
                    reason: reasonOf(error)
                  })
              })
            )
          )
      },
      SucceededRequestLink: ({ to, testLink }) => $.evolve({ status: Status.Sent({ to, testLink }) }),
      FailedRequestLink: ({ reason }) => $.evolve({ status: Status.Failed({ reason }) }),
      ClickedSignOut: () =>
        $.run(SignOut.make({}).pipe(Command.match({
          onSuccess: () => AccountMessage.CompletedSignOut(),
          onFailure: () => AccountMessage.CompletedSignOut()
        }))),
      CompletedSignOut: () => $.evolve({ open: false, email: "", status: Status.Idle() })
    }),
  view: (h, model) => {
    const session = h.reads.session
    if (session._tag === "Loading") return h.div.class("account")
    if (session._tag === "SignedIn") {
      return h.div.class("account").children(
        // The address links to the dashboard, so the header stays one line.
        h.a.class("account-email").attr("href", AppRoute.Dashboard.href())
          .attr("aria-label", `${session.email}: your dashboard`)
          .children(session.email),
        h.button.class("link-button").on("click", AccountMessage.ClickedSignOut()).children("Sign out")
      )
    }
    const signIn = h.button.class("link-button").ref(SignInButton)
      .attr("aria-expanded", `${model.open}`)
      .attr("aria-controls", model.open ? PANEL_ID : undefined)
      .on("click", AccountMessage.ClickedSignIn())
      .children("Sign in")
    if (!model.open) return h.div.class("account").children(signIn)
    const sending = model.status._tag === "Sending"
    // Escape closes the panel from anywhere in the menu, the Sign in button
    // included.
    return h.div.class("account")
      .on("keydown", ({ key }) => key === "Escape" ? AccountMessage.PressedEscape() : undefined)
      .children(signIn, h.div.class("account-panel").id(PANEL_ID).children(
      h.form.class("account-form")
        .attr("aria-label", "Sign in by email")
        .on("submit", AccountMessage.SubmittedEmailForm())
        .children(
          h.label.attr("for", "sign-in-email").children("Email"),
          h.input.id("sign-in-email").ref(EmailInput).attr("type", "email").attr("autocomplete", "email").attr("placeholder", "you@example.com").attr("required", "")
            .value(model.email)
            .on("input", ({ value }) => AccountMessage.UpdatedEmail({ email: value })),
          h.button.class("button").disabled(sending).children(sending ? "Sending…" : "Email me a link"),
          h.button.class("link-button").attr("type", "button").on("click", AccountMessage.ClickedClose()).children("Cancel")
        ),
      model.status._tag === "Sent" &&
        (model.status.testLink === null
          ? h.p.attr("role", "status").class("account-note").children(
            `Check ${model.status.to} for your sign-in link. It works once and expires in ${LINK_MINUTES} minutes.`
          )
          : h.p.attr("role", "status").class("account-note").children(
            "Email sending isn't set up yet, so here is your link: ",
            h.a.attr("href", model.status.testLink).children("sign in now")
          )),
      model.status._tag === "Failed" && h.p.attr("role", "alert").class("account-note").children(model.status.reason)
    ))
  }
})

export const AccountMenu = AccountMenuBare.pipe(Component.provide(Layer.mergeAll(RequestLink.layer, SignOut.layer).pipe(Layer.provide(SessionClient.layer))))
