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
commands: the remote databases change only through the deploy jobs.

## Test and build

```sh
npm run typecheck && npm test
npm run build        # typecheck, Vite build, Worker bundle, then check:blind
```

`check:blind` fails the build if any statement from `web/content/statements.json`
appears in the browser or Worker bundle. Calibration statements reach D1
only through the seed SQL that `npm run seed:local` writes.

## Deploy

GitHub Actions deploys this repo (`.github/workflows/`):

- **Checks** run on every pull request: typecheck, tests and the build.
- **Deploy to test** puts a branch on the test site (`simply-curious-test`,
  `wrangler.test.jsonc`) when Matt or a maintainer runs it by hand, after
  reading the change.
- **Deploy live** puts main on `simply-curious-web`, which serves
  iamsimplycurious.com. It applies any new database updates first, and stops
  if the live database has an update that main lacks. For now it runs by
  hand; once the old deploy path is retired it will run on every merge.

Both deploy jobs use one Cloudflare API token saved as the repository secret
`CLOUDFLARE_API_TOKEN`. The site's own secrets live in Cloudflare and aren't
part of the repo. Database updates in `web/db/migrations` only add things, so
the running site keeps working while one is applied.

Sending real sign-in email stays off until iamsimplycurious.com is set up:
follow the checklist in web/AGENTS.md, "Sign-in email".
