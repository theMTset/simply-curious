// Settings: the signed-in member's profile and sessions. Loaded on demand.
import "./Account.css"
import { VoiceSetting } from "#readings/VoiceAnswers"
import { Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, Head, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import { PoolChoice, type PoolSaving } from "#account/components/PoolChoice"
import {
  CalibrationSetup,
  NavigationRunsChoice,
  Pool,
  Profile,
  ProfileVisibility,
  ReadingsVisibility,
  SaveNavigationRunsChoice,
  SavePool,
  SaveProfile,
  SaveProfileVisibility,
  SaveReadingsVisibility,
  SignOutEverywhere
} from "#account/queries/Profile"
import { AccountClient } from "#account/services/AccountClient"
import { Profile as ProfileSchema, PROFILE_LIMITS, profileProblem, ProfileVisibility as VisibilitySchema } from "#domain/Account"
import { precisionLabel } from "#domain/narrowing"
import { type SessionDefaults, SITE_SESSION_DEFAULTS } from "#domain/sessionDefaults"
import { AppRoute } from "#routes"
import { Session } from "#session/components/Session"

const Field = Schema.Literals(["firstName", "username", "location", "bio"])
type Field = typeof Field.Type

const fields: ReadonlyArray<{ readonly field: Field; readonly label: string; readonly hint: string }> = [
  { field: "firstName", label: "First name", hint: "How you'd like to be greeted." },
  { field: "username", label: "Username", hint: "3 to 20 lowercase letters, numbers or underscores. Optional." },
  { field: "location", label: "Location", hint: "A city or region, if you'd like to share it." },
  { field: "bio", label: "About you", hint: "A few words about what you're curious about." }
]

// The choice of who sees each field, labelled for each checkbox.
const showLabels: Record<Field, string> = {
  firstName: "Show my first name",
  username: "Show my username",
  location: "Show my location",
  bio: "Show my about you"
}

export const VISIBILITY_HINT =
  "Others see your username if you show it, else your first name if you show that, else \"A member\", wherever your name appears: conversations, replies, proposals, events you add and public readings. Your location and about you show only on your public profile, which others reach by your username when you show it. A hidden username can't be used to find you or to add you to a conversation; you can still ask to join one. You always see all of your own fields here."

export const KEEP_RUNS_LABEL = "Keep my past navigations on my dashboard"
export const KEEP_RUNS_HINT =
  "On by default. Lists each finished navigation on your dashboard, with the issue you named and the article it found, seen only by you. Off, the issue is deleted from the server as soon as each navigation ends, and the rest of the navigation after a day. Either way, a navigation you leave unfinished is deleted after a day without an answer."
export const FORGET_RUNS_WARNING =
  "Turning this off deletes the issues of all your past navigations from the server now, and the rest of each navigation once it's a day old. This can't be undone."

export const SaveStatus = UiSchema.TaggedEnum({
  Idle: {},
  Saving: {},
  Saved: {},
  Failed: { reason: Schema.String }
})

export const SettingsMessage = UiSchema.TaggedEnum({
  UpdatedField: { field: Field, value: Schema.String },
  SubmittedProfileForm: {},
  ClickedCancelEdits: {},
  SucceededSaveProfile: {},
  FailedSaveProfile: { reason: Schema.String },
  ToggledReadingsPublic: {},
  SucceededSaveReadingsVisibility: { public: Schema.Boolean },
  FailedSaveReadingsVisibility: {},
  ToggledShowField: { field: Field },
  SucceededSaveShow: { visibility: VisibilitySchema },
  FailedSaveShow: {},
  ToggledKeepRuns: {},
  ConfirmedForgetRuns: {},
  CancelledForgetRuns: {},
  SucceededSaveKeepRuns: { keep: Schema.Boolean },
  FailedSaveKeepRuns: {},
  ToggledInPool: {},
  SucceededSavePool: { inPool: Schema.Boolean },
  FailedSavePool: {},
  ClickedSignOutEverywhere: {},
  CompletedSignOutEverywhere: {}
})
export type SettingsMessage = typeof SettingsMessage.Type

export const SettingsModel = Schema.Struct({
  // null until the member edits: the form shows the saved profile.
  draft: Schema.NullOr(ProfileSchema),
  status: SaveStatus,
  // The member's latest saved choice on public readings, once they change
  // it here; null shows the loaded one.
  readingsPublic: Schema.NullOr(Schema.Boolean),
  visibilityStatus: SaveStatus,
  // The member's latest saved choice on the calibration pool, once they
  // change it here; null shows the loaded one.
  inPool: Schema.NullOr(Schema.Boolean),
  poolStatus: SaveStatus,
  // Which fields others see, once changed here; null shows the loaded one.
  show: Schema.NullOr(VisibilitySchema),
  showStatus: SaveStatus,
  // Whether past navigations are kept, once changed here; null shows the
  // loaded one. `confirmingForget` while the member is asked to confirm
  // turning it off, which deletes their kept issues.
  keepRuns: Schema.NullOr(Schema.Boolean),
  keepRunsStatus: SaveStatus,
  confirmingForget: Schema.Boolean,
  signingOut: Schema.Boolean
})

const Title = Html.ref("Settings.title", "h1")
const focusTitle = HtmlCommand.focus(Title, () => Component.noop)
const ForgetButton = Html.ref("Settings.forgetRuns", "button")
const focusForget = HtmlCommand.focus(ForgetButton, () => Component.noop)
const KeepRunsBox = Html.ref("Settings.keepRuns", "input")
const focusKeepRuns = HtmlCommand.focus(KeepRunsBox, () => Component.noop)

export const SettingsPageNoDeps = Html.component({
  name: "SettingsPage",
  model: SettingsModel,
  message: SettingsMessage,
  reads: { session: Session },
  queries: {
    profile: {
      query: Profile,
      args: ({ reads }) => reads.session._tag === "SignedIn" ? {} : undefined,
      dropPrevious: true
    },
    readingsVisibility: {
      query: ReadingsVisibility,
      args: ({ reads }) => reads.session._tag === "SignedIn" ? {} : undefined,
      dropPrevious: true
    },
    setup: {
      query: CalibrationSetup,
      args: ({ reads }) => reads.session._tag === "SignedIn" ? {} : undefined,
      dropPrevious: true
    },
    pool: {
      query: Pool,
      args: ({ reads }) => reads.session._tag === "SignedIn" ? {} : undefined,
      dropPrevious: true
    },
    visibility: {
      query: ProfileVisibility,
      args: ({ reads }) => reads.session._tag === "SignedIn" ? {} : undefined,
      dropPrevious: true
    },
    keepRuns: {
      query: NavigationRunsChoice,
      args: ({ reads }) => reads.session._tag === "SignedIn" ? {} : undefined,
      dropPrevious: true
    }
  }
}).make({
  init: () => ({
    draft: null,
    status: SaveStatus.Idle(),
    readingsPublic: null,
    visibilityStatus: SaveStatus.Idle(),
    inPool: null,
    poolStatus: SaveStatus.Idle(),
    show: null,
    showStatus: SaveStatus.Idle(),
    keepRuns: null,
    keepRunsStatus: SaveStatus.Idle(),
    confirmingForget: false,
    signingOut: false
  }),
  update: ($, message) => {
    const saved = AsyncResult.isSuccess($.queries.profile) ? $.queries.profile.value : null
    const saveKeep = (keep: boolean) =>
      $.evolve({ keepRunsStatus: SaveStatus.Saving(), confirmingForget: false }).run(
        SaveNavigationRunsChoice.make({ payload: { keep } }).pipe(Command.match({
          onSuccess: (saved) => SettingsMessage.SucceededSaveKeepRuns({ keep: saved.keep }),
          onFailure: () => SettingsMessage.FailedSaveKeepRuns()
        }))
      )
    const couldntSave = "Your choice couldn't be saved. Check your connection, then try again."
    return SettingsMessage.match(message, {
      UpdatedField: ({ field, value }) => {
        const base = $.model.draft ?? saved
        return base === null ? $.model : $.evolve({ draft: { ...base, [field]: value }, status: SaveStatus.Idle() })
      },
      SubmittedProfileForm: () => {
        const draft = $.model.draft
        if (draft === null || $.model.status._tag === "Saving") return $.model
        const problem = profileProblem({ ...draft, username: draft.username.trim().toLowerCase() })
        if (problem !== null) return $.evolve({ status: SaveStatus.Failed({ reason: problem }) })
        return $.evolve({ status: SaveStatus.Saving() }).run(
          SaveProfile.make({ payload: draft }).pipe(Command.match({
            onSuccess: () => SettingsMessage.SucceededSaveProfile(),
            onFailure: (error) =>
              SettingsMessage.FailedSaveProfile({
                reason: error._tag === "InvalidProfile" || error._tag === "UsernameTaken"
                  ? error.message
                  : "Your profile couldn't be saved. Check your connection, then try again."
              })
          }))
        )
      },
      ClickedCancelEdits: () => $.evolve({ draft: null, status: SaveStatus.Idle() }),
      SucceededSaveProfile: () => $.evolve({ draft: null, status: SaveStatus.Saved() }),
      FailedSaveProfile: ({ reason }) => $.evolve({ status: SaveStatus.Failed({ reason }) }),
      ToggledReadingsPublic: () => {
        const loaded = AsyncResult.isSuccess($.queries.readingsVisibility) ? $.queries.readingsVisibility.value.public : null
        const current = $.model.readingsPublic ?? loaded
        // A change while one saves is ignored (the checkbox shows the Model's
        // value again). The checkbox isn't disabled meanwhile: that would
        // drop keyboard focus.
        if (current === null || $.model.visibilityStatus._tag === "Saving") return $.model
        return $.evolve({ visibilityStatus: SaveStatus.Saving() }).run(
          SaveReadingsVisibility.make({ payload: { public: !current } }).pipe(Command.match({
            onSuccess: (saved) => SettingsMessage.SucceededSaveReadingsVisibility({ public: saved.public }),
            onFailure: () => SettingsMessage.FailedSaveReadingsVisibility()
          }))
        )
      },
      SucceededSaveReadingsVisibility: ({ public: isPublic }) =>
        $.evolve({ readingsPublic: isPublic, visibilityStatus: SaveStatus.Saved() }),
      FailedSaveReadingsVisibility: () =>
        $.evolve({
          visibilityStatus: SaveStatus.Failed({ reason: "Your choice couldn't be saved. Check your connection, then try again." })
        }),
      ToggledShowField: ({ field }) => {
        const loaded = AsyncResult.isSuccess($.queries.visibility) ? $.queries.visibility.value : null
        const current = $.model.show ?? loaded
        // As with public readings: a change while one saves is ignored, and
        // the checkboxes stay enabled so keyboard focus stays put.
        if (current === null || $.model.showStatus._tag === "Saving") return $.model
        return $.evolve({ showStatus: SaveStatus.Saving() }).run(
          SaveProfileVisibility.make({ payload: { ...current, [field]: !current[field] } }).pipe(Command.match({
            onSuccess: (visibility) => SettingsMessage.SucceededSaveShow({ visibility }),
            onFailure: () => SettingsMessage.FailedSaveShow()
          }))
        )
      },
      SucceededSaveShow: ({ visibility }) => $.evolve({ show: visibility, showStatus: SaveStatus.Saved() }),
      FailedSaveShow: () => $.evolve({ showStatus: SaveStatus.Failed({ reason: couldntSave }) }),
      ToggledKeepRuns: () => {
        const loaded = AsyncResult.isSuccess($.queries.keepRuns) ? $.queries.keepRuns.value.keep : null
        const current = $.model.keepRuns ?? loaded
        if (current === null || $.model.keepRunsStatus._tag === "Saving" || $.model.confirmingForget) return $.model
        // Turning it off deletes kept issues: ask first.
        return current
          ? $.evolve({ confirmingForget: true, keepRunsStatus: SaveStatus.Idle() }).run(focusForget)
          : saveKeep(true)
      },
      ConfirmedForgetRuns: () => $.model.confirmingForget ? saveKeep(false).run(focusKeepRuns) : $.model,
      CancelledForgetRuns: () => $.model.confirmingForget ? $.evolve({ confirmingForget: false }).run(focusKeepRuns) : $.model,
      SucceededSaveKeepRuns: ({ keep }) => $.evolve({ keepRuns: keep, keepRunsStatus: SaveStatus.Saved() }),
      FailedSaveKeepRuns: () => $.evolve({ keepRunsStatus: SaveStatus.Failed({ reason: couldntSave }) }),
      ToggledInPool: () => {
        const loaded = AsyncResult.isSuccess($.queries.pool) ? $.queries.pool.value.inPool : null
        const current = $.model.inPool ?? loaded
        // As with public readings: a change while one saves is ignored, and
        // the checkbox stays enabled so keyboard focus stays on it.
        if (current === null || $.model.poolStatus._tag === "Saving") return $.model
        return $.evolve({ poolStatus: SaveStatus.Saving() }).run(
          SavePool.make({ payload: { inPool: !current } }).pipe(Command.match({
            onSuccess: (saved) => SettingsMessage.SucceededSavePool({ inPool: saved.inPool }),
            onFailure: () => SettingsMessage.FailedSavePool()
          }))
        )
      },
      SucceededSavePool: ({ inPool }) => $.evolve({ inPool, poolStatus: SaveStatus.Saved() }),
      FailedSavePool: () =>
        $.evolve({ poolStatus: SaveStatus.Failed({ reason: "Your choice couldn't be saved. Check your connection, then try again." }) }),
      ClickedSignOutEverywhere: () =>
        $.model.signingOut ? $.model : $.evolve({ signingOut: true }).run(
          SignOutEverywhere.make({}).pipe(Command.match({
            onSuccess: () => SettingsMessage.CompletedSignOutEverywhere(),
            onFailure: () => SettingsMessage.CompletedSignOutEverywhere()
          }))
        ),
      CompletedSignOutEverywhere: () =>
        $.evolve({
          signingOut: false,
          draft: null,
          readingsPublic: null,
          visibilityStatus: SaveStatus.Idle(),
          inPool: null,
          poolStatus: SaveStatus.Idle(),
          show: null,
          showStatus: SaveStatus.Idle(),
          keepRuns: null,
          keepRunsStatus: SaveStatus.Idle(),
          confirmingForget: false
        }).run(focusTitle)
    })
  },
  head: () => [Head.title("Settings")],
  view: (h, model) => {
    const session = h.reads.session
    const title = h.h1.ref(Title).attr("tabindex", "-1").children("Settings")
    const voice = h.section.class("account-card").onMount(VoiceSetting()).children(
      h.h2("Voice answers"),
      h.p("During a reading your microphone listens for yes, no, strong or weak. You have three seconds to undo an answer."),
      h.p("We use on-device recognition when available. Otherwise your browser may send audio to Google in Chrome, Apple in Safari or Microsoft in Edge. Simply Curious never records or uploads your audio."),
      h.label.class("account-check").children(
        h.input.attr("type", "checkbox").attr("disabled", ""),
        "Use voice answers on this device"
      ),
      h.p.attr("role", "status")
    )
    if (session._tag !== "SignedIn") {
      return h.section.class("page account-page").children(
        title,
        session._tag === "Loading"
          ? h.p.class("muted").attr("role", "status").children("Checking whether you're signed in…")
          : h.div.class("account-card").children(
            h.h2("Sign in to see your settings"),
            h.p("Choose Sign in at the top of the page and we'll email you a link. No password needed."),
            h.p("You can practice without an account, too: ", h.a.attr("href", AppRoute.Practice.href()).children("start a practice session"), ".")
          ),
        voice
      )
    }
    const saving = model.status._tag === "Saving"
    return h.section.class("page account-page").children(
      title,
      h.p.class("lede").children("Your profile and your sign-in."),
      h.section.class("account-card").attr("aria-labelledby", "profile-title").children(
        h.h2.id("profile-title").children("Profile"),
        AsyncResult.match(h.queries.profile, {
          onInitial: () => h.p.class("muted").attr("role", "status").children("Loading your profile…"),
          onFailure: () => h.p.attr("role", "alert").children("Your profile couldn't be loaded. Reload the page to try again."),
          onSuccess: ({ value }) => {
            const shown = model.draft ?? value
            return h.form.class("account-form-grid").attr("aria-labelledby", "profile-title")
              .on("submit", SettingsMessage.SubmittedProfileForm())
              .children(
                fields.map(({ field, label, hint }) => {
                  const id = `profile-${field}`
                  const common = { "aria-describedby": `${id}-hint`, maxlength: String(PROFILE_LIMITS[field]) }
                  return h.div.key(field).class("account-field").children(
                    h.label.attr("for", id).children(label),
                    field === "bio"
                      ? h.textarea.id(id).attrs({ ...common, rows: "4" }).value(shown[field])
                        .on("input", ({ value }) => SettingsMessage.UpdatedField({ field, value }))
                      : h.input.id(id)
                        .attrs({ ...common, autocomplete: field === "firstName" ? "given-name" : field === "username" ? "username" : "off" })
                        .value(shown[field])
                        .on("input", ({ value }) => SettingsMessage.UpdatedField({ field, value })),
                    h.p.class("account-hint").id(`${id}-hint`).children(hint)
                  )
                }),
                h.div.class("answer-row").children(
                  h.button.class("button").attr("type", "submit").disabled(model.draft === null || saving)
                    .children(saving ? "Saving…" : "Save profile"),
                  model.draft !== null &&
                    h.button.class("link-button").attr("type", "button").on("click", SettingsMessage.ClickedCancelEdits()).children("Undo changes")
                ),
                h.p.class("account-status").attr("role", "status").children(
                  model.status._tag === "Saved" ? "Your profile is saved." : ""
                ),
                model.status._tag === "Failed" && h.p.attr("role", "alert").children(model.status.reason)
              )
          }
        })
      ),
      h.section.class("account-card").attr("aria-labelledby", "visibility-title").children(
        h.h2.id("visibility-title").children("Who sees what"),
        AsyncResult.match(h.queries.visibility, {
          onInitial: () => h.p.class("muted").attr("role", "status").children("Loading your choices…"),
          onFailure: () => h.p.attr("role", "alert").children("Your choices couldn't be loaded. Reload the page to try again."),
          onSuccess: ({ value }) => {
            const show = model.show ?? value
            const username = AsyncResult.isSuccess(h.queries.profile) ? h.queries.profile.value.username : ""
            return h.fieldset.class("account-fieldset").attr("aria-describedby", "visibility-hint").children(
              h.legend("What others can see"),
              h.p.class("account-hint").id("visibility-hint").children(VISIBILITY_HINT),
              fields.map(({ field }) =>
                h.div.key(field).class("account-field").children(
                  h.label.class("account-check").children(
                    h.input.id(`show-${field}`).attr("type", "checkbox").checked(show[field])
                      .on("change", SettingsMessage.ToggledShowField({ field })),
                    ` ${showLabels[field]}`
                  )
                )
              ),
              show.username && username !== "" &&
                h.p.children(
                  h.a.attr("href", AppRoute.MemberProfile.href({ params: { username } })).children("See your public profile")
                ),
              h.p.class("account-status").attr("role", "status").children(model.showStatus._tag === "Saved" ? "Your choices are saved." : ""),
              model.showStatus._tag === "Failed" && h.p.attr("role", "alert").children(model.showStatus.reason)
            )
          }
        })
      ),
      voice,
      h.section.class("account-card").attr("aria-labelledby", "readings-title").children(
        h.h2.id("readings-title").children("Your readings"),
        h.p(
          "Every real calibration you make joins the shared calibration data anonymously. Only you see it as yours, on your dashboard. Practice stays yours alone."
        ),
        AsyncResult.match(h.queries.readingsVisibility, {
          onInitial: () => h.p.class("muted").attr("role", "status").children("Loading your choice…"),
          onFailure: () => h.p.attr("role", "alert").children("Your choice couldn't be loaded. Reload the page to try again."),
          onSuccess: ({ value }) => {
            const isPublic = model.readingsPublic ?? value.public
            return h.div.class("account-field").children(
              h.label.class("account-check").children(
                h.input.id("readings-public").attr("type", "checkbox").attr("aria-describedby", "readings-public-hint")
                  .checked(isPublic)
                  .on("change", SettingsMessage.ToggledReadingsPublic()),
                " Show my readings publicly"
              ),
              h.p.class("account-hint").id("readings-public-hint").children(
                "Lists your real readings, the ones you've already made too, on each item's calibration data: the range, precision and day of each, under the name you show others (see Who sees what; otherwise \"A member\"). You can turn it off any time to make them private again."
              ),
              h.p.class("account-status").attr("role", "status").children(
                model.visibilityStatus._tag === "Saved"
                  ? (isPublic ? "Your readings are public." : "Your readings are private.")
                  : ""
              ),
              model.visibilityStatus._tag === "Failed" && h.p.attr("role", "alert").children(model.visibilityStatus.reason)
            )
          }
        })
      ),
      h.section.class("account-card").attr("aria-labelledby", "pool-title").children(
        h.h2.id("pool-title").children("Calibration pool"),
        AsyncResult.match(h.queries.pool, {
          onInitial: () => h.p.class("muted").attr("role", "status").children("Loading your choice…"),
          onFailure: () => h.p.attr("role", "alert").children("Your choice couldn't be loaded. Reload the page to try again."),
          onSuccess: ({ value }) =>
            PoolChoice(h, {
              inPool: model.inPool ?? value.inPool,
              saving: savingOf(model.poolStatus),
              toggled: SettingsMessage.ToggledInPool()
            })
        })
      ),
      h.section.class("account-card").attr("aria-labelledby", "navigations-title").children(
        h.h2.id("navigations-title").children("Your navigations"),
        AsyncResult.match(h.queries.keepRuns, {
          onInitial: () => h.p.class("muted").attr("role", "status").children("Loading your choice…"),
          onFailure: () => h.p.attr("role", "alert").children("Your choice couldn't be loaded. Reload the page to try again."),
          onSuccess: ({ value }) => {
            const keep = model.keepRuns ?? value.keep
            return h.div.class("account-field").children(
              h.label.class("account-check").children(
                h.input.id("keep-runs").ref(KeepRunsBox).attr("type", "checkbox").attr("aria-describedby", "keep-runs-hint")
                  .checked(keep)
                  .on("change", SettingsMessage.ToggledKeepRuns()),
                ` ${KEEP_RUNS_LABEL}`
              ),
              h.p.class("account-hint").id("keep-runs-hint").children(KEEP_RUNS_HINT),
              model.confirmingForget &&
                h.div.class("account-confirm").attr("role", "group").attr("aria-labelledby", "forget-runs-warning").children(
                  h.p.id("forget-runs-warning").children(h.strong(FORGET_RUNS_WARNING)),
                  h.div.class("answer-row").children(
                    h.button.class("button").ref(ForgetButton).attr("type", "button").on("click", SettingsMessage.ConfirmedForgetRuns())
                      .children("Turn off and delete"),
                    h.button.class("link-button").attr("type", "button").on("click", SettingsMessage.CancelledForgetRuns())
                      .children("Keep them")
                  )
                ),
              h.p.class("account-status").attr("role", "status").children(
                model.keepRunsStatus._tag === "Saved"
                  ? (keep ? "Your past navigations are kept on your dashboard." : "Your past navigations aren't kept.")
                  : ""
              ),
              model.keepRunsStatus._tag === "Failed" && h.p.attr("role", "alert").children(model.keepRunsStatus.reason)
            )
          }
        })
      ),
      h.section.class("account-card").attr("aria-labelledby", "sessions-title").children(
        h.h2.id("sessions-title").children("Calibration sessions"),
        AsyncResult.match(h.queries.setup, {
          onInitial: () => h.p.class("muted").attr("role", "status").children("Loading your session settings…"),
          onFailure: () => h.p.attr("role", "alert").children("Your session settings couldn't be loaded. Reload the page to try again."),
          onSuccess: ({ value }) =>
            h.div.children(
              h.p(
                value.defaults === null
                  ? `New sessions start with the site's settings: ${defaultsSummary(SITE_SESSION_DEFAULTS)}.`
                  : `Your own default for new sessions: ${defaultsSummary(value.defaults)}.`
              ),
              h.p.class("account-hint").children(
                "To change it, set up a ",
                h.a.attr("href", AppRoute.Sessions.href()).children("calibration session"),
                " or ",
                h.a.attr("href", AppRoute.Practice.href()).children("practice session"),
                " and choose \"Save as my default\"."
              ),
              value.approvedCalibrator && h.p.children(APPROVED_CALIBRATOR_NOTE),
              value.admin && h.p.children(
                "Site admin: ",
                h.a.attr("href", AppRoute.AdminCalibrators.href()).children("approve calibrators"),
                "."
              )
            )
        })
      ),
      h.section.class("account-card").attr("aria-labelledby", "signin-title").children(
        h.h2.id("signin-title").children("Sign-in"),
        h.p("You sign in as ", h.strong(session.email), " with a link we email you."),
        h.p.class("muted").children("Signed in on a shared or lost device? Sign out everywhere, including here."),
        h.button.class("button secondary").disabled(model.signingOut).on("click", SettingsMessage.ClickedSignOutEverywhere())
          .children(model.signingOut ? "Signing out…" : "Sign out everywhere")
      )
    )
  }
})

export const APPROVED_CALIBRATOR_NOTE =
  "You're an approved calibrator: in a reading, you can type the number you found instead of answering Strong or Weak, and it counts like a guided reading."

// A member's session settings in words: "exact, 3 readings, revealed at the
// end, with a baseline check".
export const defaultsSummary = (d: SessionDefaults): string =>
  [
    precisionLabel(d.precision).toLowerCase(),
    `${d.length} ${d.length === 1 ? "reading" : "readings"}`,
    d.reveal === "end" ? "revealed at the end" : "revealed after each reading",
    d.withBaseline ? "with a baseline check" : "without a baseline check"
  ].join(", ")

const savingOf = (status: typeof SaveStatus.Type): PoolSaving =>
  status._tag === "Saving" ? "saving" : status._tag === "Saved" ? "saved" : status._tag === "Failed" ? { failed: status.reason } : "idle"

export const SettingsPage = SettingsPageNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(
      Profile.layer,
      SaveProfile.layer,
      ReadingsVisibility.layer,
      SaveReadingsVisibility.layer,
      Pool.layer,
      SavePool.layer,
      CalibrationSetup.layer,
      ProfileVisibility.layer,
      SaveProfileVisibility.layer,
      NavigationRunsChoice.layer,
      SaveNavigationRunsChoice.layer,
      SignOutEverywhere.layer
    ).pipe(Layer.provide(AccountClient.layer))
  )
)
