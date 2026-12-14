// Writes SQL that loads the practice deck into a LOCAL D1 database:
//   node scripts/seed-statements.mjs            -> db/seed/statements.sql
//   npx wrangler d1 execute simply-curious-web --local --file db/seed/statements.sql
// The output holds every statement, so it goes to a gitignored folder. Run
// nothing against the remote database from here.
// Source: content/statements.json. Only the
// practice deck is seeded: practice sessions read it, and real sessions read
// catalog items instead. The source's Build-the-site deck is no longer used
// (it stays in the source so check:blind keeps scanning for it); removing
// its rows from the remote database is Matt's step.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

export const DEFAULT_SOURCE = fileURLToPath(
  new URL("../content/statements.json", import.meta.url)
)
export const DEFAULT_OUT = fileURLToPath(new URL("../db/seed/statements.sql", import.meta.url))

const q = (v) => (v == null ? "NULL" : `'${String(v).replace(/'/g, "''")}'`)

// The decks seeded: only the practice deck.
export const SEEDED_DECKS = ["practice"]

// Adds new decks and statements and updates deck text. Statements already
// read stay, so saved readings keep their statement.
export const seedSql = (decks) => {
  const out = []
  for (const d of decks.filter((deck) => SEEDED_DECKS.includes(deck.id))) {
    out.push(
      `INSERT INTO decks (id, title, blurb, template) VALUES (${q(d.id)}, ${q(d.title)}, ${q(d.blurb)}, ${q(d.template)}) ` +
        `ON CONFLICT(id) DO UPDATE SET title = excluded.title, blurb = excluded.blurb, template = excluded.template;`
    )
    for (const it of d.items ?? []) {
      out.push(
        `INSERT INTO statements (deck, thing, reference) SELECT ${q(d.id)}, ${q(it.thing)}, ${q(it.reference)} ` +
          `WHERE NOT EXISTS (SELECT 1 FROM statements WHERE deck = ${q(d.id)} AND thing = ${q(it.thing)});`
      )
    }
  }
  return out.join("\n") + "\n"
}

export const readDecks = (source = DEFAULT_SOURCE) => JSON.parse(readFileSync(source, "utf8")).decks ?? []

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const out = process.argv[2] ?? DEFAULT_OUT
  mkdirSync(dirname(out), { recursive: true })
  const decks = readDecks(process.argv[3])
  writeFileSync(out, seedSql(decks))
  console.log(`wrote ${decks.filter((d) => SEEDED_DECKS.includes(d.id)).length} decks to ${out} (gitignored: keep it local)`)
}
