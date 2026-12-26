// Cloudflare Worker entry. /api/* goes to the Effect HttpApi; everything else
// is a static asset (the UI), with single-page fallback set in wrangler.jsonc.
// A page gets its link preview written into it on the way (shareMeta.ts).
import { adminEmails, appOrigin } from "./Env.ts"
import { makeHandler } from "./routes.ts"
import { servePage } from "./shareMeta.ts"
import { pickMailer } from "./signInEmail.ts"

interface Bindings {
  readonly DB: D1Database
  readonly ASSETS: Fetcher
  // Which sender mails sign-in links: "brevo" or "cloudflare" (a plain
  // var). Unset means "cloudflare", the behaviour before Brevo was added.
  // Only the named provider is used; there's no fallback (`pickMailer`).
  readonly MAIL_PROVIDER?: string
  // Secret, for MAIL_PROVIDER=brevo: the Brevo API key (see
  // wrangler.jsonc). Never a var; never logged or returned.
  readonly BREVO_API_KEY?: string
  // For MAIL_PROVIDER=cloudflare: the `send_email` binding, optional until
  // iamsimplycurious.com is onboarded to Email Sending.
  readonly EMAIL?: SendEmail
  // The sender address, which must be on iamsimplycurious.com, for either
  // provider. Without the chosen provider's pieces (or with MAIL_FROM
  // elsewhere) nothing is emailed and sign-in says it isn't available yet.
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

const mailer = (env: Bindings) => pickMailer(env, (line) => console.error(line))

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
    if (!new URL(request.url).pathname.startsWith("/api/")) return servePage(request, env.ASSETS, env.DB)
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
