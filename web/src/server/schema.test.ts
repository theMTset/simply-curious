import { DatabaseSync } from "node:sqlite"
import { describe, expect, it } from "vitest"
import { schemaSteps } from "./testing.ts"

describe("schema migrations", () => {
  it("keeps readings made before the calibration engine, as practice readings of their statement", () => {
    const [schema, ...migrations] = schemaSteps()
    expect(migrations.map((m) => m.name)).toEqual([
      "0001-calibration-engine.sql",
      "0002-session-live-reading.sql",
      "0003-item-stats.sql",
      "0004-envelope-version.sql",
      "0005-practice-and-tags.sql",
      "0006-readings-public.sql",
      "0007-members.sql",
      "0008-thread-members.sql",
      "0009-event-creators.sql",
      "0010-profile-choices.sql",
      "0011-navigation-sweep-indexes.sql",
      "0012-keep-navigation-runs-by-default.sql",
      "0013-navigation-run-cleanup.sql",
      "0014-unfinished-runs-unkept.sql",
      "0015-reading-entry.sql",
      "0016-approved-calibrators.sql",
      "0017-opinion.sql",
      "0018-writings.sql",
      "0019-contributions.sql",
      "0020-contribution-limits.sql",
      "0021-opinion-pictures.sql",
      "0022-writings.sql",
      "0023-oneness-picture-alt.sql",
      "0024-oneness-new-picture-alt.sql",
      "0025-practice-walkthrough.sql",
      "0026-writings.sql"
    ])
    const db = new DatabaseSync(":memory:")
    db.exec(schema!.sql)
    db.exec(`INSERT INTO decks (id, title, blurb, template) VALUES ('d', 'D', 'B', '{thing} {dir} {n}');
      INSERT INTO statements (id, deck, thing, reference) VALUES (7, 'd', 'x', NULL);
      INSERT INTO users (id, email, created_at) VALUES ('u', 'u@example.com', '2026-01-01');
      INSERT INTO readings (id, statement_id, user_id, precision, lo, hi, threshold, above, answered, done, created_at, finished_at)
        VALUES ('a', 7, 'u', 50, 200, 250, 225, 1, 5, 1, '2026-01-01', '2026-01-01'),
               ('b', 7, NULL, 100, 0, 1000, 200, 0, 0, 0, '2026-01-02', NULL);
      INSERT INTO reading_starts (ip_hash, created_at) VALUES ('h', '2026-01-01');
      INSERT INTO profiles (user_id, first_name, updated_at) VALUES ('u', 'Ada', '2026-01-01');
      INSERT INTO threads (id, user_id, title, body, topic, created_at, last_activity)
        VALUES ('t', 'u', 'Hello', 'Hi.', 'questions', '2026-01-01', '2026-01-01');
      INSERT INTO events (id, title, type, starts_at) VALUES ('e', 'Walk', 'Meetup', 1800000000);`)
    for (const m of migrations) db.exec(m.sql)
    // Events added with SQL before step 11 have no creator and no link.
    expect(db.prepare("SELECT id, title, created_by, link FROM events").all())
      .toEqual([{ id: "e", title: "Walk", created_by: null, link: null }])
    // Existing threads stay open to everyone, and their creator moderates
    // them (step 10).
    expect(db.prepare("SELECT access, similar_to FROM threads").all()).toEqual([{ access: "open", similar_to: null }])
    expect(db.prepare("SELECT thread_id, user_id, role, added_by, length(id) AS handle FROM thread_members").all())
      .toEqual([{ thread_id: "t", user_id: "u", role: "moderator", added_by: "u", handle: 24 }])
    // Readings stay private unless a member opts in, existing members too.
    // Existing members join the calibration pool by default (step 9).
    expect(db.prepare("SELECT user_id, first_name, readings_public, in_pool FROM profiles").all())
      .toEqual([{ user_id: "u", first_name: "Ada", readings_public: 0, in_pool: 1 }])
    // Step 12: existing members keep showing their names, as before, and
    // their location and bio stay hidden. They keep their navigation runs
    // (0012: on by default, Matt 2026-12-13).
    expect(db.prepare("SELECT show_first_name, show_username, show_location, show_bio, keep_navigation_runs FROM profiles").all())
      .toEqual([{ show_first_name: 1, show_username: 1, show_location: 0, show_bio: 0, keep_navigation_runs: 1 }])
    // Every reading made before "Enter a number" was guided (0015).
    expect(db.prepare("SELECT DISTINCT entry FROM readings").all()).toEqual([{ entry: "guided" }])
    // No earlier reading was made by an approved calibrator (0016), and
    // nobody is approved or has saved session defaults yet.
    expect(db.prepare("SELECT DISTINCT calibrator FROM readings").all()).toEqual([{ calibrator: 0 }])
    expect(db.prepare("SELECT COUNT(*) AS n FROM approved_calibrators").get()).toEqual({ n: 0 })
    expect(db.prepare("SELECT COUNT(*) AS n FROM session_defaults").get()).toEqual({ n: 0 })
    // No reading holds a sealed member state until a member is read.
    expect(db.prepare("SELECT COUNT(*) AS n FROM readings WHERE member_state IS NOT NULL").get()).toEqual({ n: 0 })
    expect(db.prepare("SELECT id, statement_id, user_id, lo, hi, done, session_id, item_kind, item_ref, signed_in, practice FROM readings ORDER BY id").all())
      .toEqual([
        { id: "a", statement_id: 7, user_id: "u", lo: 200, hi: 250, done: 1, session_id: null, item_kind: "practice", item_ref: "7", signed_in: 1, practice: 1 },
        { id: "b", statement_id: 7, user_id: null, lo: 0, hi: 1000, done: 0, session_id: null, item_kind: "practice", item_ref: "7", signed_in: 0, practice: 1 }
      ])
    expect(db.prepare("SELECT kind FROM reading_starts").all()).toEqual([{ kind: "reading" }])
    expect(db.prepare("SELECT name FROM pragma_table_info('calibration_sessions') WHERE name = 'reading_id'").all())
      .toEqual([{ name: "reading_id" }])
    // Readings from before the envelope have no envelope version.
    expect(db.prepare("SELECT envelope_version FROM readings ORDER BY id").all())
      .toEqual([{ envelope_version: null }, { envelope_version: null }])
    // Everything read before step 4 was read blind; its baseline and
    // permission weren't recorded, so it stays official.
    expect(db.prepare("SELECT blind, baseline_failed, permission_no FROM readings ORDER BY id").all())
      .toEqual([
        { blind: 1, baseline_failed: null, permission_no: null },
        { blind: 1, baseline_failed: null, permission_no: null }
      ])
    // A real-session reading names its item without a statement.
    db.exec(`INSERT INTO readings (id, user_id, precision, lo, hi, threshold, above, answered, created_at, item_kind, item_ref, signed_in, practice)
      VALUES ('c', NULL, 50, 0, 1000, 200, 1, 0, '2026-01-03', 'topic', 'sc-x', 0, 0)`)
    // Running the schema again over the migrated database changes nothing.
    db.exec(schema!.sql)
    expect(db.prepare("SELECT COUNT(*) AS n FROM readings").get()).toEqual({ n: 3 })
  })

  it("deletes the issues of navigation runs already finished or ended, and keeps the rest of each run", () => {
    const [schema, ...migrations] = schemaSteps()
    const db = new DatabaseSync(":memory:")
    db.exec(schema!.sql)
    for (const m of migrations.filter((m) => m.name < "0010")) db.exec(m.sql)
    const session = (id: string, ended: string | null) =>
      `INSERT INTO calibration_sessions (id, user_id, signed_in, kind, mode, precision, item_count, blind, reveal, created_at, ended_at)
       VALUES ('${id}', NULL, 0, 'real', 'navigation', 0, 1, 1, 'each', '2026-12-01', ${ended === null ? "NULL" : `'${ended}'`});`
    const navRun = (id: string, sessionId: string, result: string | null) =>
      `INSERT INTO navigation_runs (id, session_id, issue, stage, candidates, column_a, column_b, step, result_ref, created_at)
       VALUES ('${id}', '${sessionId}', 'Issue ${id}', '${result === null ? "category" : "done"}', '[]', '[]', '[]', 3,
         ${result === null ? "NULL" : `'${result}'`}, '2026-12-01');`
    db.exec([
      session("s1", "2026-12-01"), navRun("finished", "s1", "sc-patience"),
      session("s2", "2026-12-01"), navRun("ended", "s2", null),
      session("s3", null), navRun("running", "s3", null)
    ].join("\n"))
    for (const m of migrations.filter((m) => m.name >= "0010")) db.exec(m.sql)
    expect(db.prepare("SELECT id, issue, result_ref, step FROM navigation_runs ORDER BY id").all()).toEqual([
      { id: "ended", issue: "", result_ref: null, step: 3 },
      { id: "finished", issue: "", result_ref: "sc-patience", step: 3 },
      { id: "running", issue: "Issue running", result_ref: null, step: 3 }
    ])
  })

  it("gives existing navigation runs their last activity, for the sweep to decide on", () => {
    const [schema, ...migrations] = schemaSteps()
    const db = new DatabaseSync(":memory:")
    db.exec(schema!.sql)
    for (const m of migrations.filter((m) => m.name < "0013")) db.exec(m.sql)
    db.exec(`INSERT INTO calibration_sessions (id, user_id, signed_in, kind, mode, precision, item_count, blind, reveal, created_at)
        VALUES ('s', NULL, 0, 'real', 'navigation', 0, 1, 1, 'each', '2026-12-01');
      INSERT INTO navigation_runs (id, session_id, issue, stage, candidates, column_a, column_b, step, result_ref, created_at, finished_at)
        VALUES ('done', 's', '', 'done', '[]', '[]', '[]', 3, 'sc-patience', '2026-12-01T10:00', '2026-12-01T10:05'),
               ('left', 's', 'Left', 'category', '[]', '[]', '[]', 1, NULL, '2026-12-02T09:00', NULL);`)
    for (const m of migrations.filter((m) => m.name >= "0013")) db.exec(m.sql)
    expect(db.prepare("SELECT id, touched_at, kept FROM navigation_runs ORDER BY id").all()).toEqual([
      { id: "done", touched_at: "2026-12-01T10:05", kept: 0 },
      { id: "left", touched_at: "2026-12-02T09:00", kept: 0 }
    ])
  })

  it("hands back to the sweep any unfinished or issue-less run an earlier sweep marked kept, and leaves listed ones", () => {
    const [schema, ...migrations] = schemaSteps()
    const db = new DatabaseSync(":memory:")
    db.exec(schema!.sql)
    for (const m of migrations.filter((m) => m.name < "0014")) db.exec(m.sql)
    db.exec(`INSERT INTO calibration_sessions (id, user_id, signed_in, kind, mode, precision, item_count, blind, reveal, created_at)
        VALUES ('s', NULL, 0, 'real', 'navigation', 0, 1, 1, 'each', '2026-12-01');
      INSERT INTO navigation_runs (id, session_id, issue, stage, candidates, column_a, column_b, step, result_ref, created_at, finished_at,
          touched_at, kept)
        VALUES ('done', 's', 'Kept', 'done', '[]', '[]', '[]', 3, 'sc-patience', '2026-12-01', '2026-12-01', '2026-12-01', 1),
               ('left', 's', '', 'category', '[]', '[]', '[]', 1, NULL, '2026-12-01', NULL, '2026-12-01', 1),
               ('blank', 's', '', 'done', '[]', '[]', '[]', 3, 'sc-patience', '2026-12-01', '2026-12-01', '2026-12-01', 1),
               ('fresh', 's', 'Fresh', 'category', '[]', '[]', '[]', 0, NULL, '2026-12-02', NULL, '2026-12-02', 0);`)
    for (const m of migrations.filter((m) => m.name >= "0014")) db.exec(m.sql)
    expect(db.prepare("SELECT id, issue, kept FROM navigation_runs ORDER BY id").all()).toEqual([
      { id: "blank", issue: "", kept: 0 },
      { id: "done", issue: "Kept", kept: 1 },
      { id: "fresh", issue: "Fresh", kept: 0 },
      { id: "left", issue: "", kept: 0 }
    ])
  })

  it("lets the run sweep read only the runs it has yet to decide on, and live rows, never every run or session", () => {
    const db = new DatabaseSync(":memory:")
    for (const step of schemaSteps()) db.exec(step.sql)
    const plan = (sql: string) => (db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all() as Array<{ detail: string }>).map((r) => r.detail).join("; ")
    const keeps = (user: string) =>
      `(${user} IS NOT NULL AND COALESCE((SELECT keep_navigation_runs FROM profiles WHERE user_id = ${user}), 1) = 1)`
    const owner = "(SELECT s.user_id FROM calibration_sessions s WHERE s.id = navigation_runs.session_id)"
    // The statements of expireAbandoned (calibration/navigation.ts).
    const stale = plan(`SELECT n.session_id FROM navigation_runs n JOIN calibration_sessions s ON s.id = n.session_id
      WHERE n.kept = 0 AND n.touched_at < 'then' AND (n.result_ref IS NULL OR n.issue = '' OR NOT ${keeps("s.user_id")}) LIMIT 50`)
    expect(stale).toContain("USING INDEX navigation_runs_unswept")
    expect(stale).not.toMatch(/SCAN (n|navigation_runs|s|calibration_sessions)\b(?! USING)/)
    const remove = plan(`DELETE FROM navigation_runs WHERE session_id IN ('a', 'b') AND kept = 0 AND touched_at < 'then'
      AND (result_ref IS NULL OR issue = '' OR NOT ${keeps(owner)})`)
    expect(remove).toMatch(/USING INDEX navigation_runs_(session|unswept)/)
    const removeSessions = plan(`DELETE FROM calibration_sessions WHERE id IN ('a', 'b') AND mode = 'navigation' AND thread_id IS NULL
      AND NOT EXISTS (SELECT 1 FROM navigation_runs n WHERE n.session_id = calibration_sessions.id)
      AND NOT EXISTS (SELECT 1 FROM readings r WHERE r.session_id = calibration_sessions.id)`)
    expect(removeSessions).not.toMatch(/SCAN (calibration_sessions|n|r)\b(?! USING)/)
    const mark = plan(`UPDATE navigation_runs SET kept = 1 WHERE kept = 0 AND touched_at < 'then'
      AND NOT (result_ref IS NULL OR issue = '' OR NOT ${keeps(owner)})`)
    expect(mark).toContain("USING INDEX navigation_runs_unswept")
    expect(mark).not.toMatch(/SCAN navigation_runs\b(?! USING)/)
    // forgetRun: one run by id, its owner checked, then its session.
    const lookup = plan(`SELECT n.session_id FROM navigation_runs n JOIN calibration_sessions s ON s.id = n.session_id
      WHERE n.id = 'r' AND n.result_ref IS NOT NULL AND s.user_id = 'u'`)
    expect(lookup).not.toMatch(/SCAN (n|navigation_runs|s|calibration_sessions)\b(?! USING)/)
    const forget = plan(`DELETE FROM navigation_runs WHERE id = 'r' AND result_ref IS NOT NULL
      AND EXISTS (SELECT 1 FROM calibration_sessions s WHERE s.id = navigation_runs.session_id AND s.user_id = 'u')`)
    expect(forget).not.toMatch(/SCAN (navigation_runs|calibration_sessions|s)\b(?! USING)/)
    expect(forget).not.toContain("calibration_sessions_user")
    const sessions = plan(`UPDATE calibration_sessions SET ended_at = 'now' WHERE mode = 'navigation' AND ended_at IS NULL AND created_at < 'then'
      AND EXISTS (SELECT 1 FROM navigation_runs n WHERE n.session_id = calibration_sessions.id AND n.touched_at < 'then')`)
    expect(sessions).toContain("USING INDEX calibration_sessions_navigation_open")
    expect(sessions).not.toMatch(/SCAN (n|navigation_runs)\b(?! USING)/)
    const runs = plan(`UPDATE navigation_runs SET issue = '' WHERE issue != '' AND result_ref IS NULL
      AND EXISTS (SELECT 1 FROM calibration_sessions s WHERE s.id = navigation_runs.session_id AND s.ended_at IS NOT NULL)`)
    expect(runs).toContain("USING INDEX navigation_runs_live")
    expect(runs).not.toMatch(/SCAN (calibration_sessions|s)\b(?! USING)/)
  })

  it("counts the real readings already finished into item_stats, and nothing else", () => {
    const [schema, ...migrations] = schemaSteps()
    const db = new DatabaseSync(":memory:")
    db.exec(schema!.sql)
    for (const m of migrations.filter((m) => m.name < "0003")) db.exec(m.sql)
    const reading = (id: string, ref: string, done: number, practice: number, finished: string | null) =>
      `INSERT INTO readings (id, user_id, precision, lo, hi, threshold, above, answered, done, created_at, finished_at,
         item_kind, item_ref, signed_in, practice)
       VALUES ('${id}', NULL, 50, 0, 1000, 200, 1, 0, ${done}, '2026-01-01', ${finished === null ? "NULL" : `'${finished}'`},
         '${practice === 1 ? "practice" : "topic"}', '${ref}', 0, ${practice});`
    db.exec([
      reading("a", "sc-x", 1, 0, "2026-01-02"),
      reading("b", "sc-x", 1, 0, "2026-01-05"),
      reading("c", "sc-x", 0, 0, null),
      reading("d", "sc-y", 1, 0, "2026-01-03"),
      reading("e", "7", 1, 1, "2026-01-04")
    ].join("\n"))
    for (const m of migrations.filter((m) => m.name >= "0003")) db.exec(m.sql)
    expect(db.prepare("SELECT item_kind, item_ref, reading_count, last_read_at FROM item_stats ORDER BY item_ref").all()).toEqual([
      { item_kind: "topic", item_ref: "sc-x", reading_count: 2, last_read_at: "2026-01-05" },
      { item_kind: "topic", item_ref: "sc-y", reading_count: 1, last_read_at: "2026-01-03" }
    ])
  })
})
