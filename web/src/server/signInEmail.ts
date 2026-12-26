// The sign-in email (phase 5b step 13) and its two senders, chosen by the
// MAIL_PROVIDER var: Brevo's transactional email API (`brevoSender`, for
// now) or the Cloudflare `send_email` binding (`emailSender`, later).
// Nothing sends until the chosen provider has everything it needs
// (`pickMailer`; see wrangler.jsonc and web/AGENTS.md, "Sign-in email").
import type { Mail } from "./Env.ts"
import { isEmail } from "./tokens.ts"

// Mail goes out from this domain only. A MAIL_FROM anywhere else is refused
// (no mail binding at all), so a typo can't send from an unverified domain,
// where Cloudflare would reject every message anyway.
export const MAIL_DOMAIN = "iamsimplycurious.com"
export const MAIL_NAME = "Simply Curious"

// MAIL_FROM, trimmed and lowercased, if it's a plain address on MAIL_DOMAIN
// (not a subdomain, no display name or angle brackets), else null.
export const mailFrom = (value: string | undefined): string | null => {
  if (value === undefined) return null
  const address = value.trim().toLowerCase()
  const match = /^([a-z0-9._+-]+)@([a-z0-9.-]+)$/.exec(address)
  if (match === null || match[2] !== MAIL_DOMAIN) return null
  if (match[1]!.startsWith(".") || match[1]!.endsWith(".") || match[1]!.includes("..")) return null
  return address
}

// MAIL_REPLY_TO, trimmed and lowercased, if it's a plain ASCII address on
// any domain (the same rule as a sign-in address, `isEmail`: no display
// name, quotes, spaces or commas, so it can only ever name one mailbox);
// null when unset, blank or anything else. Matt's answer of 2026-12-13:
// replies to the sign-in email should reach him, at an address he sets
// here; none is written into the code.
export const mailReplyTo = (value: string | undefined): string | null => {
  if (value === undefined) return null
  const address = value.trim().toLowerCase()
  return address !== "" && isEmail(address) ? address : null
}

const escapeHtml = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;")

export interface SignInEmail {
  readonly subject: string
  readonly text: string
  readonly html: string
}

// Plain text first; the HTML says the same with a button-styled link. Inline
// styles only, no images, no remote resources and no tracking: the link is
// the only URL in the message.
export const signInEmail = (link: string, minutes: number): SignInEmail => {
  const expiry = `It works once and expires in ${minutes} minutes.`
  const ignore = "Didn't ask for this? You can ignore this email: no one can sign in without the link."
  const href = escapeHtml(link)
  return {
    subject: "Your Simply Curious sign-in link",
    text: [
      "Open this link to sign in to Simply Curious:",
      "",
      link,
      "",
      expiry,
      "",
      ignore,
      ""
    ].join("\n"),
    html: `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Sign in to Simply Curious</title></head>
<body style="margin:0;padding:24px;background:#f4f1ec;color:#1f1d1a;font:16px/1.6 system-ui,-apple-system,'Segoe UI',sans-serif">
<p style="margin:0 0 16px">Sign in to Simply Curious:</p>
<p style="margin:0 0 24px"><a href="${href}" style="display:inline-block;background:#2d4a3e;color:#ffffff;text-decoration:none;font-weight:600;border-radius:999px;padding:12px 28px">Sign in</a></p>
<p style="margin:0 0 16px;font-size:14px;color:#5e574b">Or paste this link into your browser:<br><a href="${href}" style="color:#2d4a3e;word-break:break-all">${href}</a></p>
<p style="margin:0 0 8px;font-size:14px;color:#5e574b">${escapeHtml(expiry)}</p>
<p style="margin:0;font-size:14px;color:#5e574b">${escapeHtml(ignore)}</p>
</body></html>`
  }
}

// The builder form of `SendEmail.send` (see @cloudflare/workers-types): the
// platform writes the MIME (multipart/alternative of text and HTML), the
// Date, Message-ID and the DKIM signature. Reply-To is MAIL_REPLY_TO when
// it's set (the builder's own `replyTo` field), and left out otherwise, so
// replies go to MAIL_FROM. No custom headers, which the service may refuse.
export const emailSender = (binding: Pick<SendEmail, "send">, from: string, replyTo: string | null = null): Mail => ({
  send: (message) =>
    binding.send({
      from: { email: from, name: MAIL_NAME },
      to: message.to,
      ...(replyTo === null ? {} : { replyTo }),
      subject: message.subject,
      text: message.text,
      html: message.html
    })
})

// Brevo's transactional email API. The key travels only in the `api-key`
// header. A 2xx is success; any other status, or a network error, throws
// an Error whose message is just the status code (or "network error"), so
// the log line never holds the key, the address, the link or Brevo's
// response body, and the member sees the same "couldn't send" answer as
// any other failed send.
export const BREVO_URL = "https://api.brevo.com/v3/smtp/email"

