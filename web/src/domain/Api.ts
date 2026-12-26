import { ContributionsGroup } from "./Contributions.ts"
import { HttpApi, OpenApi } from "effect/http-api"
import { AccountGroup } from "./Account.ts"
import { AdminGroup } from "./Admin.ts"
import { AuthGroup } from "./Auth.ts"
import { StatsGroup } from "./CalibrationStats.ts"
import { CatalogGroup } from "./Catalog.ts"
import { DescriptionsGroup } from "./Descriptions.ts"
import { EventsGroup } from "./Events.ts"
import { NavigationGroup } from "./Navigation.ts"
import { OpinionGroup } from "./Opinion.ts"
import { ProfilesGroup } from "./Profiles.ts"
import { ReadingsGroup } from "./Reading.ts"
import { ThreadsGroup } from "./Threads.ts"

// The whole JSON API, which the Worker implements. Everything is under /api.
export class Api extends HttpApi.make("simply-curious")
  .add(CatalogGroup)
  .add(ContributionsGroup)
  .add(AuthGroup)
  .add(ReadingsGroup)
  .add(NavigationGroup)
  .add(StatsGroup)
  .add(DescriptionsGroup)
  .add(AccountGroup)
  .add(ThreadsGroup)
  .add(EventsGroup)
  .add(ProfilesGroup)
  .add(AdminGroup)
  .add(OpinionGroup)
  .prefix("/api")
  .annotateMerge(OpenApi.annotations({ title: "Simply Curious API" }))
{}

// Each group's domain file also has its own API for the browser (AuthApi and
// the like), so a page loads only the endpoints it uses.
