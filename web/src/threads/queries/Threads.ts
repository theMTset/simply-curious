import { Query, UiHttpApi } from "effect/ui"
import { ThreadsApi } from "#domain/Threads"
import { ThreadsClient } from "../services/ThreadsClient.ts"

// A new thread or reply invalidates this tag, so lists and threads refetch.
export const ThreadsTag = Query.Tag("threads")

export class ThreadList extends UiHttpApi.QueryService<ThreadList>()("threads/ThreadList", {
  api: ThreadsApi,
  client: ThreadsClient,
  group: "threads",
  endpoint: "list",
  staleTime: "30 seconds",
  tags: [ThreadsTag]
}) {}

export class ThreadDetail extends UiHttpApi.QueryService<ThreadDetail>()("threads/ThreadDetail", {
  api: ThreadsApi,
  client: ThreadsClient,
  group: "threads",
  endpoint: "get",
  staleTime: "30 seconds",
  tags: [ThreadsTag]
}) {}

export class CreateThread extends UiHttpApi.CommandService<CreateThread>()("threads/CreateThread", {
  api: ThreadsApi,
  client: ThreadsClient,
  group: "threads",
  endpoint: "create",
  invalidates: () => [ThreadsTag]
}) {}

export class PostReply extends UiHttpApi.CommandService<PostReply>()("threads/PostReply", {
  api: ThreadsApi,
  client: ThreadsClient,
  group: "threads",
  endpoint: "reply",
  invalidates: () => [ThreadsTag]
}) {}

export class JoinThread extends UiHttpApi.CommandService<JoinThread>()("threads/JoinThread", {
  api: ThreadsApi,
  client: ThreadsClient,
  group: "threads",
  endpoint: "join",
  invalidates: () => [ThreadsTag]
}) {}

export class LeaveThread extends UiHttpApi.CommandService<LeaveThread>()("threads/LeaveThread", {
  api: ThreadsApi,
  client: ThreadsClient,
  group: "threads",
  endpoint: "leave",
  invalidates: () => [ThreadsTag]
}) {}

export class DecideRequest extends UiHttpApi.CommandService<DecideRequest>()("threads/DecideRequest", {
  api: ThreadsApi,
  client: ThreadsClient,
  group: "threads",
  endpoint: "decide",
  invalidates: () => [ThreadsTag]
}) {}

export class AddMember extends UiHttpApi.CommandService<AddMember>()("threads/AddMember", {
  api: ThreadsApi,
  client: ThreadsClient,
  group: "threads",
  endpoint: "addMember",
  invalidates: () => [ThreadsTag]
}) {}

export class SetMemberRole extends UiHttpApi.CommandService<SetMemberRole>()("threads/SetMemberRole", {
  api: ThreadsApi,
  client: ThreadsClient,
  group: "threads",
  endpoint: "setRole",
  invalidates: () => [ThreadsTag]
}) {}

export class RemoveMember extends UiHttpApi.CommandService<RemoveMember>()("threads/RemoveMember", {
  api: ThreadsApi,
  client: ThreadsClient,
  group: "threads",
  endpoint: "removeMember",
  invalidates: () => [ThreadsTag]
}) {}

export class ProposeStatement extends UiHttpApi.CommandService<ProposeStatement>()("threads/ProposeStatement", {
  api: ThreadsApi,
  client: ThreadsClient,
  group: "threads",
  endpoint: "propose",
  invalidates: () => [ThreadsTag]
}) {}
