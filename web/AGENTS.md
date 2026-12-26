# AGENTS.md: working on `web/` (Simply Curious, Effect UI)

`web/` is the Simply Curious app, built with **Effect UI** (`effect/ui`,
effect 4.2.x). Effect UI continues Foldkit 0.x; the old Foldkit site and the
first Effect UI prototype (the blind-test landing page) were removed in
phase 6 and live on in git history. Read this file first, then
[EFFECT.md](EFFECT.md) for how the code uses Effect, then the Effect docs
listed below. [../CONTRIBUTING.md](../CONTRIBUTING.md) says how a change
gets in. Matt's private planning notes (PORT-PLAN.md, HANDOFF.md) aren't in
the public copy, so nothing here depends on them.

## Read before writing code

1. `node_modules/effect/AGENTS.md`: Effect's own guide for agents. It says to
   use the docs and source in `node_modules`, not older copies found on the
   web. Then `node_modules/effect/ai-docs/src/90_ui/index.md` and
   `01_basics/LLMS.md` (the shape of a component).
2. The guide for the task in `90_ui/` (composition, data, forms, routing,
   testing, kit, hosts). HttpApi servers: `ai-docs/src/51_http-server/`.
3. `node_modules/effect/src/ui/` when an API is unclear. Don't rely on what a
   model remembers about Foldkit or Effect UI: the API is new and still
   marked experimental, so check `node_modules` first.

## Rules

- One component = Schemas + pure `init` / `update` / `view`. Effects never
  run in `update`: they're returned as Commands (`$.run(...)`).
- Messages are past-tense facts, verb first (`ClickedStrong`,
  `CompletedPickStatement`). Never `SetX` or `Noop`.
- Randomness and I/O are Commands, never done inline in `update` or `view`.
- Pure logic lives outside components (for example `domain/narrowing.ts`),
  so it's easy to test and reason about.
- Layout follows `90_ui/02_composition/70_project-structure.ts`: `domain/`,
  `components/`, `kit/`, `pages/`, `server/`, plus one folder per slice.
  Imports: `#*` maps to `src/*.ts` (package.json `imports`). Inside its own
  top-level folder a file imports relatively, with `.ts`
  (`../queries/Me.ts`); anything outside goes through `#`, with no extension
  (`#domain/Api`, `#session/queries/Me`). Root files (`App.ts`, `routes.ts`,
  `main.ts`) import relatively.
- API definitions (`HttpApi` Schemas) live in `domain/`; implementations in
  `server/`. Browser code never imports `server/`.
- `strict` and `exactOptionalPropertyTypes` stay on.
- Tests sit next to the file: `vitest` with `@effect/vitest`; prefer Story
  (update) and Scene (view), a few Plays (mounted tree), all from
  `effect/ui/testing` (`ai-docs/src/90_ui/10_testing/LLMS.md`).
- Sign-in follows Effect UI patterns: the `Me` query says who's signed in,
  and Commands that change that invalidate `SessionTag`.
- After every change run `npm run typecheck && npm test`. One change at a time.

## Blindness in calibration sessions (most important)

Blindness applies inside calibration sessions only. Levels and calibration
data are shown openly when exploring content (articles, reference pages,
histograms); only the thing being tested in a session is hidden, and only
until its reading finishes. A session picks what to test at random on the
server; nothing lets a user choose it. The statement being calibrated must
not be readable in the browser bundle, the Worker bundle, or any API response
before the reading finishes. Statements live only in D1 and the Worker. `npm run check:blind` (part of `npm run build`) scans every built
file for every statement in `content/statements.json` (the statements
source, kept outside `src/` and `public/` so nothing bundles it): in its template
wording ("the energy of Shame", "Shame calibrates"), multi-word ones on their
own, as deck entries (`thing: "Shame"`), and each deck's template itself. It
fails if it finds one, or if there is nothing to check. Level names on their
own, Home's Map bars and article prose are ordinary copy, so it has no
exemptions. API responses are covered by `server/Readings.test.ts`.

`check:blind` scans the built Worker bundle (`dist-worker/`) too: the
Worker must not carry the statements either. They reach D1 only through
`npm run seed:local`, which writes `db/seed/statements.sql` (gitignored) for
a local database: `npx wrangler d1 execute simply-curious-web --local --file
db/seed/statements.sql`. Never run it against the remote database. Only the
practice deck is seeded; the source's Build-the-site deck is unused (it
stays in the source so `check:blind` keeps scanning for it).

## Database

`db/schema.sql` creates every table (`IF NOT EXISTS`). Column changes to
tables that already exist go in `db/migrations/NNNN-name.sql`, applied in
order after the schema. A local database gets both:
`npx wrangler d1 execute simply-curious-web --local --file db/schema.sql`, then
`npx wrangler d1 migrations apply simply-curious-web --local`. 0016
(approved calibrators: `approved_calibrators`, `session_defaults`,
`readings.calibrator` defaulting to 0) is additive: existing rows keep
their meaning. The test D1
(`server/testing.ts`) runs the same steps, and `server/schema.test.ts` checks
that a migration keeps existing rows. The remote database is Matt's to change.

The blind-test demo on Home uses its own demo-only deck, with made-up
statements and wording. Browser code never imports `content/statements.json`.

## Readings and practice

- One calibration engine runs every session (`server/calibration/engine.ts`):
  it opens a session (`calibration_sessions`), picks each item at random
  from the session's source, serves each step's picture, narrows on Strong
  and Weak (`domain/narrowing.ts`), and reveals the item at the last answer.
  Item kinds live in `server/calibration/items.ts`: a practice deck's
  statement (`practice`) and a catalog topic read by its title (`topic`,
  calibration mode: "Human Design calibrates above 200"), and a topic's
  description (`description`, step 8, below), a member (`member`, step 9,
  below) and a thread proposal (`proposal`, step 10, below). New kinds and sources plug in
  there; `server/Readings.ts` is only the HTTP side. `official`, `OFFICIAL`
  and `REVEALED_NOW` live in `server/calibration/rules.ts` (re-exported by
  `engine.ts`).
