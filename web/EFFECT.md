# How we use Effect

This app is Effect from end to end: the browser UI is **Effect UI**
(`effect/ui`) and the Worker API is **Effect `HttpApi`**, both on effect
4.2.x. This page is the short version of the patterns. The full house rules
are in [AGENTS.md](AGENTS.md), and Effect's own docs for agents are in
`node_modules/effect/AGENTS.md` and `node_modules/effect/ai-docs/`. Use those,
not older Effect or Foldkit examples from the web: the UI API is new.

## The patterns

**One API, defined once.** Each feature's endpoints are an `HttpApiGroup`
with Schemas in `src/domain/` (for example `domain/Events.ts`). The Worker
implements it in `src/server/` with `HttpApiBuilder.group(...)` and
`Effect.fn(function* ...)`. The browser calls it through a typed
`HttpApiClient` service (for example `events/services/EventsClient.ts`).
Browser code never imports `server/`.

**Errors are values.** A handler fails with a `Schema.TaggedError` declared
next to the API (`EventNotFound`, `InvalidEvent`), and the client gets the
same typed error back. Don't `throw` in server code, and don't use
`try/catch` there. Database calls go through the helpers in
`src/server/Env.ts` (`first`, `all`, `run`), where a failed query is a defect
the caller can't fix. Anything else that can fail in a way the caller can act
on, such as an outside `fetch`, goes in `Effect.try` (sync) or
`Effect.tryPromise` (async) and maps to a typed error.

**Effects are run by the runtime, not by hand.** On the server the Worker
hands requests to the HttpApi layer; in the browser `main.ts` launches the app
once with `Effect.runFork`. Nowhere else calls `Effect.runPromise`,
`runSync` or `runFork`.

**Components are pure.** A component is Schemas plus pure `init`, `update`
and `view`. Anything with a side effect (a request, a timer, randomness,
storage) is returned from `update` as a Command (`$.run(...)`), never done
inline. Messages are past-tense facts (`ClickedStrong`, not `SetStrong`).

**Services for what varies.** The Worker's bindings (D1, mail, settings)
come through one `Env` service (`src/server/Env.ts`), and the browser's API
clients are services. Layers provide both, so tests swap them for fakes
(`src/server/testing.ts`, `src/testing/`).

**Pure logic stays plain.** Rules that don't touch the outside world live in
`src/domain/` as ordinary functions, so they're easy to test.

## The check

`npm run check:effect` (and `npm test`, through
`scripts/effect-check.test.mjs`) counts code that steps outside these
patterns:

| Rule | Where | What it counts |
| --- | --- | --- |
| `run-effect` | everywhere | `Effect.runPromise` / `runSync` / `runFork` / `runCallback` |
| `math-random` | everywhere | `Math.random` (in the UI, randomness is a Command; the server uses `crypto.getRandomValues`) |
| `server-try-catch` | `src/server/` | `try { ... }` |
| `server-throw` | `src/server/` | `throw` |
| `server-then` | `src/server/` | Promise `.then(` |
| `server-raw-fetch` | `src/server/` | a bare `fetch(` call |
| `browser-try-catch` | outside `src/server/` (UI and domain) | `try { ... }` |
| `browser-then` | outside `src/server/` (UI and domain) | Promise `.then(` |

Tests, test helpers and comments aren't counted. The allowed counts are in
`scripts/effect-check.baseline.json`:

- A rule at **0** is a hard rule: any hit fails.
- The check catches slips, not a determined workaround: it matches text, so
  an alias or `Effect["runPromise"]` gets past it. Reviewers still read the
  code.
- A rule above 0 counts code that was already there when the check was
  added (Dec 26, 2026). It's a ratchet: the count may go down, never up. When
  you clean some up, lower the baseline with
  `npm run check:effect -- --update`. Never raise it to let new code pass;
  rewrite the new code instead.

Some counted lines are reasonable where they are (the one `Effect.runFork`
that launches the app in `main.ts`, lazy `import(...).then` in `App.ts`, the
Worker's own `fetch(request, env)` entry point, `try` around browser APIs
such as fullscreen or speech that can throw). They stay counted so the
number only moves when someone decides it should.

`npm run check:effect` prints every rule, its count and the files behind it.
