import { ContributionsHandlers } from "./Contributions.ts"
import { Layer } from "effect"
import { HttpRouter, HttpServer } from "effect/http"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "#domain/Api"
import { AccountHandlers } from "./Account.ts"
import { AdminHandlers } from "./Admin.ts"
import { AuthHandlers, SessionAuthLive } from "./Auth.ts"
import { CatalogHandlers } from "./Catalog.ts"
import { DescriptionsHandlers } from "./Descriptions.ts"
import { Env } from "./Env.ts"
import { EventsHandlers } from "./Events.ts"
import { NavigationHandlers } from "./Navigation.ts"
import { OpinionHandlers } from "./Opinion.ts"
import { ProfilesHandlers } from "./Profiles.ts"
import { ReadingsHandlers } from "./Readings.ts"
import { StatsHandlers } from "./Stats.ts"
import { ThreadsHandlers } from "./Threads.ts"

// Every API route with its handlers, over the given Cloudflare bindings.
export const ApiRoutes = (env: Env["Service"]) =>
  HttpApiBuilder.layer(Api).pipe(
    Layer.provide([
      CatalogHandlers,
      ContributionsHandlers.pipe(Layer.provide(SessionAuthLive)),
      AuthHandlers.pipe(Layer.provide(SessionAuthLive)),
      ReadingsHandlers.pipe(Layer.provide(SessionAuthLive)),
      NavigationHandlers,
      StatsHandlers,
      DescriptionsHandlers.pipe(Layer.provide(SessionAuthLive)),
      AccountHandlers.pipe(Layer.provide(SessionAuthLive)),
      ThreadsHandlers.pipe(Layer.provide(SessionAuthLive)),
      EventsHandlers.pipe(Layer.provide(SessionAuthLive)),
      ProfilesHandlers,
      AdminHandlers.pipe(Layer.provide(SessionAuthLive)),
      OpinionHandlers.pipe(Layer.provide(SessionAuthLive))
    ]),
    Layer.provide(Layer.succeed(Env)(env))
  )

// A web-standard `(Request) => Promise<Response>`, which is what a Worker needs.
export const makeHandler = (env: Env["Service"]) =>
  HttpRouter.toWebHandler(ApiRoutes(env).pipe(Layer.provide(HttpServer.layerServices)))