- Precision and narrowing (Matt, 2026-12-18: "within 100, within 10, and
  then exact"): `PRECISIONS` in `domain/narrowing.ts` is 100, 10 and 1
  (`EXACT`, shown as "Exact"; `precisionLabel`, `precisionPhrase`), default
  exact (Matt, 2026-12-18: `SITE_SESSION_DEFAULTS` in
  `domain/sessionDefaults.ts`; the setup offers broader as a setting);
  `openSession` refuses anything else, the old 50 and 25 included. A
  range is "above `lo`, up to `hi`"; an exact reading is kept as one number,
  `lo === hi` (`settle` turns a range one wide into its number), so an
  exact 200 counts as "200 and above" in the split and in members' bands.
  The threshold to test next, the first one included, is one swappable
  pure function, `nextProbe(state)` (a `NarrowingMethod` of the range, the
  precision and how many statements were answered). Today it is `halving`:
  the 200 line first, then the midpoint on the coarsest grid of 25, 5 or 1
  that splits the range (at most 4 statements within 100, 8 within 10, 12
  exact). Exactly 200 is "200 and above" for guided readings too (Matt,
  2026-12-18), the same as a typed 200: the first cut is `FIRST_CUT` (199),
  so Strong leaves "above 199" (200 included) and Weak "up to 199". The
  statement still reads as the 200 line (`wordStatement`: "calibrates at
  or above 200" / "below 200"), `rangeWords` and the histogram show a
  bottom of 199 as "from 200", and widths are measured from 200
  (`roundBottom`), so "within 100" from there is 200 to 300. `isAbove200`
  and `isBelow200` split readings: an exact reading by its number, a range
  by `lo >= 199`. Older guided readings (first cut at 200) stay as they
  are: their "up to 200" counts below, as it always did; one still running
  when this shipped keeps its threshold 200 and its wording. The engine, members' fixed length (`memberSteps`) and Home's demo
  all call it; `domain/narrowing.test.ts` checks any method lands on the
  level, so a researched method (Matt asked for one, with a data-driven
  start) drops in there. A method that doesn't ask 200 first needs the
  stats' above/below-200 split rethought. Older 50- and 25-wide readings
  stay in the data and still show (the histogram lists their resolution
  while it has readings).
- "Enter a number" (Matt, 2026-12-18), for approved calibrators only
  (below): at any step of a level reading, `POST /api/readings/:id/enter`
  (`{ step, level }`, `enterLevel` in `engine.ts`) finishes it with a whole
  number from 0 to 1000, exactly as its last Strong or Weak would (`finish`:
  released, counted where official, revealed now or at the session's end),
  so it stays blind like a guided reading. It is kept exact (`lo = hi =`
  the number, precision 1) and tagged `readings.entry = 'hand'` (migration
  0015; every other reading is `'guided'`). The number is checked against
  the whole scale only (`InvalidLevel`, 400, the same for every item,
  before the reading is looked at), never the range so far, so a refusal
  says nothing of the item; a member's range is sealed anyway, and a
  member reading entered by hand keeps nothing of the number (its band
  takes it, sealed). Whether a by-hand reading counts is the counting rule
  (below); the tester's own reveal and `mine` carry `byHand`, public
  readings never do (only approved calibrators type, so it would tell who
  is one). Real sessions need sign-in as ever; practice offers it too, to
  approved calibrators. Never in navigation (yes/no). `ReadingRun` shows
  "Enter a number" under Strong and Weak only when `mayEnter` (signed in
  and approved; the page reads `calibration-setup`), with `ENTRY_OFFER`
  saying it is for experienced muscle testers; answering Strong or Weak
  while the field is open closes and clears it: a labelled field (focus moves into it,
  and back to the button on "Back to Strong and Weak"), checked in the
  browser too (`parseLevel`), with an inline alert. Tests: `engine.test.ts`
  ("entering a number by hand", precisions), `members.test.ts`,
  `members.sweep.test.ts` (sweeps `enter`), `ReadingRun.story.test.ts`,
  `ReadingRun.scene.test.ts`, `PracticePage.play.test.ts`.
- Approved calibrators (Matt, 2026-12-18): experienced muscle testers a
  site admin approves on `/admin/calibrators` (`pages/admin/
  CalibratorsPage.ts`; `GET /api/admin/calibrators`, `PUT
  /api/admin/calibrators/:id { approved }`, `domain/Admin.ts`,
  `server/Admin.ts`). Stored in `approved_calibrators` (migration 0016:
  user id, when, which admin). Every admin handler checks `isAdmin` first;
  anyone else gets the same `AdminOnly` (404, "This page is for site
  admins.") whatever they ask, so nothing tells who is approved or who has
  an account. A member learns only their own status, from `GET
  /api/account/calibration-setup` (`approvedCalibrator`, `admin`, their
  saved defaults); Settings says so (`APPROVED_CALIBRATOR_NOTE`) and links
  admins to the page. `enterLevel` refuses anyone not approved first,
  before the level check or the reading lookup (`NotACalibrator`, 403, the
  same for every reading and item). The status is snapshotted per reading
  as it finishes (`readings.calibrator`, migration 0016), so approving or
  removing someone later never changes what their past readings count
  for, or any response about them. Removing an approval keeps their
  earlier by-hand readings counted.
- The counting rule: ONE named setting, `COUNTING_RULE` in
  `server/calibration/rules.ts`, default `"guided-and-approved-by-hand"`
  (guided Strong/Weak readings count; typed-in ones count only from an
  approved calibrator). The others: `"guided-only"`, `"approved-only"`.
  `official` (code) and `OFFICIAL` (SQL, via `countsSql`) apply it, so it
  holds the same for descriptions (`revealedMidpoints`), proposals, opinion
  edits, stats, `item_stats` (which topics get tested next: Matt, "Yes,
  count them") and members' bands (`finish`). Tests: `practice.test.ts`
  (code and SQL agree for every rule), `descriptions.test.ts`,
  `stats.test.ts`, `engine.test.ts`.
- Session defaults (Matt, 2026-12-18): every session starts from
  `SITE_SESSION_DEFAULTS` (exact, 3 readings, reveal at the end, blind,
  animated, baseline on); a signed-in member saves their own with "Save as
  my default" (`PUT /api/account/session-defaults`, checked by
  `sessionDefaultsProblem`; table `session_defaults`, migration 0016). The
  setup page applies them until the member changes something. A typed
  number stays exact whatever the precision. The run shows its steps
  ("Steps of this session", `progressSteps`), and practice adds "How to
  test this statement" (`guideSteps`) under each reading.
- Privacy tests for both: `server/Admin.test.ts` (admin-only, the same
  refusal, origin, own status only, defaults) and
  `server/calibrators.sweep.test.ts`: every endpoint (by reflection), as
  another member and signed out, answers byte for byte the same whether a
  member with public readings (guided and typed) is approved or not, and
  carries no approval or level field. Checked by planting a leak.
- Real sessions draw from the less-calibrated pool (`lessCalibrated` in
  `server/calibration/items.ts`): the items whose count of real, official
  readings is in the lowest quarter, never fewer than 20 (every item when
  there are fewer), ties at the edge included, picked at random within the
  pool and skipping items the session has already read. Counts live in
  `item_stats`, which the engine adds to as each official reading finishes.
  Members join the candidates of signed-in sessions (`realCandidates` in
  `engine.ts`; see "Members as calibration items" below), counted from
  `member_levels`, never `item_stats`.
- Official readings (`official` and the SQL `OFFICIAL` in `rules.ts`) are
  real ones by a signed-in tester (`user_id` set), with no failed baseline
  and no "no" on permission. Only they
  join the collective data: `item_stats` and the official shared stats.
  Practice never does. A failed baseline or a Weak permission doesn't stop
  a session (the tester can continue, or end it): the session and each of
  its readings record `baseline_failed` (NULL when skipped) and
  `permission_no`, kept for the tester's dashboard and the histogram toggle.
- **Sign-in is required to calibrate; no approval is needed** (Matt,
  2026-12-18). Practice and Home's demo are open to everyone. A real
  session needs a signed-in tester: `openSession` refuses an anonymous one
  with `SignInToCalibrate` (401, `domain/Reading.ts`) and stores nothing,
  and `startReading` refuses to go on in a real session opened anonymously
  before this rule (local or dev data). Second lock: `official`/`OFFICIAL`
  require `user_id`, so any older anonymous real reading counts nowhere
  (`item_stats`, stats, description approval, proposal thresholds,
  members' bands), and the stats leave anonymous readings out entirely,
  tagged ones too (the histogram's testers filter, whose "Not signed in"
  could only be empty, was replaced by the by-hand toggle). There is no calibrator role, flag, approval list or
  minimum level: any signed-in member calibrates (thread proposals still
  need membership of their thread; admin-only actions are unchanged).
  Older `item_stats` rows may still count anonymous readings made before
  the rule; they only order the less-calibrated pool and are never served.
  Each session and reading records `signed_in` (and `user_id` when signed
  in). `/sessions` (`PracticePage`, kind `real`) shows signed-out visitors
  `SignInPrompt` instead of the setup: "Sign in to calibrate" with a Sign
  in button (`OpenSignIn` opens the header's sign-in panel), or "Sign-in
  opens soon" while `GET /api/auth/status` says `available: false`, and a
  link to practice either way. Server tests sign in (`api.signIn`, or
  `api.quickMember` in `server/testing.ts` to make many without the
  per-address sign-in limit) for real sessions.
  `server/calibration/practice.test.ts` checks the tags, `signed_in` and
  what counts; `engine.test.ts` the refusal, open practice and an ordinary
  member's readings counting; `domain/signInCopy.test.ts` the copy.
- Practice is blind or not, as the tester chooses (`blind` in the session
  settings; real sessions are always blind, and `openSession` refuses
  otherwise). Every session and reading records `blind`. Not-blind practice
  has no envelope (no `envelope_version`, and `image` refuses it); the
  `statement` endpoint serves its step's words openly. It refuses every
  blind reading, and any item that isn't a practice deck statement, so a
  blind item's words never reach the browser.
- A session runs one reading at a time (`calibration_sessions.reading_id`).
  Starting again before it's finished reads the same item afresh and
  retires the old reading; the item changes only once a reading of it
  finishes. So restarting can't re-roll the item, and each item is finished
  once. `server/calibration/engine.test.ts` checks this, concurrent starts
  included.
- `domain/Reading.ts` holds the readings API (`ReadingsApi`):
  openSession, startReading, image (the sealed envelope), statement
  (not-blind practice only), answer, enter (a number by hand), endSession and `mine` (`SessionAuth`:
  the tester's real and practice readings as two lists, each reading with
  its tags; the dashboard shows them apart). Session settings (kind, mode,
  precision, item count, reveal, blind, baseline, permission) never name an
  item, a deck or a category:
  practice reads the one practice deck, real sessions the catalog.
  Before the final answer a response carries only an id, a step and a
  picture; the success Schemas strip anything else. `server/Readings.test.ts`
  and `server/calibration/engine.test.ts` check it, for each item kind, and
  that image and answer refuse a wrong step, a finished reading and another
  reader's reading.
- Every step's picture is the sealed envelope (`domain/envelope.ts`): one
  envelope PNG with a `seAl` chunk of fixed length, so the file's size,
  width, height and headers are the same for every item. Each session opens
  in version A or B at random, half and half
  (`server/calibration/envelope.ts`), and every session and reading records
  it (`envelope_version`). In A the envelope only points to the item on the
  server: its seal is filler drawn from the reading id and step. In B the
  step's words, padded to a fixed length, are sealed with AES-GCM under the
  `ENVELOPE_KEY` Worker secret (HKDF subkeys for sealing and for the nonce;
  the nonce is an HMAC of the reading, step and words, so one nonce never
  seals two texts; the reading and step are the additional data), which Matt sets (see `wrangler.jsonc`; never
  commit a value). Locally and in tests the fake `DEV_ENVELOPE_KEY` stands
  in, only on a localhost `APP_ORIGIN`; without a real key elsewhere every
  session is A and a B picture is refused. The browser can't open a seal:
  `check:blind --browser` fails on the dev key, `AES-GCM` or `ENVELOPE_KEY`
  in the browser bundle, and `server/calibration/envelope.test.ts` checks
  sizes and headers across very different items and that no response
  carries the words in plain form. A picture is the same however often
  it's fetched.
- Reveal (`calibration_sessions.reveal`): after each reading (`each`: the
  last answer names the item) or at the end (`end`: the last answer is
  only `Sealed`, `mine` leaves the session's readings out until it ends, and
  nothing of a finished item reaches the browser before then). endSession
  ends a session (sets `ended_at`, sets aside a reading under way) and
  reveals its finished readings; the page calls it when the last reading
  finishes or the tester ends early. `server/calibration/reveal.test.ts`
  checks it. The reveal can show the item coming out of its envelope
  (`readings/components/EnvelopeReveal.ts`), unless the tester turns it off;
  reduced motion skips it.
- `readings/components/ReadingRun.ts` runs one reading of a session on the
  Worker (the envelope, or the statement in words when not blind);
  `pages/practice/PracticePage.ts` opens the session, strings its readings
  together with the old site's baseline and permission checks, and reveals
  them after each reading or together at the end, as the tester chooses.
  It serves two pages by its `kind` prop: `/practice` (practice, blind or
  not) and `/sessions` (real calibration, "Calibration sessions", never
  under a Practice heading). The old `/custom` link opens `/sessions`;
  `/navigate` is navigation mode (below).
- Navigation mode (`server/calibration/navigation.ts`, `domain/Navigation.ts`,
  `pages/navigate/NavigatePage.ts`, step 7): the tester types an issue, and
  every step tests the one fixed statement (`NAVIGATION_STATEMENT`): Strong
  keeps column A, Weak keeps column B. The candidates are the catalog's
  written articles, by category, then subcategory, then article, skipping a
  stage with one option; each step splits the stage's remaining candidates
  into two halves at random, until one article is left, which the last
  answer names with its link. Both columns stay sealed until then: each is
  the one envelope picture (`GET /api/navigation-runs/:id/column`), in the
  session's A/B version (B seals a digest of the column), and before the
  last answer a response carries only the run's id and step, never a
  candidate, a stage or how many are left. The tester sends only the issue
  and Strong or Weak, so nothing can be chosen. If an answer's response is
  lost, the page offers to send the same answer again: the server answers a
  resend of the step just answered (`navigation_runs.last_strong`) with the
  same result and counts it once; a changed answer reads as unavailable.
  A run is a
  `calibration_sessions` row (mode `navigation`) plus a `navigation_runs`
  row. The issue is private: stored only in `navigation_runs.issue`, never
  sent back by the run's endpoints, never shown to anyone else. A run makes
  no readings, so it feeds no stats and no `item_stats`; a signed-in
  tester's run is theirs alone, an anonymous one belongs to whoever holds
  its id.
  Keeping runs (Matt, 2026-12-12) is the member's choice,
  `profiles.keep_navigation_runs`, on by default (Matt, 2026-12-13;
  Settings, "Your navigations"; `GET/PUT /api/account/navigation-runs-choice`).
  The column's own default is still 0 (0010): every `INSERT INTO profiles`
  must name `keep_navigation_runs = 1` (a test in `Account.test.ts` scans
  for it), a member with no row reads as keeping (`memberKeepsRuns`), and
  migration 0012 set existing rows to 1. Off, the
  issue is set to `''` in the same update that finishes the run, which
  reads the choice itself so turning it off mid-answer can't race; on, the
  dashboard lists the member's finished runs with a kept issue
  (`GET /api/account/navigation-runs`, newest first) and deletes one whole
  (`DELETE /api/account/navigation-runs/:id`, Matt, 2026-12-13: the run row
  and its navigation session, owner checked in the DELETE itself, the
  origin checked, and the same `RunNotFound` for an unknown id, another
  member's run or a run under way). Turning it off deletes the issues of
  their finished or ended runs (Settings asks first) and hands the runs
  back to the sweep, which deletes them whole once a day untouched; it
  doesn't delete the rows at once, since Matt's rule for turning it off
  names only the issue. Signed out,
  the issue is always deleted at the end. Ending a run early
  (`POST /api/navigation-runs/:id/end`, sent by "Start again"; the same
  empty answer for any id) ends its session and deletes its issue, kept or
  not. Cleanup (Matt, 2026-12-13; no scheduled job): each new run starts
  `expireAbandoned`, which takes runs untouched for over a day
  (`navigation_runs.touched_at`, set as a run opens, is answered, finishes
  or ends; `ABANDONED_AFTER_MS`). Every unfinished one (Matt, 2026-12-13:
  whatever the member's choice), every finished one whose issue is gone
  (it isn't listed, so its member couldn't remove it: finished, or its
  issue deleted, while keeping was off, even if keeping is on again), and
  the finished ones of signed-out testers and of members who don't keep
  runs, are deleted whole, with their navigation `calibration_sessions`
  rows (a session goes only once no run, reading or thread names it; runs
  make no readings and have no thread; `forgetRun` uses the same
  `deleteOrphanedSessions`), at most
  `SWEEP_BATCH` per open. The DELETE reads `touched_at` and the member's
  choice again itself, so an answer arriving at the same moment spares the
  run, and one arriving after finds nothing. Finished runs of members who
  keep runs, still holding their issue (the listed ones), are marked
  `navigation_runs.kept = 1` so the sweep never reads them again; no other
  run is ever marked (migration 0014 unmarks any unfinished or issue-less
  one an earlier sweep marked), so the flag can't hide a run to delete. A run past the day that the batch didn't reach is ended
  and loses its issue until a later open deletes it.
  Turning keeping off sets `kept = 0` on all the member's runs, so the
  sweep deletes them once they're a day untouched. The sweep reads only
  undecided runs (`navigation_runs_unswept`, migration 0013) and live rows
  (migration 0011's partial indexes); `schema.test.ts` checks the query
  plans. The last answer says whether the issue was kept
  (`Found.issueKept`), so the page tells the tester.
  `server/calibration/navigation.test.ts` checks the splitting, the stages,
  the sealing, the privacy and keeping; `server/navigation.sweep.test.ts`
  calls every endpoint by reflection as the owner, another member and
  signed out, with every run and session id, and fails if an issue reaches
  anyone but its owner's own dashboard list, or a running or signed-out
  run's issue reaches anyone. Keep it passing.
- Description calibration (step 8: `server/calibration/descriptions.ts`,
  `domain/Descriptions.ts`, `server/Descriptions.ts`, the topic editor).
  The editor proposes an edit of a topic's article to the server
  (`descriptions` table, status proposed / current / retired / withdrawn);
  proposing needs sign-in, and so does calibrating, like any real
  calibration (no approval either way). The server checks a
  proposal against the original article body (read with `Env.readAsset`,
  the ASSETS binding, and its catalog hash): only the editable text may
  change, and it must differ from the current description. A person has
  one open proposal per topic (a newer one withdraws the older) and at most
  `MAX_OPEN_PROPOSALS` still being calibrated across topics (a decided,
  "kept" one no longer counts), `PROPOSALS_PER_HOUR` an hour. A
  topic's current description is its original article (a row with body
  NULL, made with the first proposal) until an edit is approved; the topic
  page shows the approved edit, the editor starts from it, and drafts stay
  in the browser (`LocalCopies`), cleared once proposed.
  Descriptions are items of kind `description` (ref: `descriptions.id`),
  worded "“This description describes {title} well” calibrates above N.
  (description <id>)" and narrowed like any level, in the envelope. Real
  sessions draw them first (`descriptionsFirst` in `items.ts`): for each
  topic with a proposed edit, its current description while it has fewer
  than `APPROVAL_READINGS` (5) official revealed readings, else its
  proposals with fewer than 5; at random among those, skipping ones the
  session has read, ones the signed-in tester has read in any session,
  and topics the signed-in tester wrote an open description of (a
  proposal or the current approved edit). When none are left, the session draws topics from the
  less-calibrated pool as before. Practice never reads descriptions.
  Approval (`settle`, run when a description reading finishes and when a
  session ends): a proposal with at least 5 official revealed readings
  whose median (of each range's midpoint) is higher than the current
  description's, itself from at least 5, becomes current; the old one is
  retired; a tie keeps the current one. A member counts once per
  description (their first reading), and not at all while they wrote one
  of the topic's open descriptions. The swap is one D1 batch, so a topic
  always has exactly one current description. Approval and each proposal's count
  (`mine`, for the author) use only revealed readings (`REVEALED_NOW`), so
  neither can unseal a reading still sealed in a session revealed at the
  end. Description readings are filed under the description, never the
  topic: they never reach the topic's histogram or its `item_stats`, and
  descriptions have no stats endpoint. `descriptions.test.ts` checks it.
- Collective data (`server/calibration/stats.ts`, `domain/CalibrationStats.ts`):
  every real reading by a signed-in tester joins one shared dataset, read
  straight from `readings`; practice and anonymous readings never do. Readings are anonymous to others; only
  `mine` links them to their tester, for their own dashboard. A member can
  opt in to public readings (`profiles.readings_public`, off by default,
  in Settings): an item's stats then list their readings (range,
  precision, day, official or not) under their public name
  (`server/publicName.ts`, see "Profiles" below). `GET /api/calibration-stats/:kind/:ref`
  serves an item's stats for the histograms (step 6): only counts, split
  by resolution (above/below 200 from every reading; each precision's bins
  from readings made at that precision, with the counts used), filtered
  by `entry` (all, guided: without by-hand, hand: only by-hand; it
  replaced `audience` once sign-in was required), `tagged` (exclude, or include
  baseline-failed and permission-"no" readings in their own histogram,
  never merged into the official one) and `version` (all, A, B). It counts
  only revealed readings (`REVEALED_NOW`), never `item_stats` (counted
  while still sealed), so the stats can't unseal a reading. Only kinds in
  `STATS_KINDS` (topics) have stats; it refuses members by name, whatever
  is added later (step 9). `server/calibration/stats.test.ts` checks it.
- Members as calibration items (step 9: `server/calibration/members.ts`).
  **A member's level is hidden from every person: the member, admins and
  the site owner. No endpoint or page returns it, in any form (number,
  range or band).** `server/members.sweep.test.ts` calls every endpoint of
  `Api` (found by reflection, so new ones are swept too) as the member,
  their testers and signed out, with every id that could name the member,
  once member readings exist, and fails on any trace of the member or
  their level. It also makes every call twice on the same database, with
  the member at the lowest band and then the highest (and a running
  reading of them at two ranges), randomness and the clock held still, and
  fails if any response differs, so a level passed on in any form is
  caught, not only one in words. Keep it passing; extend it when you add a way in.
  - The pool: every member is in it unless they turn it off
    (`profiles.in_pool`, default 1; no profile row counts as in). A new
    account's first sign-in lands on `/welcome`
    (`pages/account/WelcomePage.ts`; the verify redirect sends only a newly
    made account there), which shows the setting on, to keep or turn off
    before going on; Settings changes it later (`GET/PUT /api/account/pool`).
    Only signed-in real sessions draw members, and never the tester, so a
    member never draws themselves. A member who leaves the pool can't be
    read on: their reading's next picture and answer are refused, so a
    finish isn't counted.
  - Pseudonyms: a reading of a member has `item_kind` 'member' and
    `item_ref` the member's pseudonym, an HMAC of their user id under a
    subkey of `MEMBER_KEY` (HKDF). Nothing stores the link to the user in
    plain form; a draw finds it by hashing pool members' ids.
  - Sealed at rest: from its start, a member reading's range, threshold and
    whose reading it is are sealed with AES-GCM in `readings.member_state`,
    so each step checks that one member is still in the pool with one
    indexed query (`inPool`), never a scan. Every real reading's step runs
    the same query, so a member's step asks the database no more than a
    topic's and can't be told apart by its timing (`members.test.ts`
    counts the queries). The plain columns keep only the start (0, 1000,
    200); a finished one keeps no range, threshold or count of statements.
  - Fixed length: a member reading always takes `memberSteps(precision)`
    steps, the most any reading can need (4 within 100, 8 within 10, 12
    exact, following `nextProbe`), so the count
    doesn't tell whether the member is below 200 (a range 200 wide
    narrows sooner than one 800 wide). Once narrowed, the steps left are
    sealed filler statements whose answers change nothing. Its band is added, sealed (AES-GCM, the
    pseudonym as additional data), to the member's row in `member_levels`:
    counts per band and the highest band they've been told of, nothing
    finer. `reading_count` there orders the pool; `updated_at` is a day.
  - Bands: Hawkins' three, by a reading's midpoint: force (below 200),
    power (200 to 499), the high levels (500 and up). A member's band is
    the median band of their official readings, settled from 3.
  - Told only of a rise: when their band passes the highest one they've
    been told of, a notice (the day only) is added inside their sealed
    `member_levels` row; the first settled band and any fall are never
    told. There is no plain notices table: a row naming the member would
    tell anyone reading the database that they rose. The dashboard shows
    "Your calibrated level rose." with no band or number
    (`GET /api/account/notifications`, `POST …/read`; the Worker finds the
    member's row by their pseudonym).
  - The envelope: a member is sealed as "Member #1a2b3c4d calibrates above
    200." (the label is the start of the pseudonym), padded like any item,
    so the file is the same size; version B is sealed with `ENVELOPE_KEY`
    like everything else. No name is ever sealed or shown: the tester holds
    in mind "the member sealed in this envelope", as with any sealed item.
  - The reveal says only "you calibrated a member": the answer and
    endSession return `{ _tag: "MemberReading" }`, `/readings/mine` lists it
    with its tags only, and the dashboard shows "A member" and "Kept
    private". Member readings never reach `item_stats`, the stats endpoint,
    the histograms, public readings or description priority.
  - Group stats: `groupBandCounts` refuses groups under 20 members and adds
    Laplace noise. Nothing needs it yet, so no endpoint serves it.
  - `MEMBER_KEY` is a Worker secret Matt sets (see `wrangler.jsonc`; never
    commit a value). Locally and in tests the fake `DEV_MEMBER_KEY` stands
    in, only on a localhost `APP_ORIGIN`; without a real key elsewhere no
    member is in the pool. `check:blind --browser` fails on the dev key,
    `MEMBER_KEY` or the member wording in the browser bundle.
  - Not built (LATER): splitting the key so no one person can unlock it.
  - **Plainly: whoever can change and deploy the code could still reach
    the levels** (the running Worker holds the key). These protections make
    that harder and visible, not impossible.
  - Tests: `server/calibration/members.test.ts` (keys, pseudonyms, bands,
    rise-only notices, group stats, the pool, sealing, reveal, the
    envelope) and `server/members.sweep.test.ts`. Topic-focused server tests
    use `makeTestApi({ memberPool: false })` so a draw is never a member.
- Threads: membership, moderation and proposals (step 10:
  `server/Threads.ts`, `server/threadMembers.ts`,
  `server/calibration/proposals.ts`, `domain/Threads.ts`,
  `pages/threads/`).
  - Access (`threads.access`): `open` (anyone reads, anyone signed in
    replies; every thread from before step 10) or `members` (only members
    get the body and replies, and reply; the title still lists, and search
    matches only its title).
  - Roles (`thread_members`, named in responses by an opaque handle, never
    a user id): the creator is a moderator, always, and can't be removed,
    demoted or leave. Moderators add people with any role, change roles
    and remove anyone but the creator; only the creator manages another
    moderator. Admins accept or decline requests and add or remove members.
    Members read, reply, propose and calibrate. The rules are `mayManage`
    and `mayGrant` in `domain/Threads.ts`, shared by the Worker and the page.
    On the page a member's role menu only picks a role ("Change role"
    applies it, since arrow keys move through a closed menu), and removing
    asks first, moving focus to "Yes, remove …" and back on "Keep …".
  - Joining (`thread_requests`): a signed-in person asks once; a moderator
    or admin accepts (they become a member) or declines. Someone removed is
    marked declined too. Leaving clears the request. Anyone not a member
    can start a similar thread (`threads.similar_to`; the page links
    `/threads?similar=<id>&topic=…`, which opens the composer with the
    topic), and moderates it.
  - Proposals (`thread_proposals`): a member proposes a statement (3 to
    200 characters, at most 400 bytes so it fits the envelope) and a
    threshold (1 to 25). It is an item of kind `proposal`, worded
    "“{statement}” calibrates above N. (proposal <id>)", drawn only by a
    real session calibrating that thread (`SessionSettings.thread`,
    `calibration_sessions.thread_id`, `/sessions?thread=<id>`; signed-in
    members only), never by its proposer, once per member, at random
    among the still-sealed ones (an opened one is never drawn: its
    statement shows in the thread, so a reading couldn't be blind). A
    reading stops if its reader leaves the thread.
  - The threshold: the proposal opens (`opened_at`) once `threshold`
    distinct members other than the proposer have each finished an
    official, revealed (`REVEALED_NOW`) reading of it (`settleProposals`,
    run at each finished proposal reading and at endSession). Until then
    its statement goes to no one but the proposer: the thread shows "A
    sealed proposal" with its count, and every reveal (answer, endSession,
    `mine`) names it only as a sealed proposal. Once open, the thread shows
    the statement and a histogram of its readings (`results`, the stats'
    `histogram`), to whoever can read the thread, except that a proposal
    which opened while someone is still reading it (or waiting for an
    end-of-session reveal) stays sealed to them until that reveal.
  - Thread-scoped: proposal readings never reach `item_stats`
    (`THREAD_SCOPED` in `items.ts`), the stats endpoint or the histograms,
    and ordinary real sessions never draw proposals.
  - Not built: notices (say, a request accepted or a proposal opened). If
    added, use a general notices table and keep member-level notices out
    of it (they stay sealed in `member_levels`).
  - Tests: `server/ThreadMembers.test.ts`,
    `server/calibration/proposals.test.ts` (ending with a sweep of every
    endpoint, by reflection, for a sealed proposal's statement while it is
    mid-reading, finished and awaiting an end reveal),
    `server/members.sweep.test.ts` (sweeps the thread endpoints with a
    members-only thread's ids too), `pages/threads/`.
- Histograms (step 6, `stats/`): `CalibrationHistogram` draws an item's
  stats on every topic page and on the featured pages except Hawkins and
  Muscle Testing (`features[id].topicId` names the catalog record a
  featured page's readings are filed under, e.g. Astrology's is
  "Astrology — The System"), and on Opinion articles sent for calibration
  (kind `opinion`; Mapping Emotions and Extractive and Regenerative Inner
  States now live there). Toggles: resolution (above/below 200, within 100, within 10, exact, and
  an older 50 or 25 while it has readings; each button showing how many
  readings it counts; an exact reading draws as a narrow column on its
  number), "Whose readings" ("All readings", or "Approved calibrators":
  readings by testers approved as they finished, guided or typed; it
  replaced "Entered by hand"). The approved view shows numbers only once
  `MIN_APPROVED_TESTERS` (5) distinct approved testers have read the item
  (per chart: official and tagged); below that it says so
  (`WITHHELD_TEXT`) and draws nothing, and it never lists public readings,
  so it can't tell who is approved. Failed baseline or
  "no" on permission (shown apart, in their own chart) and envelope
  version. Hawkins' level is listed and marked when his Map names the item
  (`hawkinsLevelOf` in `domain/hawkins.ts`: a level's name or its
  emotion). Each chart has an accessible name, focusable bars with a
  tooltip and a table; series colors are validated for both themes.
  Pages load it with `LazyCalibrationHistogram`, never a static import, so
  it stays out of the entry chunk and the pages' chunks.
- Home's `BlindTest` stays on the in-page demo deck (`Readings.layerDemo`),
  shown as the same envelope picture.

## Sign-in email

Sign-in is a magic link (`server/Auth.ts`, `domain/Auth.ts`, the header's
`session/components/AccountMenu.ts`). Phase 5b step 13 made the email ready
to switch on; it goes out through **Brevo** for now and can move to
**Cloudflare Email Sending** later by changing settings, not code (Matt,
2026-12-16: "set up so we can switch over in the future easily"). Nothing
is sent until Matt does the steps below. Matt's answers of 2026-12-13: the
Worker deploys to the Simplycuriouspod account, which holds the domain;
mail goes from `hello@iamsimplycurious.com`, and replies reach Matt
through `MAIL_REPLY_TO`.

### Mail provider

`MAIL_PROVIDER` (a plain var) picks exactly one sender (`pickMailer` in
`server/signInEmail.ts`, called once per isolate by `worker.ts`). There's
no fallback: if the chosen provider is missing a piece, nothing is sent and
sign-in stays "opens soon" (`/api/auth/status` says `available: false`),
even when the other provider is fully set up.

| `MAIL_PROVIDER` | Sender | Needs (plus a valid `APP_ORIGIN`) |
| --- | --- | --- |
| `brevo` | `brevoSender`: POST `https://api.brevo.com/v3/smtp/email` | the `BREVO_API_KEY` secret, `MAIL_FROM` |
| `cloudflare` | `emailSender`: the `send_email` binding `EMAIL` | the `EMAIL` binding, `MAIL_FROM` |
| unset or blank | as `cloudflare`: the behaviour before Brevo, so an `EMAIL` binding alone keeps working and a `BREVO_API_KEY` alone sends nothing (the Worker logs that MAIL_PROVIDER isn't brevo) | |
| anything else | none; the Worker logs why | |

- Brevo request: headers `api-key`, `content-type: application/json`,
  `accept: application/json`; body `sender { name: "Simply Curious",
  email: MAIL_FROM }`, `to [{ email }]`, `subject`, `textContent`,
  `htmlContent`, and `replyTo { email }` only when `MAIL_REPLY_TO` is set.
  A 2xx is success. Any other status, or a network error, gets the same
  "We couldn't send your sign-in email" answer as any failed send, and the
  log line says only `Brevo answered <status>` or `Brevo: network error`.
  Brevo's response body is never read (it may echo the address); the key,
  address and link are never logged or returned.
- `BREVO_API_KEY` is a secret, never a var, and never in the repo.
- Tests (`server/signInEmail.test.ts`): each provider with a fake (a
  stubbed fetch for Brevo, the binding for Cloudflare), the exact Brevo
  request, non-2xx and network failures, availability (status and request)
  for each combination, no test links while Brevo is set, and a sweep that
  the key reaches no response body or log line.

Matt's own steps for Brevo (the session can walk him through them):

1. In Brevo (the account the live site's newsletter uses, or a new free
   one), Senders, Domains: authenticate iamsimplycurious.com (DKIM and the
   Brevo code record; the DNS is in the Simplycuriouspod Cloudflare
   account). It may already be done if the newsletter sends from it. Add
   to the existing SPF and DMARC records rather than replacing them.
2. Route `hello@iamsimplycurious.com` to an inbox he reads (Cloudflare
   Email Routing works on the free plan), then add it as a sender in
   Brevo (Senders). Brevo may mail a confirmation code to it, so route it
   first.
3. SMTP & API, **API keys** tab (not "SMTP keys": an SMTP key, starting
   `xsmtpsib-`, is refused by the API; an API key starts `xkeysib-`):
   create a key named "simply-curious-web sign-in". From `web/` on the
   Mac: `npx wrangler secret put BREVO_API_KEY` and paste it at the prompt
   (never in a chat or a file).
4. In Brevo, Security, Authorised IPs: if blocking of unknown IP
   addresses is on, turn it off. Workers send from no fixed address, so
   with blocking on every send answers 401. (Not checkable from here;
   if the setting isn't there, nothing to do.)
5. Optional, if Brevo offers it for transactional email: turn off open
   and click tracking, so the sign-in link isn't rewritten through a
   Brevo redirect and no tracking pixel is added. The email itself has
   none (see below); Brevo can add them.
6. In `wrangler.jsonc`, uncomment the `"vars"` line, put a comma after the
   `]` that closes `"d1_databases"` just above it, and set
   `"MAIL_PROVIDER": "brevo"`, `"MAIL_FROM": "hello@iamsimplycurious.com"`
   and `"APP_ORIGIN"` to the address people actually use
   (`https://simply-curious-web.simplycuriouspod.workers.dev` until the
   custom domain moves, then `https://iamsimplycurious.com`). Leave
   `"send_email"` commented out. Optionally set the `MAIL_REPLY_TO`
   secret.
7. From `web/`: `npm run build`, then `npx wrangler deploy`.
   `GET /api/auth/status` then answers `{ "available": true }`. Sign in
   with his own address. If it says "We couldn't send your sign-in
   email", `npx wrangler tail` shows `Brevo answered <status>`: 401 is the
   key (or step 4), 400 usually a sender Brevo hasn't confirmed (step 2).
   If it still says "opens soon", the tail shows which piece is missing.

Switching to Cloudflare later (with the Workers Paid plan): onboard
iamsimplycurious.com to Email Sending, set `"MAIL_PROVIDER": "cloudflare"`,
uncomment `"send_email": [{ "name": "EMAIL" }]` in `wrangler.jsonc`,
deploy, check a sign-in email arrives, then
`npx wrangler secret delete BREVO_API_KEY` and revoke the key in Brevo.

### How sign-in works

- `POST /api/auth/request` stores only the SHA-256 of a 32-byte token
  (`login_tokens`, `LINK_MINUTES` = 15). The link opens a confirm page whose
  same-origin POST claims the token in one UPDATE (unused and unexpired), so
  it works once and mail scanners can't spend it.
- Limits: `LINKS_PER_IP_HOUR` (hashed `cf-connecting-ip`, `link_requests`)
  and `LINKS_PER_EMAIL_HOUR` (tokens per address).
- Addresses are trimmed and lowercased, then `isEmail` (`server/tokens.ts`)
  accepts only plain ASCII dot-atom addresses on DNS-label domains: no
  quotes, spaces, control characters, `<>,;:` or brackets, so nothing can
  reach the email's To field as another recipient or header line. Non-ASCII
  addresses are refused (Matt, 2026-12-13: not for now).
- No account enumeration: a member and a stranger get the same answer;
  asking creates no account, following the link does (`Auth.test.ts`).
- The message (`server/signInEmail.ts`, `signInEmail`): subject, plain text
  and an HTML twin with inline styles only, no images, remote resources or
  tracking; the link is the only URL; it says the link works once, when it
  expires, and "Didn't ask for this? You can ignore this email". The link is
  escaped in HTML. With `cloudflare`, `emailSender` sends it through the `send_email` binding's
  builder form (`from: { email: MAIL_FROM, name: "Simply Curious" }`, `to`,
  `subject`, `text`, `html`, and `replyTo` when `MAIL_REPLY_TO` is set);
  Cloudflare writes the MIME, Date, Message-ID and DKIM. No custom headers.
  With `brevo`, the same fields go to Brevo (see "Mail provider").
- `MAIL_REPLY_TO` (Matt, 2026-12-13: replies should reach him; optional,
  no address in the code): one plain ASCII address on any domain
  (`mailReplyTo`, the same `isEmail` rule as sign-in addresses). Unset,
  there's no Reply-To and replies go to MAIL_FROM. Set but invalid, the
  email still goes, without a Reply-To, and the Worker logs why.
- `APP_ORIGIN` is reduced to its origin (`appOrigin` in `server/Env.ts`:
  a trailing slash or path is dropped) and must be https, or http on
  localhost; otherwise the Worker logs why and sign-in answers 503. Links
  are always `${APP_ORIGIN}/api/auth/verify?token=…`, never built from the
  request.
- `MAIL_FROM` must be a plain address on `iamsimplycurious.com` (`mailFrom`:
  no subdomain, no display name), for either provider. Otherwise the Worker
  binds no mailer and logs why (`pickMailer`).
- With no mailer: production answers 503 "Email sign-in isn't available
  yet." before storing anything, and never returns a link. Test links
  (returned as `testLink`, shown in the menu) need all of
  `AUTH_TEST_LINKS=1`, a localhost `APP_ORIGIN` and a request that arrived
  on localhost (`testLinksAllowed`), and never apply while a sender is
  configured (Brevo or `EMAIL`).
  "Arrived on localhost" reads the request's own URL (`originalUrl`), never
  the Host header (`HttpServerRequest.toURL` trusts it and defaults to
  localhost).
- `GET /api/auth/status` answers `{ available }` (`signInAvailable` in
  `server/Auth.ts`: an `APP_ORIGIN` and either a mailer or allowed test
  links, the same rule `request` uses). The menu asks it while signed out
  (`session/queries/AuthStatus.ts`); while it's false the sign-in panel shows
  "Sign-in opens soon", one line, and "See what's ready now" (/about) instead
  of the form (`SIGN_IN_SOON` in `AccountMenu.ts`). If the lookup fails the
  form shows. Signed in, the header shows the member's initial; its menu has
  the email, Dashboard, Settings and Sign out. Either panel closes on
  Escape, Cancel or its button, a press outside, focus leaving it and a new
  page (its `path` prop, from the header). The account's CSS is
  `session/components/AccountMenu.css`.
- The menu shows only the sign-in errors' own messages (`InvalidEmail`,
  `TooManyLinks`, `SignInUnavailable`) in its `role="alert"` note; any other
  failure (offline, a platform error page) reads "Something went wrong.
  Please try again.", never a client error such as "StatusCodeError (503)"
  (`AccountMenu.play.test.ts`).
- A failed send deletes the token, answers 503 "We couldn't send your
  sign-in email…", and logs the error with the address and token redacted.
- Tests: `server/signInEmail.test.ts` (message shape, MAIL_FROM, the Worker
  with a fake EMAIL binding) and `server/Auth.test.ts` (flow, limits,
  test-link gating, no enumeration, send failure).

**To switch on email (Matt; none of this is done):**

1. iamsimplycurious.com is already in the Simplycuriouspod account, which
   the Worker deploys to (`account_id` in wrangler.jsonc; Matt chose it on
   2026-12-13), so the domain doesn't need to move.
2. Onboard the domain to Cloudflare Email Sending (Email Service) and let it
   add the DNS records it asks for (SPF, DKIM, and a DMARC policy). The live
   site sends through Brevo today, so merge its SPF and DMARC records with
   the new ones rather than replacing them.
3. Verify the sender `hello@iamsimplycurious.com`. Replies go to
   `MAIL_REPLY_TO` when it's set; if you leave it unset, route
   `hello@iamsimplycurious.com` to a real inbox with Email Routing instead.
4. In `wrangler.jsonc`, uncomment `"send_email": [{ "name": "EMAIL" }]` and
   set `vars` `APP_ORIGIN` (the public origin) and
   `MAIL_FROM` = `hello@iamsimplycurious.com`. Set `MAIL_REPLY_TO`, the
   address you want replies at (one plain ASCII address), as a secret so
   it stays out of the repo:
   `echo "you@example.com" | npx wrangler secret put MAIL_REPLY_TO`.
5. Deploy, request a link for your own address, check it arrives (not in
   spam), opens the confirm page and signs in once, and that replying to it
   goes to your MAIL_REPLY_TO address. If it says "isn't available yet",
   check the Worker logs for the MAIL_FROM message; a missing Reply-To logs
   a MAIL_REPLY_TO message.

## Profiles

- Step 12: each member chooses which fields others see
  (`profiles.show_first_name`, `show_username`, `show_location`,
  `show_bio`, migration 0010; names shown and location and bio hidden by
  default, as before). Settings, "Who sees what", saves each checkbox at
  once (`GET/PUT /api/account/profile-visibility`); the profile form always
  shows the member every field of their own.
- `PUBLIC_NAME` (`server/publicName.ts`) is the only way to show someone
  else's name: the shown username, else the shown first name, else "A
  member". Threads, replies, members' lists, requests, proposals, events
  ("Added by") and public readings use it. `PUBLIC_USERNAME` is the shown
  username or NULL, for links. Never read `p.username` or `p.first_name`
  for someone else directly. Adding a member to a conversation by username
  matches only a shown username (`show_username = 1`): a hidden one reads
  as "no one has that username", or anyone could start a conversation to
  probe who has it. Checking a username is free on save must see hidden
  ones too (usernames are unique), so it can still tell a member that a
  hidden username is taken.
- Public profiles: `domain/Profiles.ts`, `server/Profiles.ts`, `profiles/`,
  `pages/profiles/ProfilePage.ts` at `/profiles/:username`. The SQL selects
  a hidden field as NULL, so it never leaves D1. A hidden or missing
  username reads as the same 404. Thread authors and repliers link there
  when `authorProfile` (their shown username) isn't null. Never a level,
  never an id. Tests: `server/publicName.test.ts`, `server/Profiles.test.ts`,
  `server/Account.test.ts`, `pages/profiles/`.

## Events

- Files: `domain/Events.ts`, `server/Events.ts`, `events/`, `pages/events/`
  (`EventsPage`, `EventPage`, `NewEventPage` at `/events/new`,
  `EditEventPage` at `/events/:id/edit`).
- Anyone reads upcoming events. A signed-in member says they're going (until
  it starts), **adds an event** (step 11 of phase 5b), changes their own
  until it starts and removes their own; a site admin removes any event
  (Matt, 2026-12-13).
  Signed-out visitors can't add one: sign-in is a magic link, so an account
  is the only abuse brake there is. Adding is open to every member for now;
  revisit if it causes problems.
- Rules for a new event live in `eventProblems` (`domain/Events.ts`), shared
  by the form and the Worker: title 3–120 characters on one line; a type
  from `eventTypes`; starts in the future and within two years; ends (if
  given) after it starts and within 14 days; description up to 2000
  characters. Title and description refuse control characters (C0 but tab
  and newline, DEL, C1), bidi embedding/override/isolate controls, line and
  paragraph separators and unpaired surrogates; a title needs 3 characters
  besides zero-width formatting ones. Link optional, `http:`/`https:` only
  with a host and no user name or password, at most 500 characters both as
  typed and once normalized (`safeLink`). The Worker sends
  every problem by field in `InvalidEvent`.
- Times: the form's `datetime-local` values are read in the browser's
  timezone (`localTimeToSeconds`) and sent as Unix seconds; pages show them
  in the viewer's timezone.
- At most `MAX_UPCOMING_EVENTS` (5) upcoming events per member, counted
  inside the insert so concurrent requests can't pass it together.
- Changing an event: `PATCH /api/events/:id` with the same payload and
  `eventProblems` as a new one, the origin check, creator only
  (`NotYourEvent`, admins included) and not started (`EventStarted`, also
  checked in the UPDATE itself). An upcoming event stays upcoming (a start
  in the future is a rule), and a started or past one can't be changed, so
  an edit can't move a past event back into the future past the cap.
- Site admins: the `ADMIN_EMAILS` secret (sign-in addresses, separated by
  commas; `adminEmails` and `isAdmin` in `server/Env.ts`, `env.admins`).
  Not in D1 or the repo. Entries that aren't one plain address (a display
  name, a semicolon) are dropped, and the Worker logs how many, never
  which (`siteAdmins` in `worker.ts`). An admin may remove any event (the same soft
  remove); nothing else. Responses never say who is an admin: an event's
  `canRemove` tells only the viewer what they may do. `makeTestApi` and
  `serverHttpClient` take `admins` for tests.
- `events.created_by` (migration 0009) stays in D1. Responses carry only
  `addedBy`, the creator's public name (`PUBLIC_NAME`, NULL for events
  added with SQL), `mine`, `canEdit` and `canRemove`. Removing sets
  `status = 'removed'`; the creator or a site admin can, after confirming;
  events added with SQL can be removed only by an admin. The member-level sweep adds an event as the member, so the
  event endpoints are swept with a real id.
- Member text is rendered as text (never HTML), with line breaks kept by CSS.
  The link is checked again in the Worker's response and before it becomes
  an `href`, and carries `rel="noopener noreferrer nofollow ugc"`.
- The new-event form: labelled fields, `novalidate` (the shared rules are the
  only ones), an error summary that takes focus with a button per problem
  that focuses its field, `aria-invalid` and `aria-describedby` on each field,
  and the type as radio buttons. On success it opens the new event. The
  form view, messages and checks (`eventFormView`, `NewEventMessage`,
  `checkForm`) are shared with `EditEventPage`, which fills the form from
  the event (`formFromEvent`) and opens the event once saved.

## About and the home hero

- The words that say what Simply Curious is, where it's at, how to help and
  the larger vision live in `domain/about.ts`, as plain data: the hero's
  tagline and purpose line (`hero`), Home's "What this is" (`homeMessage`), Home's "Where we are"
  section (`homeSummary`) and the `/about` page (`about`). The copy is a
  draft for Matt's review; edit the words there, not in the pages.
- `/about` (route `About`, title "About Simply Curious") is
  `pages/about/AboutPage.ts`, static and loaded on demand like
  Talk with Matt. It has four `h2` sections; the status list is grouped as
  Ready to use now, Opening soon and Later, dated with `about.status.asOf` (update
  the date when the list changes). "About" is the first item in the menu
  (`domain/nav.ts`).
- Home opens with the full-screen opening (see "Opening animation"), then,
  in this order (PORT-PLAN.md, "Look and feel" step 4): "What this is"
  (`components/HomeMessage.ts`, words in `homeMessage`), "Where we are"
  (`homeSummary`), how blind testing works (`#demo`: four short steps, then
  the demo), what the community decides (`#decide`: article edits, thread
  proposals, later site changes, each with its status and a link), a
  featured page picked at random (`#featured`), the Map (`#map`), the
  archive's categories (`#archive`), the Möbius rings (`#whole`) and how to
  help (`#contribute`: four cards, the Discord link once
  `DISCORD_INVITE_URL` is set, and /about). The words of the sections from
  `#demo` on are DRAFT copy in `domain/home.ts` (`homeSections`), except the
  Möbius section, whose words stay in `pages/Home.ts` while Matt chooses new
  ones (the rings themselves were reworked per `briefs/mobius-home-brief.md`;
  see "Feature pages", the Twisted Polygon Rings). The old
  book, "Testing blind", "Let the practice build the site", "Explore what's
  here" and "Who can contribute" sections are gone (folded into these).
  `Home.play.test.ts` checks the order.
- Every Home section is `Section(h, id, { eyebrow, title }, wide)`: a
  small-caps eyebrow and an `h2`, on the reading measure, or the wide one
  with `.is-wide` (decide, featured, Map, archive, contribute), whose
  eyebrow, heading and lede stay at reading width.
- **The featured card** (`components/FeaturedCard.ts`): the pick is a
  Command (`PickFeature`, `Math.random` through the pure
  `pickFeature(random)` in `domain/home.ts`), issued by `init`, so it
  happens in the browser on each visit, from the nine featured pages
  only (static data; nothing under test can reach it). Until it lands, a
  placeholder of the same size (`aria-hidden`) holds the place; the body has
  a fixed minimum height and the title and blurb are clamped to two lines
  (three, with a taller body, below 24rem, so nothing is cut off at 320px),
  so the card never changes size (checked at 320 to 1440 for all eleven then,
  with none clipped).
  Sacred Geometry shows its own picture (`featureImages`); the others a
  line emblem in `--gold` (`components/featureEmblem.ts`, decorative).
  Tests: `FeaturedCard.scene.test.ts`, `domain/home.test.ts`.
- "What this is" has two buttons: "Try a blind reading" (`#demo`) and a
  second that follows sign-in: "Calibrate for real" (`/sessions`) when
  `/api/auth/status` says sign-in is available, otherwise "Explore the
  archive" (`/archive`), so the page never sends people to a session they
  can't start.
- **The Map as bars** (`components/MapBars.ts`, look-and-feel step 5;
  replaced the old `HawkinsScale` table): one button per level, highest
  first, from `domain/hawkins.ts` only, the threshold line between Courage
  and Pride. Each bar's length is `barShare` (its number over 700, at least
  3%). The name and bar always show; the number and emotion
  (`levelDetail`) show on hover (CSS), focus and a tap (the Model's
  `active`, since a tap doesn't reliably focus or hover a button on phones),
  their room kept when hidden so nothing moves. Every button's
  `aria-label` is "Courage, 200 · Affirmation" whether shown or not. One
  tab stop (roving tabindex): arrow keys, Home and End move focus
  (`HtmlCommand.focus`). Words (`barsTitle`, `barsHint`, `threshold`) are
  DRAFT copy in `homeSections.map`. Tests: `MapBars.test.ts`.
- **Category icons** (`components/categoryIcon.ts`): one line icon per
  archive category (48-unit grid, gold strokes, `aria-hidden`), a plain ring
  for a slug it doesn't know; shown in Home's category cards
  (`CategoryPanel`, beside the name) and the /archive index's category
  cards. The
  `.feature-emblem` and `.category-icon` stroke styles live in `styles.css`.
  Tests: `categoryIcon.test.ts`, `ArchivePage.scene.test.ts`.
- **The ring background** (`.home-below` in `Home.css`): everything below
  the opening sits in one wrapper whose background is three soft radial
  glows (gold on cream in light, a deep-night lift of `--bg-elevated` in
  dark) and whose `::before` is `--gold` masked by an inline SVG of six
  concentric rings, three sets at different heights. No image to
  download, no fixed attachment (scrolls with the page), behind the
  content (`isolation`, `z-index: -1`), no layout effect. The first glow is
  clear at the wrapper's top edge, so it meets the opening without a seam.
- **Reveal on scroll** (`components/reveal.ts`, the `Reveal` mount on each
  `Section`; not the message): a section that starts below the fold gets
  `.reveal` and, once it enters the screen, `.is-revealed` (opacity and a
  1.25rem rise over `--dur-fade`, `--ease`; observed once). No class at all
  with reduced motion, without IntersectionObserver or for a section
  already in view, so nothing is hidden if script fails. The hiding rule is
  `@media screen` only, so printing or saving Home as PDF before scrolling
  shows every section (tested in `reveal.test.ts`). Pure logic
  `startReveal` with a fake observer in `reveal.test.ts`.
- **Featured index cards** (`pages/archive/FeaturedIndex.ts`) open with a
  fixed 3:2 media box: the page's own picture where `featureImages`
  (`domain/featured.ts`) has one (Sacred Geometry only; lazy, async, sized,
  described), else its decorative emblem, as on Home's featured card. No
  stand-in pictures. Archive topic cards have none: the only article
  pictures in `public/` are Sacred Geometry's; the articles' other figures
  are credited remote images or inline diagrams loaded with the article.
  Tests: `FeaturedIndex.scene.test.ts`.
- Step 5 checks (2026-12-18): no sideways scroll at 320 to 1440 in both
  themes on Home, /archive, /archive/featured and the Awe article; CLS at
  most 0.011 (Home, 390px, scrolled through); Lighthouse Home performance
  86 to 91 over four runs, accessibility 100; no console errors.

## Header, menus and footer

Look-and-feel step 2 (Matt, 2026-12-15).

- **Menu data** is `domain/nav.ts`, pure and shared: `nav` (About; the
  Featured, Calibrate, Explore and Community groups; Talk with Matt sits in
  Community for now, Matt 2026-12-24; Featured also lists the coming soon
  pages /human-design-discovery-engine, /currency-bypass and /muscle-testing-games),
  `allLinks`, `footerGroups` and `currentFor(path)` (the longest matching
  href wins; `page` for the link to that page, `section` for a page inside
  one, such as a thread). Featured's links and one-line blurbs come from
  `domain/featured.ts` (`blurb`; the blurbs and the I Ching and Möbius
  summaries are drafts for Matt). `nav.test.ts` checks every href parses and
  is never a redirect.
- **Discord:** `DISCORD_INVITE_URL` in `nav.ts`, empty until Matt sets the
  server up. While it's empty the Community panel, the sheet and the footer
  show "Discord — opening soon" as plain text, not a link.
- **Moved pages:** I Ching and Möbius are featured pages
  (`/archive/featured/i-ching`, `/archive/featured/mobius`, drawn in the entry
  chunk); the conversations page is `/talk-with-matt` ("Talk with Matt"), now
  Matt's coaching page "Jump Start Your Life with Matt" (text from his
  Claude Doc "Talk with Matt page", rev 17; email only, booking link later).
  `/i-ching`, `/mobius` and `/conversations` redirect with a history replace
  (`redirectFor` in `App.ts`; the Worker serves the SPA for every path, so
  redirects are client-side). The old `#/hash` aliases (`#/iching`,
  `#/i-ching`, `#/mobius`, `#/conversations`) point at the new paths
  (`domain/legacyRoutes.ts`).
- **Header** (`navigation/components/SiteHeader.ts` and `.css`): sticky, one
  row at every width, 64px (56px at 1040px and below). Ring mark (a CSS mask
  of `public/logo/sc-logo-mark-thick.svg` in `--mark-color`) and the
  Cormorant wordmark. Past 4px of scroll it takes a surface, border and
  shadow (`data-scrolled`), with no layout change.
- **Dropdowns** (above 1040px) are plain buttons and handlers, not the kit's
  NavigationMenu, whose keyboard handling doesn't run under TestHost. A
  group opens on click or after 120ms of mouse hover (it closes 220ms after
  the pointer leaves; touch ignores hover); one panel at a time. Escape
  closes and refocuses the group's button; so do an outside press, focus
  leaving the nav and a route change (the `path` prop). A click on any
  header, panel or sheet link closes the menu at once (`ClickedLink`), so a
  link to the page already shown, which changes no route, closes it too and
  puts focus back on the button that opened it. Left/Right/Home/End
  move along the top row, ArrowDown opens and enters a panel,
  Up/Down/Home/End move inside it. Buttons carry `aria-expanded` and
  `aria-controls`; the current group has `aria-current="true"` and a gold
  underline, the current link `aria-current="page"`.
- **Mobile sheet** (1040px and below): the 44px "Menu" button's three lines
  turn into an X (300ms, `--ease`; instant with reduced motion). The sheet
  (`#site-menu`) lists every link under small-caps labels. While it's open
  the header emits `ChangedSheet`, and App makes the skip link, `main` and
  the footer `inert`, which keeps focus in the header; `html:has(...)` locks
  scroll. Escape, the X, a route change and widening past 1040px close it;
  focus returns to the button. Below 480px Sign in shows as its icon.
- **Theme toggle in the row at every width** (Matt, 2026-12-18): theme,
  then account, then (1040px and below) the menu button, all 44px; it fits
  at 320px with room to spare. The sheet's own "Theme" row is gone, since
  the header one is always visible. Same `ThemeToggle` component and icons
  (moon in light, sun in dark). Test: `SiteHeader.play.test.ts` (one theme
  button, in `.header-tools`, before the account and menu buttons).
- **Footer** (`navigation/components/SiteFooter.ts` and `.css`), drawn by
  App on every page: a large ring mark (72px, 88px from 640px) centred at
  the top with the "Simply Curious" wordmark centred under it, one link
  home (Matt, 2026-12-18), then `footerGroups` across the full width (Featured by "All
  featured pages"), the independence line (`FOOTER_NOTE`, Matt's wording;
  don't paraphrase it) and the year.
- Tests: `SiteHeader.play.test.ts` (dropdown keyboard, hover, outside
  press, the sheet), `App.test.ts` (redirects, current marking, sign-in
  status, the footer, inert page), `server/Auth.test.ts` (the status
  endpoint).

## Palette preview (temporary)

Temporary palette preview for Matt (2026-12-16); remove after he picks. It
lets him compare the two open colour choices on the real site:

- `?palette=dark-gold|dark-green`: the dark theme's accent. Dark green swaps
  `--gold`, `--gold-text` and `--mark-color` for a green family in the dark
  theme only (the toggle and the system setting); primary buttons and chosen
  pills take a deeper green fill with white text; the histogram keeps gold
  for official readings. Dark gold is today's look, labelled.
- `?faces=soft|strict`: the Möbius faces. Strict alternates gold and green
  faces with lightness steps (`strictFaceHsl`); soft is today's colour cycle.
- Either or both; `=reset` clears one. The choice sets `data-palette` /
  `data-faces` on `<html>` and is kept in sessionStorage
  (`sc-palette-preview`); the parameters are then dropped from the address
  bar. A badge at the bottom-left names the preview, with "Back to default".
  No parameter and nothing stored: nothing changes.

Everything is in `src/preview/` (`palettePreview.ts`, `.css`, `.test.ts`).
To remove it: delete `src/preview/`, then each line marked "Temporary
palette preview for Matt" in `src/main.ts` (the CSS import, the import and
the `startPalettePreview()` call) and `src/mobius-rings/ringsScene.ts` (the
import, `faces` / `faceTint`, whose original line is in the comment there,
the `, g` argument at its two call sites, `stopFaces`), then this section.
To keep a choice instead, move its tokens into `src/styles.css` and its
face colours into `ringsScene.ts` first.

## Design tokens

The look matches the live iamsimplycurious.com. Every stylesheet builds on
the tokens at the top of `src/styles.css`; don't hard-code colours, sizes,
radii, shadows or timings in a page's CSS (the only exceptions are the
envelope pictures' fixed dark backing and the white backing behind images
from other sites). Two pages live outside the app's CSS and inline the
same palette by hand: the sign-in confirm page (`server/Auth.ts`, Spectral
from `/fonts`) and the sign-in email (`server/signInEmail.ts`, light only,
system sans, since mail clients don't load web fonts). The envelope picture
(`domain/envelope.ts`) is drawn in the dark `--bg` and `--gold`.

- **Fonts:** self-hosted in `public/fonts/` (latin and latin-ext woff2 from
  @fontsource, SIL OFL texts beside them), declared in `src/fonts.css`, the
  body and heading faces preloaded in `index.html`. No third-party font
  requests. `--font-display` is Cormorant Garamond (headings, wordmark,
  display numbers; 400, 400 italic, 500, 600); `--font-body` is Spectral
  (everything else, small UI labels and chart text included: no sans stack,
  so the site reads as one voice; 400, 400 italic, 500, 600). `--font-mono`
  only for the editor's raw JSON. Form controls inherit the body font.
- **Colours:** `--bg`, `--bg-surface`, `--bg-elevated`, `--border`,
  `--border-strong` (form controls, 3:1), `--gold`, `--gold-text` (gold for
  small text, 4.5:1), `--mark-color` (deep green in light, gold in dark: links,
  primary buttons, chosen pills, checkboxes), `--on-mark`, `--strong`,
  `--text-primary`, `--text-secondary`, `--danger`, `--focus`. Dark values sit
  under `:root[data-theme="dark"]` and the `prefers-color-scheme` fallback;
  the theme toggle (`components/ThemeToggle.ts`) is a sun/moon icon button. Every text pair passes WCAG AA in both.
- **Type scale:** `--text-xs` 13px, `--text-sm` 14, `--text-base` 16,
  `--text-md` 18, `--text-lg` 22 (card headings), `--text-xl` (h2),
  `--text-2xl` (h1), `--text-3xl` (display); the top three are `clamp()`s.
- **Space:** `--space-1` to `--space-9` (4px to 96px). **Radii:**
  `--radius-sm` 6px (inputs, notices), `--radius-md` 14px (cards, figures,
  panels), `--radius-pill` (buttons, pills, badges). **Shadows:**
  `--shadow-sm` (cards at rest), `--shadow-md` (hover, popovers, dialogs).
- **Motion:** one curve, `--ease`; `--dur-fast` 150ms (hover, colour),
  `--dur-slow` 300ms (shadows, reveals), `--dur-fade` 600ms (the landing's
  fades). All three are 0 with reduced motion. `--dur-dolly` 1400ms is the
  opening's camera move and word dissolve (it must equal `DOLLY_MS` in
  `domain/hexagramStar.ts`; a test checks); with reduced motion it becomes
  `--dur-crossfade` 400ms.
- **Widths:** `--width-reading` 680px and `--width-wide` 1120px, centred, with
  `--gutter` either side. `.page`, `.i-ching`, Home's sections and a topic
  page (`.archive.archive-reading`) use the reading width; archive listings,
  Common Ground, the Möbius page and Home's `.is-wide` sections the wide one.
- **Shared components** (in `styles.css`, by selector list, so a new page
  joins by adding its class there): one card surface and one card-heading
  style (Cormorant 600, `--text-lg`); one eyebrow (gold, small caps spacing,
  `--text-xs`); `.button` (primary, filled `--mark-color`) and
  `.button.secondary` (outline; `.archive-button` looks the same); pills
  (`.pill`, `.stats-pill`, `.archive-chip`; `.is-on` takes the primary
  fill); form controls styled globally (border, radius, `accent-color`,
  placeholder, custom select arrow, themed date picker); one error style
  (`[aria-invalid="true"]` border, `.error-message` text in `--danger`).

## Opening animation

The first screen of Home, and the figure at the top of the I Ching page: Qian
(heaven, six solid gold lines) and Kun (earth, six broken lines) fold into two
tetrahedra that join into a star tetrahedron, which settles into the Star of
David: a 44-second timeline that plays forward, then backward to the start,
then forward again (Matt, 2026-12-18: no fade to black, a ping-pong loop).

- **Geometry and timeline** are pure, in `domain/hexagramStar.ts` (tests in
  `hexagramStar.test.ts`): the tetrahedra, which edge each hexagram line
  becomes, the phases (`PHASES`: lines, fold, turn, join, star, david),
  `poseAt(t)` for any time on the timeline ([0, DURATION]),
  `describeTime` for the scrubber's spoken value, the framing (`FRAME`,
  `fieldOfView`, `project`) and the particle field.
- **The Star of David** (phase `david`, 36–44 s): the turning star ends its
  turn (`STAR_OF_DAVID_YAW`) with a corner of Qian's base straight up while
  it tilts its threefold axis (y, through both apexes) toward the viewer
  (`SETTLE_TILT`); it flattens along that axis (`flat`, so both triangles
  are the same size under perspective), the apex edges, which would show as
  spokes, thin away (`shown`, per segment: rods shrink in radius, halos fade
  by an instance attribute) and Kun's breaks close; complete at
  `STAR_OF_DAVID_TIME` (41 s), then held. Tests project it and check two
  equilateral triangles round one centre, 60° apart, Qian up.
- **Forward and back:** the scene keeps a clock and shows
  `timelineAt(clock)`, a triangle wave over `LOOP` = 2 × DURATION, so
  reverse runs at the same pace and nothing ever fades out (`poseAt` has no
  opacity). A scrub sets the clock with `clockFor`, which keeps the current
  direction. The scrubber still shows the one-way timeline; while it plays
  back, its thumb runs backwards.
  The SVG still (`StarStill` in `StarAnimation.ts`) and the Three.js scene
  both draw from `poseAt`, so the still is the scene's first frame
  (`POSTER_TIME`).
- **The scene** is `star-animation/starScene.ts`, which only the
  `RenderStar` mount (`RenderStar.ts`) imports, with `import()`, so three.js
  stays out of the entry chunk. On Home it loads after first paint
  (`afterFirstPaint`: the load event, two frames, then idle); on the I Ching
  page when the canvas nears the screen (`whenNear`). Until then, and if
  WebGL is missing, the context is lost or the renderer is software
  (SwiftShader, llvmpipe: `isSoftware`), the still stays. For headless
  checks of the 3D, set `localStorage["star-software"] = "allow"` first.
  The scene reads `--gold`, `--mark-color` and `--bg` at runtime and again
  when the theme or palette changes; pixel ratio is capped at 2; it draws
  only while visible (and the tab is shown) and idles when nothing moves; it
  disposes of everything (`starScene.test.ts`, with a fake host).
  The look: each line or edge is a round-ended rod (an instanced cylinder
  plus two sphere caps, set inside the segment so lengths and the Kun gap
  are as seen), lightly shaded by how it faces the viewer; its halo is a
  camera-facing quad shaded as a soft capsule (round, never a box), in its
  rod's colour; the light behind is computed per pixel with a little noise
  so it never bands. The still draws round caps the same way.
  Colours (`lineColours`, Matt 2026-12-18): on the light theme both
  tetrahedra are Kun's green (`--mark-color`: rods, caps, halos, the Star of
  David), the soft light and the points stay gold; the dark theme is as
  before (Qian `--gold`, Kun `--mark-color`). The still matches
  (`--star-qian` in `StarAnimation.css`).
  Kun's gap (Matt, 2026-12-18: "the exact same width as the line") is
  `breakGap(radius)` = 2 × the rod's radius, so it fits the line's own
  thickness as bars (`BREAK_GAP`) and thins with them into the edges, then
  closes in the Star of David; the still follows, from `poseAt`.
- **Where the faces cross** (Matt, 2026-12-18/19: with Solid faces on, "the
  inside lines where the two shapes come together need to move as the
  shapes move together and then be defined"; lines only was fine and stays
  as it was). `faceCrossings` (pure, `triangleCrossing` for each pair of
  faces: each triangle cut by the other's plane, overlapped along the line
  the planes share) gives `pose.crossings`: none while apart, moving as they
  pass into each other (from about 22 s: the two bases touch in one plane,
  so six start at full length, along the bases' edges as seen edge-on;
  turned by a drag they show at once, as the faces do), then the joined
  star's twelve valley lines, the edges of its inner octahedron;
  `crossingShown` thins them with the spokes into the Star of David (flat,
  so none). The live
  page did the same (its `me`, edges through faces) with hidden-line
  drawing. The scene draws them, with Solid faces only, as more instances of
  the same rods and halos (capacity 18 + `MAX_CROSSINGS`, `count` per
  frame, nothing allocated), in Qian's colour, at the edges' radius, their
  halos softer (`CROSSING_HALO`, so no beads where lines meet), and brought
  toward the viewer by their radius (`rodLift` / `haloLift` in the
  shaders), since a crease line sits half sunk in the faces either side.
  The still (4.5 s) has none, as the shapes are apart.
- **The opening** (`StarAnimation`, variant `opening`, in `pages/Home.ts`):
  the words ("Simply Curious", the tagline, the purpose line) over the
  animation, behind them a fixed stage that fades as the page scrolls
  (`FadeOnScroll`). The whole screen is one button, "Enter the animation"
  (Enter or Space); the skip link comes first. Entering dollies the camera
  in over `--dur-dolly` while the words blur, grow and fade; the stage
  becomes a modal dialog, the page stops scrolling, the header, footer and
  other sections are hidden (`html:has(...)` rules in
  `StarAnimation.css`), and focus goes to Play/Pause (or Close if the scene
  can't draw). Close (the X, or Escape) runs it backwards, returns focus
  to the opening and resets the view (Matt, December 2026).
- **"Tap here"** (Matt, 2026-12-24: "when someone scrolls to where the
  center of the animation is below the text, then a TAP HERE like the one on
  the mobius will appear in the center of the animation"). The stage is
  fixed and the words scroll up over it, so on load the words straddle the
  shape's centre; once their bottom edge has passed above it the label
  (`.opening-tap`, the Möbius `.mobius-tap` look, `aria-hidden`) fades in on
  the centre, and goes when the words come back down to it. It also goes
  before the opening's Scroll link reaches it, as a tap there would no
  longer be the opening's button. `FadeOnScroll` measures (the stage's
  media, which keeps the held height on phones, the words' layout box, the
  label and the Scroll link: `measureTapHere`) in its rAF-throttled
  scroll/resize handler, reading before it writes so no frame's layout is
  forced twice, decides with the pure `showsTapHere` (both in
  `StarAnimation.test.ts`) and toggles `data-tap-here` on the stage; no
  message, no render. It measures while entered too (the label is hidden
  then, and the words' scaling isn't read), so a rotation while open leaves
  it right on closing, which doesn't scroll. The label is fixed over the
  stage, not in it, so it doesn't fade with the animation; a tap on it is a
  tap on the opening (it enters). Measured: at 390 × 844 it shows from
  80 px scrolled to 345 px; at 320 × 568 from 106 to 207; at 1280 × 800
  from 105 to 323; at 844 × 390 (landscape) only from about 100 to 126,
  as the Scroll link is just below the centre there. The I Ching figure
  has none.
- **Controls** (bottom, 44px targets): Play/Pause, the Timeline range
  (dragging pauses; its value is spoken as the phase and second), Reset
  view (Matt, 2026-12-18, in place of the old Spin toggle, which is gone:
  the shape eases back to its starting angle over `RESET_MS`, at once with
  reduced motion; the timeline plays on; the Model's `resetView` counter,
  `StarState.resetView`), Solid faces (`aria-pressed`, off by default: the
  tetrahedra's faces filled, Matt 2026-12-18: in the page's background
  colour with a soft sheen from one key light, `SHEEN` and `sheenAt`, which
  the face shader follows: each face takes its own light and a broad
  highlight slides across it, gold on the dark theme, white with a little
  shade on the light one; opaque once folded, hiding the rods and halos
  behind them, fading in with the fold, `faceFade`. The faces are drawn after the
  halos, so what is behind fades out with them, mark the stencil, and the
  halos are drawn again there at the faces' opacity, so those in front stay
  whole (the renderer has a stencil buffer); a small polygon offset keeps
  rods on a face's edge, and the flat Star of David, over the faces; the
  Model's `solid`, passed
  to the scene as `StarState.solid`; not kept across page loads), and Close
  in the opening, with "?" beside it (top right). Dragging the shape turns
  it, with inertia, by mouse or touch; arrow keys turn it when the canvas
  has focus.
- **Gestures, full screen only** (Matt, 2026-12-18): a tap on the shape
  resets the view and a double tap toggles Solid faces (the scene reports
  `Tap` / `DoubleTap`; `TAP_SLOP`, `DOUBLE_MS`, `DOUBLE_PX` as the Möbius
  rings). A single tap waits out `DOUBLE_MS` first, so it never fires with
  a double tap; a second press inside the window holds the first until it
  lets go (a tap there makes the double tap; a drag drops the first tap, so
  it can't undo the turn just made); a drag is never a tap, nor is a press
  with a second finger down (a pinch: `isPrimary`), which also drops a
  waiting tap. Behind the opening's words a tap still enters (the
  opening's button), and inline (I Ching) taps do nothing. The
  gestures card (`.star-help`, the Möbius card's look and behaviour,
  `GESTURES_TOUCH` / `GESTURES_MOUSE`, `GESTURES_SPOKEN` on the canvas)
  shows on entering until dismissed once per session
  (`sc-star-help-seen` in sessionStorage); its X (focus then goes to "?"),
  a press anywhere (the first gesture too), or Escape (before closing) put
  it away; "?" brings it back. The press that puts it away does only that:
  no tap (the scene gets `StarState.helpOpen`; the page hears a press
  before the canvas, so a press within `HELP_PRESS_MS` of the card going
  counts too); a drag still turns. On a phone (under 30rem) the card drops
  its last line, so at 390 × 844 it clears Kun's hexagram; on shorter
  phones it still covers its foot until put away.
- **Reduced motion:** the still frame, no autoplay, and a crossfade in place
  of the dolly (`--dur-dolly` becomes `--dur-crossfade`).
- **I Ching** (variant `inline`): the same scene in a figure, held at the two
  hexagrams, paused until Play, with the same controls minus Close.
- Tests: `StarAnimation.story/scene/play.test.ts` (keyboard and click
  entry, close and focus, controls, reset view, taps, the gestures card,
  reduced motion), `starScene.test.ts` (taps, reset easing, colours, the
  sheen, the crossings drawn), `domain/hexagramStar.test.ts` (the gap,
  where the faces cross), `RenderStar.test.ts`
  (lazy loading, fallbacks), `HomeMessage.scene.test.ts`,
  `pages/Home.play.test.ts` (order). After changing the look, check both
  themes at 320, 390, 768, 1280 and 1440 wide, entered and not.

## Catalog and articles

- **Every archive card goes somewhere** (Matt, 2026-12-18: tapping People
  on Home did nothing but expand it). Home's "Explore by category"
  (`catalog/components/CategoryPanel.ts`) is a grid of cards, no
  `<details>`: icon, name and the category's one-line description; the
  category page carries the subcategory chips. The name is the link and
  its `::after` covers the card (the "stretched link"), so a tap anywhere
  on the card follows it while the link's accessible name stays the
  category name; the card shows the focus ring (`:has(:focus-visible)`).
  The same applies to `.archive-card` (the /archive category grid and the
  featured index) and `.archive-topic` (topic lists) in `Archive.css`.
  Don't put a second link or a button inside such a card. Tests:
  `CategoryPanel.scene.test.ts`, `App.play.test.ts` ("App archive entry
  points": each Home card's link, following it to the category page, its
  subcategory links, a subcategory page, and every /archive card).

- The catalog API (`domain/Catalog.ts`, `server/Catalog.ts`) serves topics,
  the taxonomy and article references. Article bodies are static files in
  `public/article-data/`, named by the SHA-256 of their canonical JSON;
  `articles/services/ArticleFiles.ts` checks each one against that hash.
- **No layout shift while an article loads.** A page that shows an article
  owns its `ArticleBody` query (TopicPage, FeaturePage's written articles)
  and draws it with `articleBodyView` (`articles/components/ArticleReader.ts`):
  a skeleton (`ArticleSkeleton`, paragraph lines at least a screen tall,
  "Loading the article…" for screen readers) while it loads, an alert with
  Try again if it fails, then the article. What sits below the article
  (links, the calibrations histogram, details, related topics) is drawn
  only once it has settled (`articleSettled`), so nothing visible moves
  when it arrives. While the topic itself loads, TopicPage holds the
  breadcrumb row and the skeleton's place; while its current description
  is looked up, the summary sits above the skeleton exactly as it does while
  the file loads (without it the skeleton moved 6px, CLS 0.107 at 390px).
  The original file loads alongside that lookup, not after it
  (`originalFile`), and is simply unused when an approved edit replaces it. `#main` is at least a screen
  tall (`styles.css`), so the footer starts below the fold while a lazy
  page's chunk loads. Lighthouse CLS on the Awe article went from 0.488 to
  0.006 (2026-12-18); the step 4 review measured 0.0006 (390px) and 0.003
  (1280px) with a layout-shift observer. Tests: `TopicPage.scene.test.ts`,
  `FeaturePage.scene.test.ts`, and `ArticleReader.play.test.ts` (the real
  query and retry over a flaky HTTP client).
- `articles/data/` holds the old site's figure records unchanged. Only the
  lazy topic and featured pages import them (`articles/figures.ts`), so they
  stay out of the entry chunk. Keep it that way: never import `#articles/*`
  from a page in the entry chunk.

## Opinion (members' own articles)

Matt, 2026-12-18: "New Opinion category in the archive: signed-in people
post their own opinion articles, with subcategories of common topics. The
author chooses whether their article gets calibrated." "Others' edits are
decided by calibration; Matt can edit his own directly." Also: comments on
each article, and starting a thread from one.

- Files: `domain/Opinion.ts` (subcategories, limits, `opinionProblems`,
  `commentProblem`, the API group), `domain/opinionText.ts` (the article
  format), `server/Opinion.ts`, `server/calibration/opinions.ts`,
  `opinion/` (client, queries, `OpinionBody`, `aboutHref`),
  `pages/opinion/` (`OpinionListPage`, `OpinionArticlePage`,
  `OpinionWritePage`, `Opinion.css`), migrations 0017 (tables) and 0018
  (Matt's writings), `scripts/writings-migration.mjs`.
- Taxonomy: `/api/taxonomy` appends `opinionCategory` after the catalog's
  categories (`counts` still counts the catalog only; `topicsByCategory`
  has `opinion: 0`), so it shows on /archive and Home's category cards, with
  its own icon (a speech bubble, `categoryIcon.ts`). The 14 subcategories
  are Matt's (approved 2026-12-18). Also "Opinion" in the Explore menu.
- Routes (literal segments beat `/archive/:category`): `/archive/opinion`
  (all published, newest first, 30 a page), `/archive/opinion/:subcategory`,
  `/archive/opinion/write`, `/archive/opinion/mine` (your own, drafts
  included), `/archive/opinion/article/:id`, `/archive/opinion/article/:id/edit`
  (the author edits; anyone else signed in proposes an edit).
- Endpoints (`/api/opinion…`): `GET /opinion` (`subcategory`, `offset`),
  `GET /opinion/mine`, `GET /opinion/articles/:id`, `POST /opinion/articles`,
  `PUT /opinion/articles/:id`, `PUT /opinion/articles/:id/moderation`
  (admin: unpublish or publish again), `POST /opinion/articles/:id/edits`,
  `DELETE /opinion/edits/:id` (withdraw your own), `POST
  /opinion/articles/:id/comments`, `DELETE /opinion/comments/:id`. Every
  change needs sign-in and the site's own origin.
- Who may do what: a draft or unpublished article reads as 404 to everyone
  but its author and site admins. The author edits directly (Publish, Save
  as draft, Unpublish to a draft); an article a site admin unpublished
  (`removed`) stays so until an admin publishes it again. Matt's writings
  have `author_id` NULL and `author_name` "Matt Titchenal"; site admins
  (`ADMIN_EMAILS`) edit them directly. Responses carry only public names
  (`PUBLIC_NAME`, `PUBLIC_USERNAME`), never a user id, email or level, and
  `canEdit`, `canPropose`, `canModerate` describe only the viewer.
- The article format (`opinionText.ts`): blank-line paragraphs, `##`/`###`
  headings, `>` quotations, `-` and `1.` lists, `---`, `*em*`, `**strong**`
  and `[text](https://…)` links. Parsed to plain data and drawn as elements
  and text nodes (`OpinionBody`): no HTML, scripts or images, ever; links
  are http(s) only, checked twice, `rel="noopener noreferrer nofollow ugc"`.
  The two articles that moved from Featured keep their catalog bodies
  (`catalog_article`, drawn with `articleBodyView` and their figures; their
  text can't be edited on the site, and they take no proposed edits).
- Limits: title 3–120 characters and 300 bytes (it is sealed in the
  envelope); body 20–60,000; control and bidi characters refused; 5 new
  articles an hour and 20 drafts per member; 10 proposed edits an hour and
  5 open at once (a newer one on the same article withdraws the older);
  comments 2–2,000 characters, 20 an hour. Limits are checked inside the
  INSERTs.
- Calibration (blind like any item): an article its author chose to
  calibrate is kind `opinion` (ref: its id) while published, worded
  "“{title}” calibrates above N. (opinion <id>)", in real sessions'
  less-calibrated pool (`opinionCandidates`, in `realCandidates`), never
  drawn for its own author. Its readings join `item_stats` and its
  histogram (`STATS_KINDS.opinion`, revealed readings only) on the article
  page. A proposed edit is kind `opinion_edit`: "“This edit improves
  {title}” calibrates above N. (opinion edit <id>)", in the same pool,
  never for its proposer, the article's author, or a member who has read
  it. `settleEdits` decides it from `EDIT_READINGS` (5) members' official,
  revealed readings (one each): median at least `EDIT_BAR` (200) accepts it
  and replaces the title and body, in one batch, only if the article hasn't
  changed since and is published (an edit of a draft or of an article a
  moderator unpublished waits until it is published again); else declined. It runs when the article is viewed and
  before each draw, so the engine needs no hook. When the author changes
  the text, open proposals become `outdated`. Only the proposer sees an
  edit's text and its count; everyone sees how many are open.
- Threads: a thread's `about` may be `opinion:<id>` (a published article);
  "Start a conversation about it" opens `/threads?about=opinion:<id>`, and
  the thread links back (`aboutHref`).
- Pictures: an article may have one at its top (`image` and `image_alt`,
  migration 0021), a file in `public/opinion/`, set only by the site's
  writings (front matter `image` and `image_alt`; members can't upload).
  The page shows it once the file loads and nothing until then
  (`opinion/components/OpinionPicture.ts`), and it is the article's
  link-preview picture once the file exists.
- Matt's writings: `briefs/writings/*.md` (front matter: title, author,
  date, subcategory, calibrate yes/no, status; `catalog_article` for a body
  from the catalog). `npm run writings` writes the next migration with every
  file not yet in one (`-- writing: <id>` markers, INSERT OR IGNORE; id =
  file name; a status starting "draft" stores a draft). Commit the
  migration; Matt applies migrations remotely as usual.
  `scripts/writings-migration.test.mjs` fails while a file has no migration.
  0018 holds "Nothing really matters" (Consciousness and awareness) and the
  two moved articles (Emotions and inner life), all sent for calibration
  (Matt: "I want all the articles to be able to be calibrated, any that I
  write"). `/archive/featured/mapping-emotions` and
  `/archive/featured/extractive-regenerative-inner-states` redirect to
  their Opinion articles (`movedToOpinion` in `App.ts`); Featured has nine
  pages now.
- Tests: `server/Opinion.test.ts` (taxonomy, writings, auth, ownership,
  drafts, sanitising, no ids or levels, proposals, moderation, comments,
  limits, threads, candidates, blindness through a whole reading, edit
  decisions), `domain/opinionText.test.ts`,
  `scripts/writings-migration.test.mjs`, `pages/opinion/opinion.play.test.ts`
  (browse by subcategory, Matt's article, the redirect, write and publish,
  propose an edit). The reflective sweeps cover the new endpoints.

## Geometry

- Sacred Geometry is a featured article (`/archive/featured/sacred-geometry`):
  `articles/data/sacred-geometry-data.ts` and its `sg-` diagrams are the old
  site's, unchanged; `public/articles/sacred-geometry/` keeps the old SVGs.
- The I Ching featured page (`/archive/featured/i-ching`; `/i-ching`
  redirects) reads `domain/iChingResource.json`, the old
  `resource.json` unchanged. It opens with the opening's star, inline (see
  "Opening animation").
- The Möbius featured page (`pages/MobiusPage.ts`, "The many sides of
  Möbius") is Matt's approved article (2026-12-18), its words in
  `domain/mobiusPage.ts` (inline runs: plain, `strong`, `cite`), never the
  gcd formula. Prose sits in the reading width, the rings' plate across the
  wide one (`MobiusPage.css`). "Listen" plays Matt's two songs from
  `public/audio/mobius/` with native `<audio controls preload="none">`, each
  labelled by its h3. "What it means here" ends "when we are one, we cannot
  be divided" (Matt, 2026-12-18, to match the templates).
  "Make one yourself" ends with a short looping animation
  (`pages/MobiusStripAnimation.ts`, Matt 2026-12-18): scissors cut a strip
  from a sheet, one end turns over (the half twist), the ends join into
  the loop with tape, then a dotted centre line and the scissors starting
  along it, never the result of that cut. Plain SVG and CSS keyframes in
  `MobiusPage.css` (`.mobius-make-*`, one 14 s loop), no script; the loop's
  geometry is `domain/mobiusStrip.ts` (flat quads drawn back to front,
  each overlapping its neighbours a quarter segment with its edges and
  centre line, so no seams show; dashes kept in step by
  `stroke-dashoffset`; shaded from `--make-shade` (`--border`, lifted
  toward `--border-strong` in dark) to `--bg-surface`, edges in
  `currentColor`). The
  resting style is the last frame, and every `animation` sits inside
  `@media (prefers-reduced-motion: no-preference)` (checked by
  `MobiusPage.files.test.ts`), so reduced motion shows the loop, tape,
  dotted line and scissors still. One `role="img"` with the steps in its
  `aria-label`, and a visible caption.
  "Print your own" (after it) offers the four templates from
  `briefs/mobius-templates/` (Matt, 2026-12-18: "go with the templates"):
  PDFs in `public/downloads/mobius/` (`mobius-strip-N-name-letter|a4.pdf`,
  links with `download`, named "One side, US Letter (PDF, 51 KB)"), and
  480 × 621 WebP previews (about 23 KB each, from the Letter PNGs, lazy,
  sized) in `public/articles/mobius/`. Sizes and alt texts live in
  `mobiusPage.print`; `MobiusPage.files.test.ts` checks the files match.
  New templates: rebuild with the brief's `build.mjs`, copy, and update
  `bytes`. The Worker serves them as static assets (only `/api/*` runs
  the Worker first). Tests: `MobiusPage.play.test.ts`,
  `MobiusPage.files.test.ts`, `domain/mobiusStrip.test.ts`.
- The Twisted Polygon Rings (the Möbius featured page,
  `/archive/featured/mobius`, where `/mobius` redirects; and Home's "One side, one whole") are
  `mobius-rings/MobiusRings.ts`. The pure logic is `domain/mobius.ts`; the
  three.js drawing is `mobius-rings/ringsScene.ts`, which only the
  `RenderRings` mount imports, with `import()`. Keep it that way, so three.js
  stays out of the entry chunk; the mount loads it only once the canvas nears
  the screen (`whenNear`). The scene must dispose of everything it makes
  (`ringsScene.test.ts` checks it with a fake host).
  - **Inline (on a page) it is display only** (Matt, 2026-12-18): the scene
    attaches no listeners (`interactive: false`) and the canvas takes no
    pointer events, so the page scrolls past it on a phone. It spins slowly,
    says "Tap here" in its middle (no face count), and the whole frame is one
    button ("Open the Möbius rings full screen", Enter/Space). The frame's
    size is fixed by `aspect-ratio` before anything loads (no layout shift).
    No readouts or instruction lines: none of "n = …", "twist …", "gcd".
  - **Full screen** (`view: "Open"`): a second canvas and scene in a fixed
    `role="dialog"` over the page (the inline scene pauses under it, `paused`),
    opened with the opening animation's language: the camera moves in over
    `DOLLY_MS` with `siteEase`, the view fades in over `--dur-fade`, the
    controls come in after 0.6 of `--dur-dolly`; reduced motion is a plain
    crossfade. Body scroll locked and the page hidden (`html:has(...)`), focus
    to the X and back to the ring on close; Escape closes the gestures card
    first, then the view. Closing (`view: "Closing"`) fades out for
    `CLOSE_MS` (or `CLOSE_REDUCED_MS`) with the dialog inert, then the scene
    is disposed: no WebGL contexts are left behind (checked by opening and
    closing six times: 7 made, 6 lost, the inline one kept).
  - **Turning by hand** (`turn.ts`, pure, `turn.test.ts`): an arcball. The
    point under the finger follows the finger; at the ring's rim it turns
    like a wheel the way it's pushed; nothing clamps (no poles). A drag out
    past the rim keeps tumbling it (`RADIAL_MAX` radians per ball radius; a
    plain arcball pins points outside the ball to its rim, so a long drag up
    stopped dead there), and `dragTurn` integrates each move in short steps. Two fingers
    (or right-drag) move it, pinch or wheel zoom it, arrow keys turn and
    + / − zoom. A throw keeps spinning and settles (`SETTLE`) into the
    endless spin about the ring's own axis (`spinStep`, `SPIN`), which never
    stops; reduced motion turns the spin off (the Spin button turns it on).
    A tap (under `TAP_SLOP` px) never turns it; two taps within `DOUBLE_PX`,
    the second pressed within `DOUBLE_MS` of the first's release (Android's
    rule, so a slow frame between them doesn't break a quick double tap), (or a double click) report `DoubleTap`, which splits or
    rejoins it (the old "Cut it": `buildCut`, cutting from the centre to each
    face, which separates the ring into `gcd(n, k)` pieces).
  - **The Sides row** (Matt, December 2026: make it obvious it scrolls to
    12 and ∞): labelled "Sides 2–12"; ∞ stands outside the scrolling
    numbers, always in sight; while the numbers don't all fit, an arrow at
    each end and a fade say there's more, and it opens with the chosen one
    in the middle (`sidesScroll.ts`, attributes only, no render). The arrows
    are for pointers (hidden from screen readers, out of the Tab order).
    Under 420 px the label takes its own line.
  - **The bar**: Sides (2 to 12, ∞), Twist (a slider; the circle adds worded
    presets, Limit to Golden, whose angles are in their accessible names),
    Split/Rejoin, Spin, Reset view and "?", which brings back the gestures
    card. The card shows on opening until it's dismissed once in the session
    (`HELP_SEEN_KEY` in sessionStorage); a press anywhere, its X or Escape
    puts it away; it lists the touch gestures, or the mouse ones on a
    `(hover: hover) and (pointer: fine)` screen. The slider's
    `aria-valuetext` keeps the numbers for screen readers.
  - **The count**: the only number shown, in the ring's middle: "4 faces"
    small, then the word fades and the number settles large and see-through
    (`.mobius-count`, keyed by its text so a change replays it; reduced
    motion: just the number; announced by a polite status). A split ring
    counts its pieces ("2 pieces"); the circle is one face (`faceCount`).
  - **The first view looks like the logo**: four sides, three
    quarter-turns (`initialRings`), the ring's axis tilted 84° toward the
    viewer and turned 40° about itself (`LOGO_VIEW`), so the light teal and
    gold faces face the viewer. Chosen by rendering every 2 to 7 sided ring,
    each twist, at several angles, against `public/logo/sc-logo-mark-thick.svg`
    (an outer loop and an inner one joined at one side): Matt's 4 and 3 read
    closest among rings with one face.
  - The story (`story` in `domain/mobius.ts`) is no longer shown: its
    captions are the readouts Matt asked to drop; kept for his decision.
  Its plate uses the
  site's tokens in both themes; the faces run softly round the colour wheel
  from gold (so one face can be followed), the trace is gold. The circle
  (n = ∞) is their limit: a smooth gradient round the cross-section in the
  same colours (`circleShade`, by the angle in the ring's frame, so it meets
  itself where the ends join whatever the twist; one face's blend under the
  `?faces=strict` preview).

## Link previews

Chats and social sites don't run JavaScript, so the Worker writes each
page's title, description, Open Graph and Twitter tags into index.html as it
serves it (`server/shareMeta.ts`; tests beside it). `run_worker_first` in
both wrangler configs sends pages through the Worker and leaves the big
folders of files to the assets; a new top-level folder in `public/` may be
added to that list. index.html holds the defaults between `<!-- share -->`
and `<!-- /share -->`. A new fixed page gets an entry in `fixed` there.
Published Opinion articles, events, catalog topics, categories and featured
pages use their own words; drafts, conversations, profiles and account pages
get the site's. The one picture is `public/share/simply-curious.png`
(1200 × 630); a page with a picture of its own needs its path in
`ShareMeta`.

## Grading tools

Tools for the hill-climbing rounds (`../PORT-PLAN.md`, "Hill climbing with
independent graders"). None of them is a gate yet: they report, and exit 0
whatever the numbers. Everything they write is gitignored (`coverage/`,
`reports/`, `.wrangler-grade/`, `.stryker-tmp/`). The dev packages are
`@vitest/coverage-v8`, `@stryker-mutator/core` with
`@stryker-mutator/vitest-runner`, and `lighthouse` (approved by Matt,
2026-12-15); add no others for grading.

- **Coverage:** `npm run test:coverage`. The normal test run with v8
  coverage over `src/**/*.ts` (tests, `src/testing/` and
  `src/server/testing.ts` left out), writing `coverage/coverage-summary.json`,
  `coverage/coverage-final.json` and a text summary. The settings are under
  `test.coverage` in `vite.config.ts`; no thresholds yet (targets: 85% lines,
  75% branches).
- **CRAP:** `npm run complexity` (`scripts/grade/crap.mjs`), after
  `test:coverage`. Cyclomatic complexity per function from the installed
  TypeScript 7 compiler's own syntax tree (`typescript/unstable/sync` and
  `/ast`; no other parser): 1, plus each if, `?:`, loop, non-default case,
  catch, `&&`, `||`, `??` and their assignments; a nested function (a
  callback, an `Effect.gen` body) is scored on its own. Coverage is the share
  of the function's own v8 statements that ran. CRAP = c² × (1 − cov)³ + c.
  Prints the worst 25, the count above 30 (target: none) and line/branch
  coverage per top-level `src/` folder; writes `coverage/crap.json`.
- **Mutation testing:** `npm run mutate` (`stryker.config.mjs`) mutates
  `src/domain` and `src/server` (not tests) and runs the covering Vitest
  tests against each mutant, through the same `vite.config.ts`, so the
  node:sqlite D1 fake works in Stryker's sandbox. `npm run mutate:core`
  (`stryker.core.config.mjs`) is the quicker run on the blindness and
  approval modules: `domain/envelope.ts`, `server/calibration/envelope.ts`,
  `rules.ts`, `descriptions.ts` and `proposals.ts`. Score = killed ÷ (killed
  + survived), timeouts counting as killed; targets 70% overall and 85% on
  core. Reports: `reports/mutation/mutation.html` and `.json` (core:
  `reports/mutation/core/`). Incremental mode is on: the incremental file
  sits next to the reports, so a rerun tests only mutants whose code or
  tests changed (delete it for a clean run). Static mutants (module-level
  values, mostly Schemas) are skipped (`ignoreStatic`). Two settings work
  around this repo: `tsconfigFile` points at a file that doesn't exist,
  because Stryker's tsconfig rewrite needs the TypeScript 5 API and this repo
  has TypeScript 7 (the tsconfig needs no rewriting); and `concurrency` is
  twice the cores (up to 8), since the tests mostly wait. Runs are slow: the
  D1 fake waits a macrotask per query and some sweeps take 10 s or more.
  On 4 cores `mutate:core` (846 mutants) took 36 minutes and the full run
  has about 6,300 mutants (hours): run them in the background, and stop
  `serve:local` first or leave it (its scratch folder is in
  `ignorePatterns`).
- **Local site:** `npm run serve:local` (`scripts/grade/serve-local.mjs`)
  serves the built site and the Worker API at **http://localhost:8787**,
  with `wrangler dev --local` on 127.0.0.1 only; it never uses `--remote`.
  It builds `dist/` if it's missing (rebuild with `npm run build` after a
  change), then starts a fresh scratch area in `.wrangler-grade/` (local D1
  in `.wrangler-grade/state`; `-- --keep` reuses the last one), applies
  `db/schema.sql` and the migrations, and seeds the practice statements and
  a clearly fake demo set: three `demo-*@example.com` members, a
  conversation about Awe with three replies, a virtual meetup two weeks out,
  and finished readings by the demo members of Awe, Gratitude and
  Compassion so their articles show calibrations (topics and articles are the site's static
  content). Vars go in `.wrangler-grade/.dev.vars` (`--env-file`), written
  each run: `AUTH_TEST_LINKS=1`, `APP_ORIGIN=http://localhost:8787`, and
  throwaway `ENVELOPE_KEY` and `MEMBER_KEY`, new random values every run,
  never committed. Nothing in the Worker changed for this: test links still
  need the flag, a localhost `APP_ORIGIN` and a request that arrived on
  localhost (`testLinksAllowed`), and never work with a mail binding.
  Ctrl-C stops it.
  - **Signing in locally:** open http://localhost:8787, choose Sign in, enter
    any address (e.g. `grader@example.com`), follow the "sign in now" link
    the page shows in place of an email, then press Sign in on the page it
    opens. Use `demo-host@example.com` to be the demo
    conversation's moderator. A new address lands on the welcome step first.
- **Lighthouse:** `npm run lighthouse` (`scripts/grade/lighthouse.mjs`),
  with the local site running. Headless Chromium from
  `/opt/pw-browsers/chromium` (`CHROME_PATH` overrides; `--no-sandbox`),
  Lighthouse's default simulated mobile, on Home and the Awe article
  (`/archive/page/eb87fb92-b21c-46a8-910c-0171e7edd66a`). Prints the
  performance, accessibility, best-practices and SEO scores, every failing
  accessibility audit with up to five elements, and failing SEO audits;
  writes `reports/lighthouse/home.json` and `article.json`.
  `-- --url http://localhost:4173` points it at another server. Performance
  swings by 20 points or more when the machine is busy (a mutation run, a
  build): grade on an idle machine. Its accessibility category runs axe-core,
  so there's no separate axe package.

## Agent tooling

Effect UI DevTools includes an MCP server that lets an agent read the
message log and inspect component state (`ai-docs/src/90_ui/12_hosts/LLMS.md`).
It isn't configured for this project.

## Commands

`npm run dev` · `npm run typecheck` · `npm test` · `npm run build` ·
`npm run build:worker` · grading (see "Grading tools"):
`npm run test:coverage` · `npm run complexity` · `npm run mutate` ·
`npm run mutate:core` · `npm run serve:local` · `npm run lighthouse`
