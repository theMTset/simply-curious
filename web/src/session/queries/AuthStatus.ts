import { UiHttpApi } from "effect/ui"
import { AuthApi } from "#domain/Auth"
import { SessionClient } from "../services/SessionClient.ts"

// Whether email sign-in works on this deployment (`GET /api/auth/status`).
// It changes only when the site is configured, so it's read once a visit.
export class AuthStatus extends UiHttpApi.QueryService<AuthStatus>()("session/AuthStatus", {
  api: AuthApi,
  client: SessionClient,
  group: "auth",
  endpoint: "status",
  staleTime: "1 hour"
}) {}
