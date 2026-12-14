import { afterEach, describe, expect, it, vi } from "vitest"
import { emailSender, mailFrom, mailReplyTo, redact, signInEmail } from "./signInEmail.ts"
import { makeTestDb } from "./testing.ts"

const LINK = "https://iamsimplycurious.com/api/auth/verify?token=" + "ab".repeat(32)

describe("MAIL_FROM", () => {
  it("accepts a plain address on iamsimplycurious.com", () => {
    expect(mailFrom("hello@iamsimplycurious.com")).toBe("hello@iamsimplycurious.com")
    expect(mailFrom("  Sign-In@IAmSimplyCurious.com ")).toBe("sign-in@iamsimplycurious.com")
  })

  it("refuses other domains, subdomains, look-alikes and display names", () => {
    for (
      const value of [
        undefined,
        "",
        "hello@simplycurious.com",
        "hello@mail.iamsimplycurious.com",
        "hello@iamsimplycurious.com.evil.example",
        "hello@evil-iamsimplycurious.com",
        "Simply Curious <hello@iamsimplycurious.com>",
        "hello@iamsimplycurious.com, x@evil.example",
        ".hello@iamsimplycurious.com",
        "hello",
        "@iamsimplycurious.com"
      ]
    ) expect(mailFrom(value)).toBeNull()
  })
})

describe("MAIL_REPLY_TO", () => {
  it("accepts one plain ASCII address on any domain, trimmed and lowercased", () => {
    expect(mailReplyTo("matt@example.com")).toBe("matt@example.com")
    expect(mailReplyTo("  Matt.Smith+site@Mail.Example.co.uk ")).toBe("matt.smith+site@mail.example.co.uk")
  })

  it("is unset when missing or blank, and refuses display names, lists, header breaks and non-ASCII", () => {
    for (
      const value of [
        undefined,
        "",
        "   ",
        "Matt <matt@example.com>",
        "matt@example.com, x@evil.example",
        "matt@example.com\r\nBcc: x@evil.example",
        "matt@example.com\nx",
        "\"matt\"@example.com",
        "matt@localhost",
        "mätt@example.com",
        "matt@exämple.com",
        "matt",
        "@example.com"
      ]
    ) expect(mailReplyTo(value)).toBeNull()
  })
})

