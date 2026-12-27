# Simply Curious

Simply Curious builds on David Hawkins' Map of Consciousness, out in the open
and as a community: a catalog of articles, sacred geometry and the Möbius
rings, and blind calibration sessions whose readings feed a shared,
searchable archive of calibrations.

**Live site:** [iamsimplycurious.com](https://iamsimplycurious.com).
**Want to help?** Read [CONTRIBUTING.md](CONTRIBUTING.md), including how to
use an AI coding helper on this project, then pick something from the site's
[Bugs and ideas](https://iamsimplycurious.com/contribute) page.

**The app is in [`web/`](web/).** It is built with Effect UI (`effect/ui`,
effect 4.2.x), served by a Cloudflare Worker (Effect `HttpApi`) with a D1
database and magic-link sign-in. The earlier Foldkit site, its WorkOS
sign-in and the old handoff and provenance files were removed in phase 6 of
the port; git history keeps them.

## Development and releases

Start work from `theMTset/simply-curious` on `effect-ui-port`. This public
branch is the source of truth for development. Fetch it before branching and
check for newer changes before integrating work. Keep drafts and private notes
out of public commits.

Review changes on TEST first. Record the tested commit and deployment ID so
the next contributor can verify the build. Reserve `main` for releases Matt
has approved. Updating a branch never grants permission to deploy to live.

## Read first

- [`web/AGENTS.md`](web/AGENTS.md): conventions, the blindness rule and every
  feature area. Read it before changing code. AI coding helpers (Claude Code,
  Codex and others) read this file as their house rules.
- [`web/EFFECT.md`](web/EFFECT.md): how this codebase uses Effect, and the
  check that keeps to it (`npm run check:effect`, also part of `npm test`).

## Develop

All commands run in `web/`:

```sh
cd web
npm ci
npm run dev          # the UI on http://localhost:5173, /api proxied to :8787
npx wrangler dev     # the Worker API on :8787 (local D1)
```

A local database, in this order:

```sh
npx wrangler d1 execute simply-curious-web --local --file db/schema.sql
npx wrangler d1 migrations apply simply-curious-web --local
npm run seed:local   # writes db/seed/statements.sql (gitignored)
npx wrangler d1 execute simply-curious-web --local --file db/seed/statements.sql
```

For sign-in without email, put `APP_ORIGIN=http://localhost:5173` and
`AUTH_TEST_LINKS=1` in `web/.dev.vars` (gitignored). Keep `--local` on these
commands: the remote database is Matt's, and its steps are in HANDOFF.md.

## Test and build

```sh
npm run typecheck && npm test
npm run build        # typecheck, Vite build, Worker bundle, then check:blind
```

`check:blind` fails the build if any statement from `web/content/statements.json`
appears in the browser or Worker bundle. Calibration statements reach D1
only through the seed SQL that `npm run seed:local` writes.

## Deploy

Deploys, remote database changes, DNS and secrets are Matt's. The steps, in
order (schema and migrations, secrets, then `npx wrangler deploy` from `web/`
after `npm run build`), are in HANDOFF.md under "Remote steps for Matt".
The site runs in the Simplycuriouspod Cloudflare account: the Worker
`simply-curious-web` with the D1 database `simply-curious-web` serves
iamsimplycurious.com, and review builds go to `simply-curious-test`
(`wrangler.test.jsonc`) first.
Sending real sign-in email stays off until iamsimplycurious.com is set up:
follow the checklist in web/AGENTS.md, "Sign-in email".
