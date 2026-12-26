import "./AccountMenu.css"
import { Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, UiHttpApi, UiSchema } from "effect/ui"
import { Html, HtmlCommand, HtmlSubscription } from "effect/ui/html"
import { AuthApi, LINK_MINUTES } from "#domain/Auth"
import { AppRoute } from "#routes"
import { AuthStatus } from "../queries/AuthStatus.ts"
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
  ClickedAccount: {},
  ClickedClose: {},
  ClickedPanelLink: {},
  ChangedPath: {},
  PressedEscape: {},
  EnteredMenu: {},
  LeftMenu: {},
  ReleasedPointerOutside: {},
  MovedFocusOut: {},
  UpdatedEmail: { email: Schema.String },
  SubmittedEmailForm: {},
  SucceededRequestLink: { to: Schema.String, testLink: Schema.NullOr(Schema.String) },
  FailedRequestLink: { reason: Schema.String },
  ClickedSignOut: {},
  CompletedSignOut: {},
  CompletedFocus: {}
})

// Only the sign-in request's own errors carry a message for people. Anything
// else (offline, a platform error page) is a client error whose message is
// for developers, e.g. "StatusCodeError (503)".
const SAYS = new Set(["InvalidEmail", "TooManyLinks", "SignInUnavailable"])
const reasonOf = (error: { readonly _tag: string }) =>
  SAYS.has(error._tag) && "message" in error && typeof error.message === "string"
    ? error.message
    : "Something went wrong. Please try again."

// While email isn't set up (`GET /api/auth/status` says so), the panel says
// sign-in opens soon instead of offering a form that can only fail.
export const SIGN_IN_SOON = {
  title: "Sign-in opens soon",
  text: "Email sign-in isn't switched on yet. Everything else is open without an account: practice, the archive and the Map.",
  link: "See what's ready now"
} as const

// Focus goes into the panel when it opens and back to the button when it
// closes, so keyboard and screen-reader users never lose their place.
const SignInButton = Html.ref("AccountMenu.signIn", "button")
const AccountButton = Html.ref("AccountMenu.account", "button")
const EmailInput = Html.ref("AccountMenu.email", "input")
const SoonLink = Html.ref("AccountMenu.soon", "a")
const DashboardLink = Html.ref("AccountMenu.dashboard", "a")
const focused = () => AccountMessage.CompletedFocus()
const PANEL_ID = "sign-in-panel"
const ACCOUNT_PANEL_ID = "account-panel"