export const brevoSender = (
  apiKey: string,
  from: string,
  replyTo: string | null = null,
  // Tests pass a fake. Unset, the global fetch is called as itself (a
  // detached fetch throws "Illegal invocation" in Workers).
  fetcher?: (url: string, init: RequestInit) => Promise<Response>
): Mail => ({
  send: async (message) => {
    const init: RequestInit = {
      method: "POST",
      headers: { "api-key": apiKey, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { name: MAIL_NAME, email: from },
        to: [{ email: message.to }],
        ...(replyTo === null ? {} : { replyTo: { email: replyTo } }),
        subject: message.subject,
        textContent: message.text,
        htmlContent: message.html
      })
    }
    let response: Response
    try {
      response = await (fetcher === undefined ? fetch(BREVO_URL, init) : fetcher(BREVO_URL, init))
    } catch {
      throw new Error("Brevo: network error")
    }
    // The body is never read: it may echo the address.
    await response.body?.cancel().catch(() => {})
    if (response.status < 200 || response.status > 299) throw new Error(`Brevo answered ${response.status}`)
    return { status: response.status }
  }
})

// What `pickMailer` reads: the Worker's mail settings and bindings.
export interface MailSettings {
  readonly MAIL_PROVIDER?: string | undefined
  readonly BREVO_API_KEY?: string | undefined
  readonly EMAIL?: Pick<SendEmail, "send"> | undefined
  readonly MAIL_FROM?: string | undefined
  readonly MAIL_REPLY_TO?: string | undefined
}

export type MailProvider = "brevo" | "cloudflare"

// MAIL_PROVIDER, trimmed and lowercased. Unset (or blank) means
// "cloudflare", which is what the Worker did before Brevo was added: an
// EMAIL binding alone keeps working, and a BREVO_API_KEY alone sends
// nothing until MAIL_PROVIDER=brevo says so. Anything else is null.
export const mailProvider = (value: string | undefined): MailProvider | null => {
  const name = (value ?? "").trim().toLowerCase()
  if (name === "" || name === "cloudflare") return "cloudflare"
  if (name === "brevo") return "brevo"
  return null
}

// The one sender MAIL_PROVIDER names, or null (sign-in then says "opens
// soon") when that provider is missing a piece. Never the other provider:
// there's no fallback. `log` gets a line saying why, without any value.
// APP_ORIGIN is checked separately (`appOrigin`); sign-in needs it too.
export const pickMailer = (settings: MailSettings, log: (line: string) => void): Mail | null => {
  const provider = mailProvider(settings.MAIL_PROVIDER)
  if (provider === null) {
    log("Sign-in email is off: MAIL_PROVIDER must be \"brevo\" or \"cloudflare\".")
    return null
  }
  const apiKey = (settings.BREVO_API_KEY ?? "").trim()
  if (provider === "brevo" && apiKey === "") {
    log("Sign-in email is off: MAIL_PROVIDER is brevo but the BREVO_API_KEY secret isn't set.")
    return null
  }
  // Today's behaviour: with no EMAIL binding, the cloudflare provider is
  // simply not set up yet, and says nothing, unless something shows an
  // intent to send: MAIL_PROVIDER named cloudflare, or a BREVO_API_KEY
  // that MAIL_PROVIDER doesn't select (the likely slip when setting up
  // Brevo). Still never a fallback.
  if (provider === "cloudflare" && settings.EMAIL === undefined) {
    if (apiKey !== "") {
      log("Sign-in email is off: BREVO_API_KEY is set but MAIL_PROVIDER isn't \"brevo\" (unset means cloudflare), and there's no EMAIL binding.")
    } else if ((settings.MAIL_PROVIDER ?? "").trim() !== "") {
      log("Sign-in email is off: MAIL_PROVIDER is cloudflare but there's no EMAIL send_email binding.")
    }
    return null
  }
  const from = mailFrom(settings.MAIL_FROM)
  if (from === null) {
    log(`Sign-in email is off: MAIL_FROM must be an address on ${MAIL_DOMAIN}.`)
    return null
  }
  // A bad MAIL_REPLY_TO doesn't stop sign-in: the email goes without a
  // Reply-To, and the log says why.
  const replyTo = mailReplyTo(settings.MAIL_REPLY_TO)
  if (replyTo === null && settings.MAIL_REPLY_TO !== undefined && settings.MAIL_REPLY_TO.trim() !== "") {
    log("Sign-in email has no Reply-To: MAIL_REPLY_TO must be one plain ASCII address.")
  }
  return provider === "brevo" ? brevoSender(apiKey, from, replyTo) : emailSender(settings.EMAIL!, from, replyTo)
}

// For logs: an error's message with the recipient and the token cut out, so
// a failed send never writes either to the Worker's logs.
// Case is ignored, as a mail service may echo the address as typed.
export const redact = (text: string, secrets: ReadonlyArray<string>): string =>
  secrets.filter((s) => s !== "").reduce(
    (out, secret) => out.replace(new RegExp(secret.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "[redacted]"),
    text
  )
