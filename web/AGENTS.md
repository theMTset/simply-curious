# AGENTS.md: working on `web/` (Simply Curious, Effect UI)

`web/` is the Simply Curious app, built with **Effect UI** (`effect/ui`,
effect 4.2.x). Effect UI continues Foldkit 0.x; the old Foldkit site and the
first Effect UI prototype (the blind-test landing page) were removed in
phase 6 and live on in git history. Read `../PORT-PLAN.md` for the phases and
decisions, and `../HANDOFF.md` for where the work stands. Read this file
first, then the Effect docs it points to.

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
own, Home's Hawkins scale and article prose are ordinary copy, so it has no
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
`npx wrangler d1 migrations apply simply-curious-web --local`. The test D1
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
- Real sessions draw from the less-calibrated pool (`lessCalibrated` in
  `server/calibration/items.ts`): the items whose count of real, official
  readings is in the lowest quarter, never fewer than 20 (every item when
  there are fewer), ties at the edge included, picked at random within the
  pool and skipping items the session has already read. Counts live in
  `item_stats`, which the engine adds to as each official reading finishes.
  Members join the candidates of signed-in sessions (`realCandidates` in
  `engine.ts`; see "Members as calibration items" below), counted from
  `member_levels`, never `item_stats`.
- Official readings (`official` and the SQL `OFFICIAL` in `engine.ts`) are
  real ones with no failed baseline and no "no" on permission. Only they
  join the collective data: `item_stats` and the official shared stats.
  Practice never does. A failed baseline or a Weak permission doesn't stop
  a session (the tester can continue, or end it): the session and each of
  its readings record `baseline_failed` (NULL when skipped) and
  `permission_no`, kept for the tester's dashboard and the histogram toggle.
- Anyone can run practice or real sessions; no sign-in is needed. Each
  session and reading records `signed_in` (and `user_id` when signed in).
  `server/calibration/practice.test.ts` checks the tags, `signed_in` and
  what counts.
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
  (not-blind practice only), answer, endSession and `mine` (`SessionAuth`:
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
  proposing needs sign-in, calibrating never does. The server checks a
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
  every real reading joins one shared dataset, read straight from
  `readings`; practice never does. Readings are anonymous to others; only
  `mine` links them to their tester, for their own dashboard. A member can
  opt in to public readings (`profiles.readings_public`, off by default,
  in Settings): an item's stats then list their readings (range,
  precision, day, official or not) under their public name
  (`server/publicName.ts`, see "Profiles" below). `GET /api/calibration-stats/:kind/:ref`
  serves an item's stats for the histograms (step 6): only counts, split
  by resolution (above/below 200 from every reading; each precision's bins
  from readings made at that precision, with the counts used), filtered
  by `audience` (all, signedIn, signedOut), `tagged` (exclude, or include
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
    steps, the most any reading can need (6 at precision 25), so the count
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
  "Astrology — The System"; Mapping Emotions and Extractive and
  Regenerative Inner States have none yet and show the empty chart). Toggles: resolution (above/below 200, within 100, 50, 25, each
  button showing how many readings it counts), testers, failed baseline or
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
to switch on; **sending real sign-in email stays blocked** until
iamsimplycurious.com is set up. Matt's answers of 2026-12-13: the Worker
deploys to the Simplycuriouspod account, which holds the domain; mail goes from
`hello@iamsimplycurious.com`, and replies reach Matt through
`MAIL_REPLY_TO`.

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
  escaped in HTML. `emailSender` sends it through the `send_email` binding's
  builder form (`from: { email: MAIL_FROM, name: "Simply Curious" }`, `to`,
  `subject`, `text`, `html`, and `replyTo` when `MAIL_REPLY_TO` is set);
  Cloudflare writes the MIME, Date, Message-ID and DKIM. No custom headers.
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
  no subdomain, no display name). Otherwise the Worker binds no mailer and
  logs why (`worker.ts`).
- With no mailer: production answers 503 "Email sign-in isn't available
  yet." before storing anything, and never returns a link. Test links
  (returned as `testLink`, shown in the menu) need all of
  `AUTH_TEST_LINKS=1`, a localhost `APP_ORIGIN` and a request that arrived
  on localhost (`testLinksAllowed`), and never apply while EMAIL is bound.
  "Arrived on localhost" reads the request's own URL (`originalUrl`), never
  the Host header (`HttpServerRequest.toURL` trusts it and defaults to
  localhost).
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

## Catalog and articles

- The catalog API (`domain/Catalog.ts`, `server/Catalog.ts`) serves topics,
  the taxonomy and article references. Article bodies are static files in
  `public/article-data/`, named by the SHA-256 of their canonical JSON;
  `articles/services/ArticleFiles.ts` checks each one against that hash.
- `articles/data/` holds the old site's figure records unchanged. Only the
  lazy topic and featured pages import them (`articles/figures.ts`), so they
  stay out of the entry chunk. Keep it that way: never import `#articles/*`
  from a page in the entry chunk.

## Geometry

- Sacred Geometry is a featured article (`/archive/featured/sacred-geometry`):
  `articles/data/sacred-geometry-data.ts` and its `sg-` diagrams are the old
  site's, unchanged; `public/articles/sacred-geometry/` keeps the old SVGs.
- The I Ching page (`/i-ching`) reads `domain/iChingResource.json`, the old
  `resource.json` unchanged.
- The Twisted Polygon Rings (`/mobius`, and Home's "One side, one whole") are
  `mobius-rings/MobiusRings.ts`. The pure logic is `domain/mobius.ts`; the
  three.js drawing is `mobius-rings/ringsScene.ts`, which only the
  `RenderRings` mount imports, with `import()`. Keep it that way, so three.js
  stays out of the entry chunk; the mount loads it only once the canvas nears
  the screen (`whenNear`). The scene must dispose of everything it makes
  (`ringsScene.test.ts` checks it with a fake host). The wheel zooms only
  while the ring has focus, so pages scroll past it.

## Agent tooling

Effect UI DevTools includes an MCP server that lets an agent read the
message log and inspect component state (`ai-docs/src/90_ui/12_hosts/LLMS.md`).
It isn't configured for this project.

## Commands

`npm run dev` · `npm run typecheck` · `npm test` · `npm run build` ·
`npm run build:worker`
