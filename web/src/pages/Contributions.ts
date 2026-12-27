import "./Contributions.css"
import { Effect, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, Head, Router, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { Board, Create, Detail, Link, services } from "#contributions/client"
import { type Attempt, github, Kind, pull } from "#domain/Contributions"
import { type Experiment, promptFor } from "#domain/contributionPrompt"
import { FUTURE_IDEAS_EMAIL, futureIdea } from "#domain/futureIdeas"
import { AppRoute } from "#routes"
import { Session } from "#session/components/Session"

// "Ways to test Human Design": Matt's words (2026-12-24), word for word.
export const HD_INTRO = "Human Design makes claims we can test. Here are some experiments to build. Pick one up with your AI, or bring your own."
export const HD_EXPERIMENTS: ReadonlyArray<Experiment> = [
  {
    title: "Can you find your own chart?",
    text: "Show someone two charts without saying which is which: their own and a random one. Does their muscle test pick theirs?"
  },
  {
    title: "Splenic or sacral: who answers faster?",
    text: "Time how quickly people with splenic and sacral authority answer in a calibration, and see whose answers land closer to the group’s number."
  },
  {
    title: "Does your design change how well you test?",
    text: "Compare muscle testing accuracy with people’s charts. Do people with a defined sacral center, for example, test more accurately?"
  }
]

const navigation = Router.navigable(AppRoute)
const fields = Schema.Literals(["title", "description", "checks", "url"])
const M = UiSchema.TaggedEnum({
  Prepared: { origin: Schema.String, submission: Schema.String },
  ChoseKind: { kind: Kind },
  Edited: { field: fields, value: Schema.String },
  Submitted: {},
  Created: { id: Schema.String },
  Linked: {},
  Failed: { message: Schema.String },
  RequestedPrompt: { text: Schema.String, key: Schema.String },
  FinishedCopy: { copied: Schema.Boolean, key: Schema.String }
})
const Prepare = Command.make("contributions/Prepare", {}, () =>
  Effect.sync(() => M.Prepared({ origin: location.origin, submission: crypto.randomUUID() })))
const Copy = Command.make("contributions/Copy", { args: { text: Schema.String, key: Schema.String } },
  ({ text, key }) => Effect.tryPromise(async () => navigator.clipboard.writeText(text)).pipe(Effect.match({
    onFailure: () => M.FinishedCopy({ copied: false, key }),
    onSuccess: () => M.FinishedCopy({ copied: true, key })
  })))
const failed = (error: { readonly _tag: string; readonly message?: string }) =>
  M.Failed({ message: (error._tag === "ContributionError" || error._tag === "TooManyContributions") && error.message ? error.message :
    "Couldn’t save. Check that you’re signed in and try again." })

const Page = Html.component({
  name: "Contributions",
  // `idea`: the future idea someone came to help with (/contribute?idea=…).
  props: Schema.Struct({ id: Schema.NullOr(Schema.String), idea: Schema.NullOr(Schema.String) }),
  model: Schema.Struct({
    kind: Schema.NullOr(Kind), title: Schema.String, description: Schema.String, checks: Schema.String,
    url: Schema.String, submission: Schema.String, origin: Schema.String, busy: Schema.Boolean,
    notice: Schema.String, prompt: Schema.String, key: Schema.String, copyStatus: Schema.String
  }),
  message: M,
  reads: { session: Session },
  queries: {
    board: { query: Board, args: ({ props }) => props.id === null ? {} : undefined },
    detail: { query: Detail, args: ({ props }) => props.id === null ? undefined : { params: { id: props.id } } }
  }
}).make({
  init: $ => $.set({ kind: null, title: "", description: "", checks: "", url: "", submission: "", origin: "",
    busy: false, notice: "", prompt: "", key: "", copyStatus: "" }).run(Prepare.make()),
  update: ($, message) => {
    const { kind, title, description, checks, submission, url, busy } = $.model
    return M.match(message, {
      Prepared: ({ origin, submission }) => $.evolve({ origin, submission }),
      ChoseKind: ({ kind }) => busy ? $.model : $.evolve({ kind, notice: "" }),
      Edited: ({ field, value }) => $.evolve({ [field]: value, notice: "" }),
      Submitted: () => {
        if (busy || !submission) return $.model
        const sending = $.evolve({ busy: true, notice: "Saving…" })
        if ($.props.id !== null) return sending.run(Link.make({ params: { id: $.props.id }, payload: { url } })
          .pipe(Command.match({ onSuccess: () => M.Linked(), onFailure: failed })))
        if (!kind || !title.trim() || !description.trim() || !checks.trim())
          return $.evolve({ notice: "Please fill in all three fields." })
        return sending.run(Create.make({ payload: { kind, title, description, checks, submission } })
          .pipe(Command.match({ onSuccess: ({ id }) => M.Created({ id }), onFailure: failed })))
      },
      Created: ({ id }) => $.evolve({ busy: false, notice: "" })
        .run(navigation.Contribution.push({ params: { id } }).pipe(Command.asNoop)),
      Linked: () => $.evolve({ busy: false, url: "", notice: "Attempt linked. Its latest revision is listed above." }),
      Failed: ({ message }) => $.evolve({ busy: false, notice: message }),
      RequestedPrompt: ({ text, key }) => $.evolve({ prompt: text, key, copyStatus: "Copying…" }).run(Copy.make({ text, key })),
      FinishedCopy: ({ copied, key }) => key !== $.model.key ? $.model : $.evolve({
        copyStatus: copied ? "Copied. Paste this into your AI assistant." : "Select the text below and copy it manually."
      })
    })
  },
  head: () => [Head.title("Let’s build the site together")],
  view: (h, m) => {
    const { board, detail } = h.queries
    const signedIn = h.reads.session._tag === "SignedIn"
    const back = h.a.attr("href", AppRoute.Contribute.href()).children("← All bugs and ideas")
    const prompt = (key: string, start?: Attempt, experiment?: Experiment) => {
      const data = AsyncResult.isSuccess(detail) ? detail.value : null
      const text = promptFor(m.origin, data?.item ?? null, data?.attempts ?? [], start, experiment)
      return h.div.class("build-prompt").children(
        h.button.class(start ? "button secondary" : "button").attr("disabled", !m.origin ? "" : undefined)
          // Several buttons share this name: an experiment's title describes its own.
          .attr("aria-describedby", experiment ? key + "-title" : undefined)
          .on("click", M.RequestedPrompt({ text, key })).children(start ? "Build on this attempt" : "Copy prompt for my AI"),
        m.key === key && h.div.children(
          h.p.attr("role", "status").children(m.copyStatus),
          h.textarea.attrs({ "aria-label": "Prompt for my AI", rows: "8", readonly: "" }).value(m.prompt)
        )
      )
    }
    const input = (label: string, field: typeof fields.Type, limit: number) =>
      h.label.children(label, h.textarea.attrs({ rows: field === "title" || field === "url" ? "2" : "4", maxlength: String(limit),
        disabled: m.busy ? "" : undefined }).value(m[field]).on("input", ({ value }) => M.Edited({ field, value })))
    const submit = (label: string) => signedIn ? h.div.children(
      h.button.class("button").attr("disabled", m.busy || !m.submission ? "" : undefined).on("click", M.Submitted()).children(label),
      h.p.attr("role", "status").children(m.notice)
    ) : h.p("Choose Sign in at the top of the site before posting. Anyone can read and copy prompts.")
    const access = h.p.class("build-note").children(
      "The code is public on GitHub. Your assistant can work in a fork and open a pull request for review. Copying a prompt gives it no permissions."
    )
    const demo = h.p.class("build-demo").children("Local preview · Sample requests and outcomes only. Nothing here is published.")
    const page = h.section.class("build")
    if (h.props.id === null && AsyncResult.isSuccess(board)) {
      const section = (kind: typeof Kind.Type) => {
        const bug = kind === "bug"
        const items = board.value.items.filter(i => i.kind === kind)
        return h.section.key(kind).class("card build-panel").children(
          h.p.class("eyebrow").children(bug ? "01  /  Bugs" : "02  /  Ideas & features"),
          h.h2(bug ? "Fix something" : "Build something"),
          items.length === 0 ? h.p(bug ? "No bugs reported yet." : "No ideas posted yet.") :
            h.ul.children(items.map(i => h.li.key(i.id).children(
              h.a.attr("href", AppRoute.Contribution.href({ params: { id: i.id } })).children(i.title, " →")
            ))),
          h.button.class("button secondary").attr("aria-expanded", m.kind === kind ? "true" : "false")
            .on("click", M.ChoseKind({ kind })).children(bug ? "Report a bug" : "Suggest an idea"),
          m.kind === kind && h.div.class("build-form").children(
            h.p("Your title, description and checks will be public. Leave out private information. You can post and let someone else build it."),
            input("Short title", "title", 100),
            input(bug ? "What happened? What did you expect?" : "What would you like to be able to do?", "description", 2000),
            input("How could someone check that it works?", "checks", 1000),
            submit("Publish " + (bug ? "bug" : "idea"))
          )
        )
      }
      // From "Help make this real" on the future ideas page.
      const idea = futureIdea(h.props.idea)
      return page.children(
        h.p.class("eyebrow").children("Simply Curious   /   How you can help"),
        h.h1("Let’s build the site together"),
        h.p.class("lede").children("Start with something you noticed. Share it, try a fix with your AI assistant, or take someone else’s experiment in a new direction."),
        h.p.class("build-donate").children(
          "Can’t build right now? You can also ",
          h.a.attr("href", AppRoute.Donate.href()).children("donate to support the site →")
        ),
        idea !== null && h.section.class("card build-panel build-idea").attr("aria-label", "The idea you chose").children(
          h.h2(`Help make ${idea.title} real`),
          h.p(idea.line),
          h.p(
            "Post it under Ideas & features below, or use “Imagine something” to design it with your AI. Don’t code? Email ",
            h.a.attr("href", `mailto:${FUTURE_IDEAS_EMAIL}`).children(FUTURE_IDEAS_EMAIL),
            ` and say you want to help with ${idea.title}.`
          )
        ),
        board.value.demo && demo,
        section("bug"), section("idea"),
        // Fixed text, not board posts (Matt, 2026-12-24).
        h.section.class("card build-panel build-experiments").children(
          h.p.class("eyebrow").children("03  /  Human Design"), h.h2("Ways to test Human Design"),
          h.p(HD_INTRO),
          h.ul.children(HD_EXPERIMENTS.map((e, i) => h.li.key(e.title).children(
            h.h3.attr("id", "hd-" + i + "-title").children(e.title), h.p(e.text), prompt("hd-" + i, undefined, e)
          )))
        ),
        h.section.class("card build-panel").children(
          h.p.class("eyebrow").children("04  /  A new direction"), h.h2("Imagine something"),
          h.p("Still figuring out the idea? Let your AI ask one question at a time and help you design a small experiment."),
          prompt("new"), access
        ),
        h.p.class("path-next").children(
          "Looking for something bigger? ",
          h.a.attr("href", AppRoute.FutureIdeas.href()).children("See the future ideas →")
        )
      )
    }
    if (h.props.id !== null && AsyncResult.isSuccess(detail)) {
      const { item, attempts } = detail.value
      return page.children(back, detail.value.demo && demo,
        h.p.class("eyebrow").children(item.kind === "bug" ? "Bug" : "Idea"),
        h.h1(item.title), h.p.class("lede").children(item.description),
        h.h2("How to check it"), h.p(item.checks), prompt("item"), access,
        h.h2("Attempts"), h.p("Anyone can try another approach, even after a closed request or a negative reading."),
        attempts.length === 0 && h.p("No attempts linked yet."),
        attempts.map(a => {
          const key = a.number + "-" + a.revision
          return h.article.key(key).class("card build-panel").children(
            h.h3(h.a.attr("href", pull(a.number)).children("Pull request #" + a.number), a.current ? "" : " · Earlier revision"),
            h.p("Request status · " + a.state + " · Checked " + a.observed.slice(0, 10)),
            h.a.attr("href", github + "/commit/" + a.revision).children("View code · " + a.revision),
            h.p("Tests · " + (a.tests ?? "Unknown"), "  /  ",
              a.preview?.startsWith("https://") ? h.a.attr("href", a.preview).children("Open preview") : "Preview unavailable"),
            h.div.class("build-results").children(
              h.div.children(h.strong("Manual decision"), h.p(a.decision ?? "Unknown")),
              h.div.children(h.strong("Released signal"), h.p("Should this revision be merged?"), h.p(a.released ?? "Unknown"),
                a.released === "No" && h.p("Is this approach worth developing further? (Advisory) ", a.advisory ?? "Unknown"))
            ), prompt(key, a)
          )
        }),
        h.section.class("card build-panel").children(h.h2("Link an attempt"),
          h.p("The request link, revision and results will be public. Paste the link again to refresh its status. GitHub must allow public verification."),
          detail.value.demo && h.p("Sample links for this preview only · ", pull(101), " or ", pull(102), " or ", pull(103)),
          input("GitHub pull request URL", "url", 250), submit("Link an attempt"))
      )
    }
    return page.children(back, h.p.attr("role", "status").children(
      AsyncResult.isFailure(board) || AsyncResult.isFailure(detail) ? "Couldn’t load this page. Check the link or reload." : "Loading…"))
  }
})
export const Contributions = Page.pipe(Component.provide(services))
