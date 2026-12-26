import { Query, UiHttpApi } from "effect/ui"
import { OpinionApi } from "#domain/Opinion"
import { SessionTag } from "#session/queries/Me"
import { OpinionClient } from "../services/OpinionClient.ts"

// Every change to an article, an edit or a comment invalidates this tag.
export const OpinionTag = Query.Tag("opinion")

const base = { api: OpinionApi, client: OpinionClient, group: "opinion" } as const

export class OpinionList extends UiHttpApi.QueryService<OpinionList>()("opinion/OpinionList", {
  ...base,
  endpoint: "list",
  staleTime: "1 minute",
  tags: [OpinionTag]
}) {}

export class MyOpinions extends UiHttpApi.QueryService<MyOpinions>()("opinion/MyOpinions", {
  ...base,
  endpoint: "mine",
  staleTime: "30 seconds",
  tags: [OpinionTag, SessionTag]
}) {}

// What the viewer may do depends on who's signed in.
export class OpinionArticle extends UiHttpApi.QueryService<OpinionArticle>()("opinion/OpinionArticle", {
  ...base,
  endpoint: "get",
  staleTime: "30 seconds",
  tags: [OpinionTag, SessionTag]
}) {}

const invalidates = () => [OpinionTag]
export class CreateOpinion extends UiHttpApi.CommandService<CreateOpinion>()("opinion/CreateOpinion", {
  ...base,
  endpoint: "create",
  invalidates
}) {}
export class UpdateOpinion extends UiHttpApi.CommandService<UpdateOpinion>()("opinion/UpdateOpinion", {
  ...base,
  endpoint: "update",
  invalidates
}) {}
export class ModerateOpinion extends UiHttpApi.CommandService<ModerateOpinion>()("opinion/ModerateOpinion", {
  ...base,
  endpoint: "moderate",
  invalidates
}) {}
export class ProposeEdit extends UiHttpApi.CommandService<ProposeEdit>()("opinion/ProposeEdit", {
  ...base,
  endpoint: "propose",
  invalidates
}) {}
export class WithdrawEdit extends UiHttpApi.CommandService<WithdrawEdit>()("opinion/WithdrawEdit", {
  ...base,
  endpoint: "withdraw",
  invalidates
}) {}
export class PostComment extends UiHttpApi.CommandService<PostComment>()("opinion/PostComment", {
  ...base,
  endpoint: "comment",
  invalidates
}) {}
export class RemoveComment extends UiHttpApi.CommandService<RemoveComment>()("opinion/RemoveComment", {
  ...base,
  endpoint: "removeComment",
  invalidates
}) {}
