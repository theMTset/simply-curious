import { Query, UiHttpApi } from "effect/ui"
import { AccountApi } from "#domain/Account"
import { SessionTag } from "#session/queries/Me"
import { AccountClient } from "../services/AccountClient.ts"

export const ProfileTag = Query.Tag("profile")

// The signed-in member's profile. Signing in or out refetches it.
export class Profile extends UiHttpApi.QueryService<Profile>()("account/Profile", {
  api: AccountApi,
  client: AccountClient,
  group: "account",
  endpoint: "profile",
  staleTime: "5 minutes",
  tags: [ProfileTag, SessionTag]
}) {}

export class SaveProfile extends UiHttpApi.CommandService<SaveProfile>()("account/SaveProfile", {
  api: AccountApi,
  client: AccountClient,
  group: "account",
  endpoint: "saveProfile",
  invalidates: () => [ProfileTag]
}) {}

export class SignOutEverywhere extends UiHttpApi.CommandService<SignOutEverywhere>()("account/SignOutEverywhere", {
  api: AccountApi,
  client: AccountClient,
  group: "account",
  endpoint: "signOutEverywhere",
  invalidates: () => [SessionTag]
}) {}

export const ReadingsVisibilityTag = Query.Tag("readingsVisibility")

// Whether the member's real readings are public (off by default).
export class ReadingsVisibility extends UiHttpApi.QueryService<ReadingsVisibility>()("account/ReadingsVisibility", {
  api: AccountApi,
  client: AccountClient,
  group: "account",
  endpoint: "readingsVisibility",
  staleTime: "5 minutes",
  tags: [ReadingsVisibilityTag, SessionTag]
}) {}

export class SaveReadingsVisibility extends UiHttpApi.CommandService<SaveReadingsVisibility>()("account/SaveReadingsVisibility", {
  api: AccountApi,
  client: AccountClient,
  group: "account",
  endpoint: "saveReadingsVisibility",
  invalidates: () => [ReadingsVisibilityTag]
}) {}

export const PoolTag = Query.Tag("pool")

// Whether the member is in the calibration pool (on by default).
export class Pool extends UiHttpApi.QueryService<Pool>()("account/Pool", {
  api: AccountApi,
  client: AccountClient,
  group: "account",
  endpoint: "pool",
  staleTime: "5 minutes",
  tags: [PoolTag, SessionTag]
}) {}

export class SavePool extends UiHttpApi.CommandService<SavePool>()("account/SavePool", {
  api: AccountApi,
  client: AccountClient,
  group: "account",
  endpoint: "savePool",
  invalidates: () => [PoolTag]
}) {}

export const NotificationsTag = Query.Tag("notifications")

// The member's notices: only that their level rose, never a number.
export class Notifications extends UiHttpApi.QueryService<Notifications>()("account/Notifications", {
  api: AccountApi,
  client: AccountClient,
  group: "account",
  endpoint: "notifications",
  staleTime: "1 minute",
  tags: [NotificationsTag, SessionTag]
}) {}

export class ReadNotifications extends UiHttpApi.CommandService<ReadNotifications>()("account/ReadNotifications", {
  api: AccountApi,
  client: AccountClient,
  group: "account",
  endpoint: "readNotifications",
  invalidates: () => [NotificationsTag]
}) {}

export const ProfileVisibilityTag = Query.Tag("profileVisibility")

// Which of their fields the member shows others (step 12).
export class ProfileVisibility extends UiHttpApi.QueryService<ProfileVisibility>()("account/ProfileVisibility", {
  api: AccountApi,
  client: AccountClient,
  group: "account",
  endpoint: "profileVisibility",
  staleTime: "5 minutes",
  tags: [ProfileVisibilityTag, SessionTag]
}) {}

export class SaveProfileVisibility extends UiHttpApi.CommandService<SaveProfileVisibility>()("account/SaveProfileVisibility", {
  api: AccountApi,
  client: AccountClient,
  group: "account",
  endpoint: "saveProfileVisibility",
  invalidates: () => [ProfileVisibilityTag]
}) {}

export const NavigationRunsChoiceTag = Query.Tag("navigationRunsChoice")
export const PastNavigationRunsTag = Query.Tag("pastNavigationRuns")

// Whether the member keeps their past navigation runs (on by default).
export class NavigationRunsChoice extends UiHttpApi.QueryService<NavigationRunsChoice>()("account/NavigationRunsChoice", {
  api: AccountApi,
  client: AccountClient,
  group: "account",
  endpoint: "navigationRunsChoice",
  staleTime: "5 minutes",
  tags: [NavigationRunsChoiceTag, SessionTag]
}) {}

// Turning it off deletes kept issues, so the dashboard's list refetches.
export class SaveNavigationRunsChoice extends UiHttpApi.CommandService<SaveNavigationRunsChoice>()("account/SaveNavigationRunsChoice", {
  api: AccountApi,
  client: AccountClient,
  group: "account",
  endpoint: "saveNavigationRunsChoice",
  invalidates: () => [NavigationRunsChoiceTag, PastNavigationRunsTag]
}) {}

// The member's own kept navigation runs, for their dashboard.
export class PastNavigationRuns extends UiHttpApi.QueryService<PastNavigationRuns>()("account/PastNavigationRuns", {
  api: AccountApi,
  client: AccountClient,
  group: "account",
  endpoint: "navigationRuns",
  staleTime: "1 minute",
  tags: [PastNavigationRunsTag, SessionTag]
}) {}

export class DeleteNavigationRun extends UiHttpApi.CommandService<DeleteNavigationRun>()("account/DeleteNavigationRun", {
  api: AccountApi,
  client: AccountClient,
  group: "account",
  endpoint: "deleteNavigationRun",
  invalidates: () => [PastNavigationRunsTag]
}) {}

export const CalibrationSetupTag = Query.Tag("calibrationSetup")

// What the session setup needs of the signed-in member: their saved
// default settings, and whether they themselves may type a number (an
// approved calibrator) or are a site admin. Nothing about anyone else.
export class CalibrationSetup extends UiHttpApi.QueryService<CalibrationSetup>()("account/CalibrationSetup", {
  api: AccountApi,
  client: AccountClient,
  group: "account",
  endpoint: "calibrationSetup",
  staleTime: "1 minute",
  tags: [CalibrationSetupTag, SessionTag]
}) {}

// Saves the member's own default session settings.
export class SaveSessionDefaults extends UiHttpApi.CommandService<SaveSessionDefaults>()("account/SaveSessionDefaults", {
  api: AccountApi,
  client: AccountClient,
  group: "account",
  endpoint: "saveSessionDefaults",
  invalidates: () => [CalibrationSetupTag]
}) {}

export const TestingMethodTag = Query.Tag("testingMethod")

// How the member muscle tests (domain/testingMethod.ts).
export class TestingMethodQuery extends UiHttpApi.QueryService<TestingMethodQuery>()("account/TestingMethod", {
  api: AccountApi,
  client: AccountClient,
  group: "account",
  endpoint: "testingMethod",
  staleTime: "5 minutes",
  tags: [TestingMethodTag, SessionTag]
}) {}

export class SaveTestingMethod extends UiHttpApi.CommandService<SaveTestingMethod>()("account/SaveTestingMethod", {
  api: AccountApi,
  client: AccountClient,
  group: "account",
  endpoint: "saveTestingMethod",
  invalidates: () => [TestingMethodTag]
}) {}
