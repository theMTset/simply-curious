import { Effect, Layer, Redacted } from "effect"
import { HttpServerRequest, HttpServerResponse } from "effect/http"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "#domain/Api"
import {
  CurrentUser,
  Forbidden,
  InvalidEmail,
  LINK_MINUTES,
  LINKS_PER_EMAIL_HOUR,
  LINKS_PER_IP_HOUR,
  SESSION_COOKIE,
  SESSION_DAYS,
  SessionAuth,
  sessionSecurity,
  SignInUnavailable,
  TooManyLinks,
  Unauthorized
} from "#domain/Auth"
import { REVEALED_NOW } from "./calibration/engine.ts"
import { Env, first, run, testLinksAllowed } from "./Env.ts"
import { redact, signInEmail } from "./signInEmail.ts"
import { cleanToken, isEmail, randomHex, sha256 } from "./tokens.ts"

interface UserRow { readonly id: string; readonly email: string }

export const userForSession = (token: string) =>
  Effect.gen(function*() {
    const hash = yield* Effect.promise(() => sha256(token))
    return yield* first<UserRow>(
      "SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id_hash = ? AND s.expires_at > ?",
      hash,
      new Date().toISOString()
    )
  })

export const sessionCookie = Effect.map(HttpServerRequest.HttpServerRequest, (request) => request.cookies[SESSION_COOKIE] ?? null)

// Finds the signed-in user from the session cookie and provides CurrentUser.
export const SessionAuthLive = Layer.effect(
  SessionAuth,
  Effect.gen(function*() {
    const env = yield* Env
    return SessionAuth.of({
    session: (httpEffect, { credential }) =>
      Effect.gen(function*() {
        const user = yield* userForSession(Redacted.value(credential))
        if (user === null) return yield* new Unauthorized({ message: "Please sign in." })
        return yield* Effect.provideService(httpEffect, CurrentUser, user)
      }).pipe(Effect.provideService(Env, env))
    })
  })
)

// The signed-in user, or null, for endpoints open to everyone.
export const optionalUser = Effect.gen(function*() {
  const token = yield* sessionCookie
  return token === null ? null : yield* userForSession(token)
})

// Posts that change the session must come from the site's own origin.
// Browsers send Origin on every POST, same-origin fetches included.
export const fromOwnOrigin = Effect.gen(function*() {
  const env = yield* Env
  const request = yield* HttpServerRequest.HttpServerRequest
  return env.origin !== null && request.headers["origin"] === env.origin
})

const confirmPage = (token: string) =>
  `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light dark"><title>Sign in · Simply Curious</title>
<style>@font-face{font-family:Spectral;font-weight:400;font-display:swap;src:url(/fonts/spectral-latin-400-normal.woff2) format("woff2")}@font-face{font-family:Spectral;font-weight:600;font-display:swap;src:url(/fonts/spectral-latin-600-normal.woff2) format("woff2")}body{margin:0;min-height:100vh;display:grid;place-items:center;font:17px/1.6 Spectral,serif;background:#f4f1ec;color:#1f1d1a}@media not all and (prefers-color-scheme:light){body{background:#0f1115;color:#ebe7df}}main{text-align:center;padding:24px}button{background:#2d4a3e;color:#fff;border:0;border-radius:999px;padding:14px 30px;font:600 1rem Spectral,serif;cursor:pointer}button:focus-visible{outline:2px solid #2d4a3e;outline-offset:2px}@media not all and (prefers-color-scheme:light){button{background:#c9a84c;color:#0f1115}button:focus-visible{outline-color:#5bc4a0}}</style></head>
<body><main><p>Sign in to Simply Curious?</p><form method="post" action="/api/auth/verify"><input type="hidden" name="token" value="${token}"><button>Sign in</button></form></main></body></html>`

// Whether a link request can succeed: a configured origin, and a mailer or,
// in local development only, test links (`testLinksAllowed`).
export const signInAvailable = (env: Env["Service"], requestUrl: string | null): boolean =>
  env.origin !== null && (env.mail !== null || testLinksAllowed(env, requestUrl))

// The request's own URL (absolute under Workers), not one rebuilt from the
// Host header.
const ownUrl = Effect.map(HttpServerRequest.HttpServerRequest, (request) =>
  URL.canParse(request.originalUrl) ? request.originalUrl : null)