describe("the sign-in email", () => {
  const mail = signInEmail(LINK, 15)

  it("has a subject, and a plain-text body with the link, its expiry and an ignore line", () => {
    expect(mail.subject).toBe("Your Simply Curious sign-in link")
    expect(mail.text).toContain(`\n${LINK}\n`)
    expect(mail.text).toContain("It works once and expires in 15 minutes.")
    expect(mail.text).toContain("Didn't ask for this? You can ignore this email")
  })

  it("has an HTML body with the same, no images, no remote resources and no other URL", () => {
    expect(mail.html).toContain(`href="${LINK}"`)
    expect(mail.html).toContain("expires in 15 minutes")
    expect(mail.html).toContain("Didn&#39;t ask for this?")
    expect(mail.html).not.toMatch(/<img|<link|<script|url\(|@import/i)
    const urls = [...mail.html.matchAll(/https?:\/\/[^\s"<]+/g)].map((m) => m[0])
    expect(new Set(urls)).toEqual(new Set([LINK]))
  })

  it("escapes the link in the HTML", () => {
    const html = signInEmail(`https://x.example/"><script>&`, 15).html
    expect(html).not.toContain("<script>")
    expect(html).toContain("&quot;&gt;&lt;script&gt;&amp;")
  })
})

describe("the sender over a send_email binding", () => {
  it("sends the builder message, from MAIL_FROM as Simply Curious, with no Reply-To or extra headers", async () => {
    const calls: Array<unknown> = []
    const binding = { send: async (message: unknown) => (calls.push(message), { messageId: "m1" }) }
    await emailSender(binding as Pick<SendEmail, "send">, "hello@iamsimplycurious.com")
      .send({ to: "ada@example.com", ...signInEmail(LINK, 15) })
    expect(calls).toEqual([{
      from: { email: "hello@iamsimplycurious.com", name: "Simply Curious" },
      to: "ada@example.com",
      ...signInEmail(LINK, 15)
    }])
    expect(Object.keys(calls[0] as object)).not.toContain("replyTo")
  })

  it("adds MAIL_REPLY_TO as the builder's replyTo when it's set", async () => {
    const calls: Array<unknown> = []
    const binding = { send: async (message: unknown) => (calls.push(message), { messageId: "m1" }) }
    await emailSender(binding as Pick<SendEmail, "send">, "hello@iamsimplycurious.com", "matt@example.com")
      .send({ to: "ada@example.com", ...signInEmail(LINK, 15) })
    expect(calls).toEqual([{
      from: { email: "hello@iamsimplycurious.com", name: "Simply Curious" },
      to: "ada@example.com",
      replyTo: "matt@example.com",
      ...signInEmail(LINK, 15)
    }])
  })
})

describe("redact", () => {
  it("cuts out each secret, whatever its case", () => {
    expect(redact("bad recipient ADA@Example.com (token abc)", ["ada@example.com", "abc"]))
      .toBe("bad recipient [redacted] (token [redacted])")
  })
})

// The Worker entry, with fake Cloudflare bindings. It builds its handler once
// per isolate, so each case loads a fresh copy of the module.
describe("the Worker's mail binding", () => {
  afterEach(() => vi.resetModules())

  const load = async (bindings: Record<string, unknown>) => {
    const { default: worker } = await import("./worker.ts")
    const sent: Array<Record<string, unknown>> = []
    const env = {
      DB: makeTestDb(),
      ASSETS: { fetch: async () => new Response(null, { status: 404 }) },
      APP_ORIGIN: "https://iamsimplycurious.com",
      EMAIL: { send: async (message: Record<string, unknown>) => (sent.push(message), { messageId: "m" }) },
      ...bindings
    }
    const ask = (email: string) =>
      worker.fetch(
        new Request("https://iamsimplycurious.com/api/auth/request", {
          method: "POST",
          headers: { "content-type": "application/json", origin: "https://iamsimplycurious.com" },
          body: JSON.stringify({ email })
        }),
        env as never
      )
    return { sent, ask }
  }

  it("emails a well-formed message from MAIL_FROM and returns no link", async () => {
    const w = await load({ MAIL_FROM: "hello@iamsimplycurious.com" })
    const res = await w.ask("ada@example.com")
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ sent: true, testLink: null })
    expect(w.sent).toHaveLength(1)
    const message = w.sent[0]!
    expect(Object.keys(message).sort()).toEqual(["from", "html", "subject", "text", "to"])
    expect(message.from).toEqual({ email: "hello@iamsimplycurious.com", name: "Simply Curious" })
    expect(message.to).toBe("ada@example.com")
    expect(message.subject).toBe("Your Simply Curious sign-in link")
    expect(String(message.text)).toMatch(/https:\/\/iamsimplycurious\.com\/api\/auth\/verify\?token=[a-f0-9]{64}/)
    expect(String(message.html)).toMatch(/href="https:\/\/iamsimplycurious\.com\/api\/auth\/verify\?token=[a-f0-9]{64}"/)
  })

  it("sets Reply-To from MAIL_REPLY_TO", async () => {
    const w = await load({ MAIL_FROM: "hello@iamsimplycurious.com", MAIL_REPLY_TO: " Matt@Example.com " })
    expect((await w.ask("ada@example.com")).status).toBe(200)
    expect(Object.keys(w.sent[0]!).sort()).toEqual(["from", "html", "replyTo", "subject", "text", "to"])
    expect(w.sent[0]!.replyTo).toBe("matt@example.com")
  })

  it("still sends, with no Reply-To, when MAIL_REPLY_TO isn't one plain address, and logs why", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    const w = await load({ MAIL_FROM: "hello@iamsimplycurious.com", MAIL_REPLY_TO: "Matt <matt@example.com>" })
    expect((await w.ask("ada@example.com")).status).toBe(200)
    expect(Object.keys(w.sent[0]!)).not.toContain("replyTo")
    expect(error).toHaveBeenCalledWith(expect.stringContaining("MAIL_REPLY_TO"))
    error.mockRestore()
  })

  for (const MAIL_FROM of [undefined, "hello@simplycurious.com"]) {
    it(`sends nothing and says sign-in isn't available with MAIL_FROM ${MAIL_FROM ?? "unset"}`, async () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {})
      const w = await load(MAIL_FROM === undefined ? {} : { MAIL_FROM })
      const res = await w.ask("ada@example.com")
      expect(res.status).toBe(503)
      const body = await res.text()
      expect(body).toContain("Email sign-in isn't available yet.")
      expect(body).not.toContain("token")
      expect(w.sent).toHaveLength(0)
      error.mockRestore()
    })
  }

  it("builds links from APP_ORIGIN's origin, ignoring a trailing slash or path", async () => {
    const w = await load({ MAIL_FROM: "hello@iamsimplycurious.com", APP_ORIGIN: " https://iamsimplycurious.com/app/ " })
    expect((await w.ask("ada@example.com")).status).toBe(200)
    expect(String(w.sent[0]!.text)).toMatch(/\nhttps:\/\/iamsimplycurious\.com\/api\/auth\/verify\?token=[a-f0-9]{64}\n/)
  })

  for (const APP_ORIGIN of ["http://iamsimplycurious.com", "iamsimplycurious.com", "javascript:alert(1)", "http://localhost.evil.example"]) {
    it(`refuses to build links from APP_ORIGIN ${APP_ORIGIN}`, async () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {})
      const w = await load({ MAIL_FROM: "hello@iamsimplycurious.com", APP_ORIGIN })
      expect((await w.ask("ada@example.com")).status).toBe(503)
      expect(w.sent).toHaveLength(0)
      error.mockRestore()
    })
  }

  it("never returns a link without a mail binding, even with AUTH_TEST_LINKS on a public origin", async () => {
    const w = await load({ EMAIL: undefined, AUTH_TEST_LINKS: "1" })
    const res = await w.ask("ada@example.com")
    expect(res.status).toBe(503)
    expect(await res.text()).not.toContain("verify")
  })
})
