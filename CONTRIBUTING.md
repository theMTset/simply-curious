# Contributing to Simply Curious

Thanks for helping. Simply Curious is built in the open by its community,
and you're welcome to fix a bug, build an idea or improve the docs.

- **The site:** [iamsimplycurious.com](https://iamsimplycurious.com)
- **What to work on:** the site's [Bugs and ideas](https://iamsimplycurious.com/contribute)
  page lists open bugs and ideas. Each one says what's needed and how to
  check it's done, and many have a ready-made prompt for an AI helper.
- **Where the code is:** everything is in [`web/`](web/). Start with the
  [README](README.md) to run it locally.

## How a change gets in

1. Fork this repository and branch from **`effect-ui-port`**. Pull requests
   go to `effect-ui-port`; that's the branch the Bugs and ideas page checks.
2. Make one change at a time. Keep pull requests small and about one thing.
3. In `web/`, run `npm run typecheck && npm test` and, for anything that
   ships, `npm run build`. All must pass. `npm test` includes the Effect
   check (see [web/EFFECT.md](web/EFFECT.md)).
4. Open the pull request, then link it from the bug or idea on the site so
   it shows up there.
5. Matt reviews changes on a test copy of the site before anything goes on
   iamsimplycurious.com. You'll never need access to the live site, its
   database or any keys.

## The one rule you must not break: blindness

Calibration sessions are blind. The statement being tested must never be
readable in the browser bundle, the Worker bundle or any API response before
the reading finishes. `npm run build` runs `check:blind`, which fails the
build if it finds a leak. Read "Blindness in calibration sessions" in
[web/AGENTS.md](web/AGENTS.md) before touching sessions, readings or
statements.

## Using an AI helper

Most of this site was built with AI coding helpers, and you're encouraged to
use one. A few things make the difference between a change that's easy to
accept and one that isn't:

- **Point it at the rules first.** [web/AGENTS.md](web/AGENTS.md) is the file
  helpers such as Claude Code and Codex read as this project's house rules.
  Tell yours to read it, then [web/EFFECT.md](web/EFFECT.md), before writing
  any code.
- **Make it use the local docs.** The UI uses Effect UI, which is new. Tell
  the helper to read `web/node_modules/effect/AGENTS.md` and
  `web/node_modules/effect/ai-docs/` (after `npm ci`) and to ignore what it
  remembers about Foldkit or older Effect versions.
- **Brief it on one thing.** Paste the bug or idea from the site (or its
  ready-made prompt), say what "done" looks like, and ask it to change only
  what that needs.
- **Make it prove the result.** Ask it to run
  `npm run typecheck && npm test` and `npm run build`, and to tell you what
  it changed and how it checked. If it can, have it look at the page in a
  browser too.
- **Read before you send.** You are the author of the pull request. Check
  that the change does what the bug or idea asks, that no test was skipped or
  weakened to make it pass, and that the Effect check still passes without a
  raised baseline.

## What a good pull request looks like here

- One bug or idea, with a title that says what changes for a reader of the
  site.
- A short description: what was wrong or missing, what you changed, and how
  you checked it (tests, a screenshot for anything visual).
- Tests next to the code they cover, in the project's style (Story, Scene
  and Play tests; see AGENTS.md).
- No secrets, keys or personal data anywhere, and nothing that changes the
  live site's settings.

## Questions

Write to contribute@iamsimplycurious.com.