export const AuthHandlers = HttpApiBuilder.group(
  Api,
  "auth",
  Effect.fn(function*(handlers) {
    // Bind the Cloudflare bindings once, so handlers carry no request-time requirement.
    const env = yield* Env
    const provide = Effect.provideService(Env, env)
    return handlers
      .handle("requestLink", ({ payload }) =>
        Effect.gen(function*() {
          const env = yield* Env
          const request = yield* HttpServerRequest.HttpServerRequest
          // The URL the platform received (absolute under Workers), not one
          // rebuilt from the Host header, which `toURL` takes on trust and
          // fills in as "localhost" when it's missing.
          const requestUrl = URL.canParse(request.originalUrl) ? request.originalUrl : null
          // Links point at the configured origin, never at the Host header.
          // Without a mail binding (production until iamsimplycurious.com is
          // set up for sending) sign-in says plainly that it isn't available,
          // before anything is stored, unless this is local development with
          // test links on (`testLinksAllowed`: the flag, a localhost
          // APP_ORIGIN and a request that arrived on localhost).
          const origin = env.origin
          const testMode = env.mail === null
          if (origin === null || !signInAvailable(env, requestUrl)) {
            return yield* new SignInUnavailable({ message: "Email sign-in isn't available yet." })
          }
          const email = payload.email.trim().toLowerCase()
          if (!isEmail(email)) return yield* new InvalidEmail({ message: "Please enter a valid email address." })

          const hourAgo = new Date(Date.now() - 3600_000).toISOString()
          // Per IP, as Cloudflare reports it. Without the header (local
          // development) every request shares one bucket.
          const ipHash = yield* Effect.promise(() => sha256(request.headers["cf-connecting-ip"] ?? "unknown"))
          yield* run("DELETE FROM link_requests WHERE created_at <= ?", hourAgo)
          const fromIp = yield* first<{ n: number }>(
            "SELECT COUNT(*) AS n FROM link_requests WHERE ip_hash = ? AND created_at > ?",
            ipHash,
            hourAgo
          )
          if ((fromIp?.n ?? 0) >= LINKS_PER_IP_HOUR) {
            return yield* new TooManyLinks({ message: "Too many sign-in links requested. Try again in an hour." })
          }
          yield* run("INSERT INTO link_requests (ip_hash, created_at) VALUES (?, ?)", ipHash, new Date().toISOString())

          const recent = yield* first<{ n: number }>(
            "SELECT COUNT(*) AS n FROM login_tokens WHERE email = ? AND created_at > ?",
            email,
            hourAgo
          )
          if ((recent?.n ?? 0) >= LINKS_PER_EMAIL_HOUR) {
            return yield* new TooManyLinks({ message: "Too many sign-in links requested. Try again in an hour." })
          }

          const token = randomHex(32)
          const tokenHash = yield* Effect.promise(() => sha256(token))
          const now = new Date()
          yield* run(
            "INSERT INTO login_tokens (token_hash, email, created_at, expires_at) VALUES (?, ?, ?, ?)",
            tokenHash,
            email,
            now.toISOString(),
            new Date(now.getTime() + LINK_MINUTES * 60_000).toISOString()
          )
          const link = `${origin}/api/auth/verify?token=${token}`
          // Development only (`testLinksAllowed` passed above): the link goes
          // back to the page. Never with a mail binding, never off localhost.
          if (testMode) return { sent: false, testLink: link }

          // A failed send leaves no usable link behind, and logs neither the
          // address nor the token. Known and unknown addresses fail alike.
          const mail = env.mail
          const sent = yield* Effect.tryPromise({
            try: () => mail.send({ to: email, ...signInEmail(link, LINK_MINUTES) }),
            catch: (error) => error
          }).pipe(
            Effect.as(true),
            Effect.catch((error) =>
              Effect.gen(function*() {
                const reason = error instanceof Error ? `${error.name}: ${error.message}` : "unknown error"
                yield* Effect.logError(`Sign-in email failed to send (${redact(reason, [email, token])})`)
                yield* run("DELETE FROM login_tokens WHERE token_hash = ?", tokenHash)
                return false
              })
            )
          )
          if (!sent) {
            return yield* new SignInUnavailable({ message: "We couldn't send your sign-in email. Please try again in a few minutes." })
          }
          return { sent: true, testLink: null }
        }).pipe(provide))
      // The token sits in this page's URL: keep it out of caches and out of
      // Referer headers to other sites. Not "no-referrer": with it, Chromium
      // sends `Origin: null` on the form post, and the origin check refuses it.
      // Don't let other sites frame the button.
      .handle("confirm", ({ query }) =>
        Effect.succeed(
          HttpServerResponse.html(confirmPage(cleanToken(query.token ?? ""))).pipe(
            HttpServerResponse.setHeaders({
              "cache-control": "no-store",
              "referrer-policy": "same-origin",
              "content-security-policy": "frame-ancestors 'none'"
            })
          )
        ))
      .handle("verify", ({ payload }) =>
        Effect.gen(function*() {
          // The confirm page posts from our own origin. Refuse anything else
          // before touching the link, so a cross-site post can't use it up.
          if (!(yield* fromOwnOrigin)) {
            return HttpServerResponse.text("Sign-in must come from the Simply Curious site.", { status: 403 })
          }
          const tokenHash = yield* Effect.promise(() => sha256(payload.token))
          // Claim the link in one statement, so two requests can't both use it.
          const now = new Date().toISOString()
          const claimed = yield* run(
            "UPDATE login_tokens SET used_at = ? WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?",
            now,
            tokenHash,
            now
          )
          const row = claimed.meta.changes === 1
            ? yield* first<{ email: string }>("SELECT email FROM login_tokens WHERE token_hash = ?", tokenHash)
            : null
          if (row === null) return HttpServerResponse.redirect("/?sign-in=expired", { status: 303 })
          let user = yield* first<{ id: string }>("SELECT id FROM users WHERE email = ?", row.email)
          // A new account's first sign-in lands on the welcome step (phase
          // 5b step 9), which shows the calibration pool setting, on by
          // default, to turn off or keep before going on.
          const created = user === null
          if (user === null) {
            user = { id: randomHex(16) }
            yield* run("INSERT INTO users (id, email, created_at) VALUES (?, ?, ?)", user.id, row.email, new Date().toISOString())
          }
          const session = randomHex(32)
          yield* run(
            "INSERT INTO sessions (id_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
            yield* Effect.promise(() => sha256(session)),
            user.id,
            new Date().toISOString(),
            new Date(Date.now() + SESSION_DAYS * 86400_000).toISOString()
          )
          return HttpServerResponse.redirect(created ? "/welcome" : "/?signed-in=1", { status: 303 }).pipe(
            HttpServerResponse.setCookieUnsafe(SESSION_COOKIE, session, {
              path: "/",
              httpOnly: true,
              secure: true,
              sameSite: "lax",
              maxAge: `${SESSION_DAYS} days`
            })
          )
        }).pipe(provide))
      .handle("me", () =>
        Effect.gen(function*() {
          const user = yield* optionalUser
          if (user === null) return { email: null, readings: 0 }
          // Only readings the tester may see, as on their dashboard.
          const row = yield* first<{ n: number }>(
            `SELECT COUNT(*) AS n FROM readings r LEFT JOIN calibration_sessions cs ON cs.id = r.session_id
             WHERE r.user_id = ? AND r.done = 1 AND ${REVEALED_NOW}`,
            user.id
          )
          return { email: user.email, readings: row?.n ?? 0 }
        }).pipe(provide))
      .handle("status", () =>
        Effect.gen(function*() {
          return { available: signInAvailable(yield* Env, yield* ownUrl) }
        }).pipe(provide))
      .handle("signOut", () =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* new Forbidden({ message: "Sign-out must come from the Simply Curious site." })
          const token = yield* sessionCookie
          if (token !== null) {
            yield* run("DELETE FROM sessions WHERE id_hash = ?", yield* Effect.promise(() => sha256(token)))
          }
          yield* HttpApiBuilder.securitySetCookie(sessionSecurity, "", { path: "/", sameSite: "lax", maxAge: 0 })
          return { signedOut: true }
        }).pipe(provide))
  })
)
