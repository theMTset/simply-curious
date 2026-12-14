// The sign-in email (phase 5b step 13) and the sender built from the
// Cloudflare `send_email` binding. Nothing here sends until Matt sets up
// iamsimplycurious.com for Email Sending and adds the binding and MAIL_FROM
// (see wrangler.jsonc and web/AGENTS.md, "Sign-in email").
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
<body style="margin:0;padding:24px;background:#fbf9f4;color:#1f1b2e;font:16px/1.6 system-ui,-apple-system,'Segoe UI',sans-serif">
<p style="margin:0 0 16px">Sign in to Simply Curious:</p>
<p style="margin:0 0 24px"><a href="${href}" style="display:inline-block;background:#8a6a1f;color:#ffffff;text-decoration:none;font-weight:600;border-radius:999px;padding:12px 28px">Sign in</a></p>
<p style="margin:0 0 16px;font-size:14px;color:#555">Or paste this link into your browser:<br><a href="${href}" style="color:#6b5216;word-break:break-all">${href}</a></p>
<p style="margin:0 0 8px;font-size:14px;color:#555">${escapeHtml(expiry)}</p>
<p style="margin:0;font-size:14px;color:#555">${escapeHtml(ignore)}</p>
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

// For logs: an error's message with the recipient and the token cut out, so
// a failed send never writes either to the Worker's logs.
// Case is ignored, as a mail service may echo the address as typed.
export const redact = (text: string, secrets: ReadonlyArray<string>): string =>
  secrets.filter((s) => s !== "").reduce(
    (out, secret) => out.replace(new RegExp(secret.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "[redacted]"),
    text
  )
