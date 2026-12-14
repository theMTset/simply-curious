// Cloudflare Worker entry. /api/* goes to the Effect HttpApi; everything else
// is a static asset (the UI), with single-page fallback set in wrangler.jsonc.
import { adminEmails, appOrigin } from "./Env.ts"
import { makeHandler } from "./routes.ts"
import { emailSender, MAIL_DOMAIN, mailFrom, mailReplyTo } from "./signInEmail.ts"

interface Bindings {
  readonly DB: D1Database
  readonly ASSETS: Fetcher
  // Optional until iamsimplycurious.com is set up for Email Sending: the
  // `send_email` binding plus the sender address, which must be on that
  // domain. Without both (or with MAIL_FROM elsewhere) nothing is emailed
  // and sign-in says it isn't available yet.
  readonly EMAIL?: SendEmail
  readonly MAIL_FROM?: string
  // Optional: where replies to the sign-in email go (a plain ASCII
  // address, any domain). Unset, there's no Reply-To and replies go to
  // MAIL_FROM.
  readonly MAIL_REPLY_TO?: string
  // The site's public origin, used to build sign-in links.
  readonly APP_ORIGIN?: string
  // "1" in local development only: return sign-in links instead of emailing.
  readonly AUTH_TEST_LINKS?: string
  // Secret: the key for version B envelopes, base64 of 32 random bytes
  // (see wrangler.jsonc). Without it, every session reads in version A.
  readonly ENVELOPE_KEY?: string
  // Secret: the key for member pseudonyms and sealed member bands, base64
  // of 32 random bytes (see wrangler.jsonc). Without it, no member is in
  // the calibration pool.
  readonly MEMBER_KEY?: string
  // Secret: the site admins' sign-in addresses, separated by commas (see
  // wrangler.jsonc). Admins can remove any event. Unset, there are none.
  readonly ADMIN_EMAILS?: string
}

const mailer = ({ EMAIL, MAIL_FROM, MAIL_REPLY_TO }: Bindings) => {
  if (EMAIL === undefined) return null
  const from = mailFrom(MAIL_FROM)
  if (from === null) {
    console.error(`Sign-in email is off: MAIL_FROM must be an address on ${MAIL_DOMAIN}.`)
    return null
  }
  // A bad MAIL_REPLY_TO doesn't stop sign-in: the email goes without a
  // Reply-To, and the log says why.
  const replyTo = mailReplyTo(MAIL_REPLY_TO)
  if (replyTo === null && MAIL_REPLY_TO !== undefined && MAIL_REPLY_TO.trim() !== "") {
    console.error("Sign-in email has no Reply-To: MAIL_REPLY_TO must be one plain ASCII address.")
  }
  return emailSender(EMAIL, from, replyTo)
}

// ADMIN_EMAILS as addresses. An entry that isn't one plain address (a
// display name, a semicolon list, a typo) is dropped, and the log says how
// many, never which, so a mistake doesn't silently leave the site with no
// admins.
const siteAdmins = ({ ADMIN_EMAILS }: Bindings) => {
  const admins = adminEmails(ADMIN_EMAILS)
  const entries = (ADMIN_EMAILS ?? "").split(/[\s,]+/).filter((part) => part.trim() !== "").length
  if (entries > admins.length) {
    console.error(
      `ADMIN_EMAILS: ${entries - admins.length} of ${entries} entries aren't plain addresses (separate them with commas) and were ignored.`
    )
  }
  return admins
}

const siteOrigin = ({ APP_ORIGIN }: Bindings) => {
  const origin = appOrigin(APP_ORIGIN)
  if (APP_ORIGIN !== undefined && origin === null) {
    console.error("Sign-in is off: APP_ORIGIN must be an https origin (or http on localhost).")
  }
  return origin
}

// Bindings are fixed for the life of an isolate, so build the handler once.
let current: ReturnType<typeof makeHandler> | undefined

export default {
  fetch(request: Request, env: Bindings): Promise<Response> {
    if (!new URL(request.url).pathname.startsWith("/api/")) return env.ASSETS.fetch(request)
    current ??= makeHandler({
      db: env.DB,
      mail: mailer(env),
      origin: siteOrigin(env),
      testLinks: env.AUTH_TEST_LINKS === "1",
      envelopeKey: env.ENVELOPE_KEY ?? null,
      memberKey: env.MEMBER_KEY ?? null,
      admins: siteAdmins(env),
      readAsset: async (path) => {
        if (!path.startsWith("/") || path.startsWith("/api/")) return null
        const response = await env.ASSETS.fetch(new Request(new URL(path, "https://assets.invalid")))
        return response.ok ? response.json() : null
      }
    })
    return current.handler(request)
  }
}
