import { Query, UiHttpApi } from "effect/ui"
import { AdminApi } from "#domain/Admin"
import { SessionTag } from "#session/queries/Me"
import { AdminClient } from "../services/AdminClient.ts"

export const CalibratorsTag = Query.Tag("calibrators")

// Every member and whether they're an approved calibrator. Site admins only.
export class Calibrators extends UiHttpApi.QueryService<Calibrators>()("admin/Calibrators", {
  api: AdminApi,
  client: AdminClient,
  group: "admin",
  endpoint: "calibrators",
  staleTime: "1 minute",
  tags: [CalibratorsTag, SessionTag]
}) {}

// Approves a member as a calibrator, or removes their approval.
export class SetCalibrator extends UiHttpApi.CommandService<SetCalibrator>()("admin/SetCalibrator", {
  api: AdminApi,
  client: AdminClient,
  group: "admin",
  endpoint: "setCalibrator",
  invalidates: () => [CalibratorsTag]
}) {}