// The account in the header: "Sign in" with a panel for the email link, or,
// signed in, a round button with the member's initial and a small menu
// (their address, Dashboard, Settings, Sign out). Who is signed in comes
// from the app-wide `Session`; asking for a link and signing out are
// Commands. Signing out invalidates `SessionTag`, so `Me` refetches and every
// reader updates. A panel closes on Escape, its Close or the button, a press
// outside, focus leaving it, and a new page (Back included).
const AccountMenuBare = Html.component({
  name: "AccountMenu",
  // The path of the page shown, so a new page closes the panel.
  props: Schema.Struct({ path: Schema.String }),
  model: Schema.Struct({ open: Schema.Boolean, email: Schema.String, status: Status, pointerIn: Schema.Boolean }),
  message: AccountMessage,
  reads: { session: Session },
  queries: {
    // Asked only of signed-out visitors, who are the ones who'd sign in.
    signIn: { query: AuthStatus, args: ($) => $.reads.session._tag === "SignedOut" ? {} : undefined }
  }
}).make({
  init: () => ({ open: false, email: "", status: Status.Idle(), pointerIn: false }),
  onPropsChange: (props, previous) => props.path === previous.path ? undefined : AccountMessage.ChangedPath(),
  update: ($, message) => {
    const signedIn = $.reads.session._tag === "SignedIn"
    const button = signedIn ? AccountButton : SignInButton
    const close = () => $.evolve({ open: false, status: Status.Idle() })
    const closeAndFocus = () => close().run(HtmlCommand.focus(button, focused))
    // Where focus goes as a panel opens: the form, the note that sign-in
    // opens soon, or the account menu's first link.
    const focusOnOpen = () =>
      signedIn
        ? HtmlCommand.focus(DashboardLink, focused)
        : AsyncResult.isSuccess($.queries.signIn) && !$.queries.signIn.value.available
        ? HtmlCommand.focus(SoonLink, focused)
        : HtmlCommand.focus(EmailInput, focused)
    return AccountMessage.match(message, {
      ClickedSignIn: () => $.model.open ? close() : $.evolve({ open: true }).run(focusOnOpen()),
      ClickedAccount: () => $.model.open ? close() : $.evolve({ open: true }).run(focusOnOpen()),
      ClickedClose: () => closeAndFocus(),
      // Following a link: the router moves focus to the new page.
      ClickedPanelLink: () => close(),
      // The router moves focus to the new page.
      ChangedPath: () => $.model.open ? close() : $.model,
      PressedEscape: () => $.model.open ? closeAndFocus() : $.model,
      EnteredMenu: () => $.evolve({ pointerIn: true }),
      LeftMenu: () => $.evolve({ pointerIn: false }),
      ReleasedPointerOutside: () => $.model.open && !$.model.pointerIn ? close() : $.model,
      // Focus leaving by the keyboard. A press inside the panel can drop
      // focus to the page, and the busy button drops it as it's disabled:
      // neither closes it.
      MovedFocusOut: () => $.model.open && !$.model.pointerIn ? close() : $.model,
      UpdatedEmail: ({ email }) => $.evolve({ email }),
      SubmittedEmailForm: () => {
        const to = $.model.email.trim()
        return to === ""
          ? $.model
          : $.evolve({ status: Status.Sending() }).run(
            RequestLink.make({ payload: { email: to } }).pipe(
              Command.match({
                onSuccess: (result) => AccountMessage.SucceededRequestLink({ to, testLink: result.testLink }),
                onFailure: (error) => AccountMessage.FailedRequestLink({ reason: reasonOf(error) })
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
      CompletedSignOut: () => $.evolve({ open: false, email: "", status: Status.Idle() }),
      CompletedFocus: () => $.model
    })
  },
  subscriptions: ({ model }) =>
    model.open
      ? [HtmlSubscription.onDocument("pointerup", () => model.pointerIn ? undefined : AccountMessage.ReleasedPointerOutside())]
      : [],
  view: (h, model) => {
    const session = h.reads.session
    // Escape closes a panel from anywhere in the menu, its button included.
    const frame = h.div.class("account")
      .on("keydown", ({ key }) => key === "Escape" ? AccountMessage.PressedEscape() : undefined)
      .on("pointerenter", AccountMessage.EnteredMenu())
      .on("pointerleave", AccountMessage.LeftMenu())
      .on("focusout", ({ within, disabled }) => within || disabled ? undefined : AccountMessage.MovedFocusOut())
    if (session._tag === "Loading") return h.div.class("account")
    if (session._tag === "SignedIn") {
      const initial = session.email.slice(0, 1).toUpperCase()
      return frame.children(
        h.button.class("account-button").ref(AccountButton).attr("type", "button")
          .attr("aria-label", `Account: ${session.email}`)
          .attr("aria-expanded", `${model.open}`)
          .attr("aria-controls", model.open ? ACCOUNT_PANEL_ID : undefined)
          .on("click", AccountMessage.ClickedAccount())
          .children(h.span.class("account-avatar").attr("aria-hidden", "true").children(initial)),
        model.open && h.div.class("account-panel account-menu").id(ACCOUNT_PANEL_ID).children(
          h.p.class("account-signed-in").children(
            h.span.class("account-label").children("Signed in as"),
            h.span.class("account-email").children(session.email)
          ),
          h.ul.class("account-links").attr("aria-label", "Your account").children(
            h.li(h.a.class("account-link").ref(DashboardLink).attr("href", AppRoute.Dashboard.href()).on("click", AccountMessage.ClickedPanelLink()).children("Dashboard")),
            h.li(h.a.class("account-link").attr("href", AppRoute.Settings.href()).on("click", AccountMessage.ClickedPanelLink()).children("Settings"))
          ),
          h.button.class("account-link account-signout").attr("type", "button").on("click", AccountMessage.ClickedSignOut()).children("Sign out")
        )
      )
    }
    const signIn = h.button.class("sign-in-button").ref(SignInButton).attr("type", "button")
      .attr("aria-expanded", `${model.open}`)
      .attr("aria-controls", model.open ? PANEL_ID : undefined)
      .on("click", AccountMessage.ClickedSignIn())
      .children(
        h.svg.class("icon").attrs({
          viewBox: "0 0 24 24",
          width: "20",
          height: "20",
          fill: "none",
          stroke: "currentColor",
          "stroke-width": "1.5",
          "stroke-linecap": "round",
          "aria-hidden": "true"
        }).children(
          h.circle.attrs({ cx: "12", cy: "8", r: "3.5" }),
          h.path.attr("d", "M4.5 20c0-4 3.4-6.5 7.5-6.5s7.5 2.5 7.5 6.5")
        ),
        h.span.class("sign-in-label").children("Sign in")
      )
    if (!model.open) return frame.children(signIn)
    const sending = model.status._tag === "Sending"
    const signInStatus = h.queries.signIn
    const unavailable = AsyncResult.isSuccess(signInStatus) && !signInStatus.value.available
    return frame.children(
      signIn,
      h.div.class("account-panel").id(PANEL_ID).children(
        unavailable
          ? h.div.class("sign-in-soon").children(
            h.p.class("sign-in-soon-title").children(SIGN_IN_SOON.title),
            h.p.class("account-note").children(SIGN_IN_SOON.text),
            h.p.class("account-note").children(
              h.a.ref(SoonLink).attr("href", AppRoute.About.href()).on("click", AccountMessage.ClickedPanelLink()).children(SIGN_IN_SOON.link)
            )
          )
          : h.form.class("account-form")
            .attr("aria-label", "Sign in by email")
            .on("submit", AccountMessage.SubmittedEmailForm())
            .children(
              h.label.attr("for", "sign-in-email").children("Email"),
              h.input.id("sign-in-email").ref(EmailInput).attr("type", "email").attr("autocomplete", "email").attr("placeholder", "you@example.com").attr("required", "")
                .value(model.email)
                .on("input", ({ value }) => AccountMessage.UpdatedEmail({ email: value })),
              h.div.class("account-actions").children(
                h.button.class("button").disabled(sending).attr("aria-busy", sending ? "true" : undefined).children(sending ? "Sending…" : "Email me a link"),
                h.button.class("link-button").attr("type", "button").on("click", AccountMessage.ClickedClose()).children("Cancel")
              )
            ),
        model.status._tag === "Sent" &&
          (model.status.testLink === null
            ? h.p.attr("role", "status").class("account-note").children(
              `Check ${model.status.to} for your sign-in link. It works once and expires in ${LINK_MINUTES} minutes.`
            )
            : h.p.attr("role", "status").class("account-note").children(
              "Email sending isn't set up yet, so here is your link: ",
              // rel="external": a full page load, so the router doesn't take
              // the /api link for one of its own pages.
              h.a.attr("href", model.status.testLink).attr("rel", "external").children("sign in now")
            )),
        model.status._tag === "Failed" && h.p.attr("role", "alert").class("account-note").children(model.status.reason)
      )
    )
  }
})

export const AccountMenu = AccountMenuBare.pipe(
  Component.provide(
    Layer.mergeAll(RequestLink.layer, SignOut.layer, AuthStatus.layer).pipe(Layer.provide(SessionClient.layer))
  )
)
