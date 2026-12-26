// Approved calibrators (Matt, 2026-12-18): members a site admin approved,
// "e.g. a group of experienced muscle testers". Only they may type a number
// ("Enter a number", engine.ts `enterLevel`), and by default only their
// by-hand readings count (COUNTING_RULE in calibration/rules.ts). Set only
// by a site admin (ADMIN_EMAILS, `isAdmin`) through the admin endpoints
// (server/Admin.ts). Who is approved is never sent to anyone else: a member
// learns only their own yes or no (`GET /api/account/calibration-setup`).
import { Effect } from "effect"
import { first } from "./Env.ts"

export const isApprovedCalibrator = (userId: string | null) =>
  userId === null
    ? Effect.succeed(false)
    : Effect.map(
      first<{ n: number }>("SELECT 1 AS n FROM approved_calibrators WHERE user_id = ?", userId),
      (row) => row !== null
    )
