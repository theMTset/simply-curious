import { Context, Layer } from "effect"
import { HttpApiClient } from "effect/http-api"
import { Query, UiHttpApi } from "effect/ui"
import { ContributionsApi } from "#domain/Contributions"

class Client extends Context.Service<Client, HttpApiClient.ForApi<typeof ContributionsApi>>()("contributions/Client") {}
const base = { api: ContributionsApi, client: Client, group: "contributions" } as const
const tags = [Query.Tag("contributions")]
const invalidates = () => tags
export class Board extends UiHttpApi.QueryService<Board>()("contributions/Board", {
  ...base, endpoint: "board", tags, staleTime: "15 seconds"
}) {}
export class Detail extends UiHttpApi.QueryService<Detail>()("contributions/Detail", {
  ...base, endpoint: "item", tags, staleTime: "15 seconds"
}) {}
export class Create extends UiHttpApi.CommandService<Create>()("contributions/Create", {
  ...base, endpoint: "create", invalidates
}) {}
export class Link extends UiHttpApi.CommandService<Link>()("contributions/Link", {
  ...base, endpoint: "link", invalidates
}) {}
export const services = Layer.mergeAll(Board.layer, Detail.layer, Create.layer, Link.layer)
  .pipe(Layer.provide(Layer.effect(Client, HttpApiClient.make(ContributionsApi))))
