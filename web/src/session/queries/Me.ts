import { Query, UiHttpApi } from "effect/ui"
import { AuthApi } from "#domain/Auth"
import { SessionClient } from "../services/SessionClient.ts"

// Anything that changes who is signed in invalidates this tag, so `Me` refetches.
export const SessionTag = Query.Tag("session")

export class Me extends UiHttpApi.QueryService<Me>()("session/Me", {
  api: AuthApi,
  client: SessionClient,
  group: "auth",
  endpoint: "me",
  staleTime: "5 minutes",
  tags: [SessionTag]
}) {}
