// Site admins' tools (ADMIN_EMAILS). Today one: approving calibrators (Matt,
// 2026-12-18). An approved calibrator may type a number ("Enter a number"),
// and by default their by-hand readings count toward approvals
// (COUNTING_RULE, server/calibration/rules.ts). Only an admin gets these
// endpoints' answers: anyone else, signed in or not, gets `AdminOnly`, the
// same for every request, and never learns who is approved.
import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup } from "effect/http-api"
import { Forbidden, SessionAuth } from "./Auth.ts"

// One member as an admin sees them: their public name (as the site shows
// it elsewhere), their sign-in address, and whether they're approved. Never
// their level or anything of their readings.
export const CalibratorCandidate = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  email: Schema.String,
  approved: Schema.Boolean
})
export type CalibratorCandidate = typeof CalibratorCandidate.Type

// Every member, approved ones first, then the newest accounts.
export const CalibratorList = Schema.Struct({ members: Schema.Array(CalibratorCandidate) })
export type CalibratorList = typeof CalibratorList.Type

// The most members the list shows.
export const CALIBRATOR_LIST_LIMIT = 500

export class AdminOnly extends Schema.TaggedError<AdminOnly>()(
  "AdminOnly",
  { message: Schema.String },
  { httpApiStatus: 404 }
) {}

export const ADMIN_ONLY = "This page is for site admins."

export class MemberNotFound extends Schema.TaggedError<MemberNotFound>()(
  "MemberNotFound",
  { message: Schema.String },
  { httpApiStatus: 404 }
) {}

export const AdminGroup = HttpApiGroup.make("admin").add(
  HttpApiEndpoint.get("calibrators", "/admin/calibrators", { success: CalibratorList, error: AdminOnly }),
  // Approves a member as a calibrator, or removes their approval. Returns
  // the list as it now stands.
  HttpApiEndpoint.put("setCalibrator", "/admin/calibrators/:id", {
    params: { id: Schema.String },
    payload: Schema.Struct({ approved: Schema.Boolean }),
    success: CalibratorList,
    error: [AdminOnly, MemberNotFound, Forbidden]
  })
).middleware(SessionAuth)

// The admin endpoints alone, for the browser. Same paths as `Api`.
export class AdminApi extends HttpApi.make("simply-curious-admin").add(AdminGroup).prefix("/api") {}
