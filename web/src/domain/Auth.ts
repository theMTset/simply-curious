import { Context, Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup, HttpApiMiddleware, HttpApiSchema, HttpApiSecurity } from "effect/http-api"

export const SESSION_COOKIE = "sc_session"
export const LINK_MINUTES = 15
export const SESSION_DAYS = 30
// Sign-in link requests allowed per hour, per email and per IP.
export const LINKS_PER_EMAIL_HOUR = 5
export const LINKS_PER_IP_HOUR = 20

export const SessionUser = Schema.Struct({ id: Schema.String, email: Schema.String })
export type SessionUser = typeof SessionUser.Type

export class CurrentUser extends Context.Service<CurrentUser, SessionUser>()("simply-curious/CurrentUser") {}

export class Unauthorized extends Schema.TaggedError<Unauthorized>()(
  "Unauthorized",
  { message: Schema.String },
  { httpApiStatus: 401 }
) {}

export class InvalidEmail extends Schema.TaggedError<InvalidEmail>()(
  "InvalidEmail",
  { message: Schema.String },
  { httpApiStatus: 400 }
) {}

export class TooManyLinks extends Schema.TaggedError<TooManyLinks>()(
  "TooManyLinks",
  { message: Schema.String },
  { httpApiStatus: 429 }
) {}

// A state-changing post that didn't come from the site's own origin.
export class Forbidden extends Schema.TaggedError<Forbidden>()(
  "Forbidden",
  { message: Schema.String },
  { httpApiStatus: 403 }
) {}

// Sign-in email isn't set up here, and test links aren't allowed.
export class SignInUnavailable extends Schema.TaggedError<SignInUnavailable>()(
  "SignInUnavailable",
  { message: Schema.String },
  { httpApiStatus: 503 }
) {}

// The session is an HttpOnly cookie the page never reads. Endpoints that need
// a signed-in user add this middleware, which finds the user from the cookie.
export const sessionSecurity = HttpApiSecurity.apiKey({ key: SESSION_COOKIE, in: "cookie" })

export class SessionAuth extends HttpApiMiddleware.Service<SessionAuth, { provides: CurrentUser; requires: never }>()(
  "simply-curious/SessionAuth",
  {
    requiredForClient: false,
    security: { session: sessionSecurity },
    error: Unauthorized
  }
) {}

export const MeInfo = Schema.Struct({ email: Schema.NullOr(Schema.String), readings: Schema.Int })
export type MeInfo = typeof MeInfo.Type

export const SignInStatus = Schema.Struct({ available: Schema.Boolean })
export type SignInStatus = typeof SignInStatus.Type

export const AuthGroup = HttpApiGroup.make("auth").add(
  HttpApiEndpoint.post("requestLink", "/auth/request", {
    payload: Schema.Struct({ email: Schema.String }),
    // `testLink` is set only in local development with AUTH_TEST_LINKS on.
    success: Schema.Struct({ sent: Schema.Boolean, testLink: Schema.NullOr(Schema.String) }),
    error: [InvalidEmail, TooManyLinks, SignInUnavailable]
  }),
  // The link in the email opens this page. It only shows a button: the POST
  // below signs in, so mail scanners that pre-open links can't use them up.
  HttpApiEndpoint.get("confirm", "/auth/verify", {
    query: { token: Schema.optional(Schema.String) },
    success: Schema.String.pipe(HttpApiSchema.asText({ contentType: "text/html" }))
  }),
  HttpApiEndpoint.post("verify", "/auth/verify", {
    payload: Schema.Struct({ token: Schema.String }).pipe(HttpApiSchema.asFormUrlEncoded()),
    // A 303 redirect with the session cookie, returned as a raw response.
    success: HttpApiSchema.NoContent
  }),
  HttpApiEndpoint.get("me", "/auth/me", { success: MeInfo }),
  // Whether email sign-in works here, so the menu can say it opens soon
  // instead of offering a form that can only fail. Public, and nothing else.
  HttpApiEndpoint.get("status", "/auth/status", { success: SignInStatus }),
  // No session middleware: signing out with an expired or deleted session
  // must still clear the cookie.
  HttpApiEndpoint.post("signOut", "/auth/signout", {
    success: Schema.Struct({ signedOut: Schema.Boolean }),
    error: Forbidden
  })
)

// The auth endpoints alone, for the browser: the slice's client covers only
// these, and pages that don't use them don't load them. Same paths as `Api`.
export class AuthApi extends HttpApi.make("simply-curious-auth").add(AuthGroup).prefix("/api") {}
