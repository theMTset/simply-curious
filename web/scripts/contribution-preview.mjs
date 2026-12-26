// Run from web/ with Node 24 after npm ci. Disposable, loopback-only preview.
// Uses the app's real API and in-memory test database. No external GitHub calls.
import { createServer } from "vite"
import { makeTestApi } from "../src/server/testing.ts"
import { repo } from "../src/domain/Contributions.ts"

const origin = "http://127.0.0.1:5194"
const api = await makeTestApi({ origin, statements: true, contributionDemo: true })
const cookie = await api.signIn("preview@example.com")
const original = globalThis.fetch
globalThis.fetch = async (url, init) => {
  const prefix = "https://api.github.com/repos/" + repo + "/pulls/"
  if (!String(url).startsWith(prefix)) return original(url, init)
  const number = Number(String(url).slice(prefix.length))
  if (![101,102,103,201,202,203].includes(number)) return new Response(null, { status: 404 })
  return Response.json({ number, base: { repo: { full_name: repo }, ref: "effect-ui-port" },
    head: { sha: String(number % 10).repeat(40) }, state: number % 10 === 1 ? "open" : "closed", merged: false })
}
const { pull } = await import("../src/domain/Contributions.ts")
const base = "/api/contributions"
const seed = async (kind, title, description, checks) => {
  const response = await api.send("POST", base, { kind, title, description, checks, submission: crypto.randomUUID() }, { cookie })
  if (!response.ok) throw Error(await response.text())
  return (await response.json()).id
}
const bug = await seed("bug", "Keep my place when I return to the archive",
  "After opening an article and going back, I lose my place in a long list.",
  "Scroll to the tenth result, open it and go back. The same result should still be in view.")
await seed("idea", "Save a question for later", "I’d like to return to a question after reading more.",
  "Save a question, reload and open it from a saved list.")
for (const n of [201,202,203]) {
  const res = await api.send("POST", base + "/" + bug + "/attempts", { url: pull(n) }, { cookie })
  if (!res.ok) throw Error(await res.text())
}
await api.db.prepare("UPDATE contribution_revisions SET decision='Hold', tests='Pending' WHERE number=202").run()
await api.db.prepare("UPDATE contribution_revisions SET decision='Approved', tests='Passed', released='No', advisory='Yes' WHERE number=203").run()
const server = await createServer({
  server: { host: "127.0.0.1", port: 5194, strictPort: true },
  plugins: [{
    name: "local-board",
    configureServer(vite) {
      vite.middlewares.use(async (req, res, next) => {
        if (req.headers.host !== "127.0.0.1:5194") { res.writeHead(403).end(); return }
        if (!req.url.startsWith("/api/")) {
          if (req.url === "/") res.setHeader("Set-Cookie", cookie + "; Path=/; HttpOnly; SameSite=Strict")
          return next()
        }
        const headers = new Headers()
        for (const key of ["cookie", "origin", "content-type"]) if (req.headers[key]) headers.set(key, req.headers[key])
        const chunks = []
        for await (const chunk of req) chunks.push(chunk)
        const response = await api.call(req.url, { method: req.method, headers, body: chunks.length ? Buffer.concat(chunks) : undefined })
        res.writeHead(response.status, Object.fromEntries(response.headers))
        res.end(Buffer.from(await response.arrayBuffer()))
      })
    }
  }]
})
await server.listen()
console.log("Local sample board · " + origin + "/#contribute")
