// CRAP (change risk) per function in web/src, a grading tool (AGENTS.md,
// "Grading tools"). Run `npm run test:coverage` first, then
// `npm run complexity`.
//
// Complexity: cyclomatic, counted on the TypeScript compiler's own syntax
// tree (the installed `typescript` package's API; no other parser). Each
// function starts at 1 and adds 1 for every if, ?:, for, for-in, for-of,
// while, do, non-default case, catch, &&, ||, ?? and &&=, ||=, ??=. A nested
// function (a callback, an Effect.gen body) is its own function and doesn't
// add to its parent. Optional chaining and default parameters don't count.
//
// Coverage: the statements of coverage/coverage-final.json (v8, AST-aware)
// that start inside the function but outside its nested functions, covered
// ÷ total. A function with no statements of its own takes the coverage of
// its whole span; a file the coverage run never saw counts as 0.
//
// CRAP = c² × (1 − cov)³ + c. Prints the worst 25, the count above 30 and
// line/branch coverage per top-level src folder, and writes
// coverage/crap.json. Exit code is 0 whatever the scores (no gate yet).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { SyntaxKind } from "typescript/unstable/ast"
import { API } from "typescript/unstable/sync"

const WEB = resolve(dirname(fileURLToPath(import.meta.url)), "../..")
const SRC = resolve(WEB, "src")
const COVERAGE = resolve(WEB, "coverage/coverage-final.json")
const SUMMARY = resolve(WEB, "coverage/coverage-summary.json")
const OUT = resolve(WEB, "coverage/crap.json")
const THRESHOLD = 30
const SHOW = 25

const isSourceFile = (file) =>
  file.startsWith(SRC + "/") &&
  file.endsWith(".ts") &&
  !file.endsWith(".d.ts") &&
  !/\.test\.ts$/.test(file) &&
  !file.startsWith(resolve(SRC, "testing") + "/") &&
  file !== resolve(SRC, "server/testing.ts")

const FUNCTION_KINDS = new Set([
  SyntaxKind.FunctionDeclaration,
  SyntaxKind.FunctionExpression,
  SyntaxKind.ArrowFunction,
  SyntaxKind.MethodDeclaration,
  SyntaxKind.Constructor,
  SyntaxKind.GetAccessor,
  SyntaxKind.SetAccessor
])

const DECISION_KINDS = new Set([
  SyntaxKind.IfStatement,
  SyntaxKind.ConditionalExpression,
  SyntaxKind.ForStatement,
  SyntaxKind.ForInStatement,
  SyntaxKind.ForOfStatement,
  SyntaxKind.WhileStatement,
  SyntaxKind.DoStatement,
  SyntaxKind.CaseClause,
  SyntaxKind.CatchClause
])

const LOGICAL_OPERATORS = new Set([
  SyntaxKind.AmpersandAmpersandToken,
  SyntaxKind.BarBarToken,
  SyntaxKind.QuestionQuestionToken,
  SyntaxKind.AmpersandAmpersandEqualsToken,
  SyntaxKind.BarBarEqualsToken,
  SyntaxKind.QuestionQuestionEqualsToken
])

const short = (text, max = 40) => {
  const one = text.replace(/\s+/g, " ").trim()
  return one.length > max ? one.slice(0, max - 1) + "…" : one
}

// A readable name: the function's own, else what it is assigned to, else
// the call it is passed to.
const nameOf = (node, sf) => {
  if (node.name !== undefined) return node.name.getText(sf)
  if (node.kind === SyntaxKind.Constructor) return "constructor"
  const parent = node.parent
  switch (parent?.kind) {
    case SyntaxKind.VariableDeclaration:
    case SyntaxKind.PropertyAssignment:
    case SyntaxKind.PropertyDeclaration:
      return parent.name.getText(sf)
    case SyntaxKind.CallExpression: {
      const firstArg = parent.arguments?.[0]
      const label = firstArg !== undefined && firstArg !== node && firstArg.kind === SyntaxKind.StringLiteral
        ? `(${firstArg.getText(sf)}, …)`
        : "(…)"
      // `a.b.handle("x", fn)` reads as `handle("x", …) callback`.
      const callee = parent.expression.kind === SyntaxKind.PropertyAccessExpression
        ? (parent.expression.expression.kind === SyntaxKind.Identifier ? parent.expression.getText(sf) : parent.expression.name.getText(sf))
        : short(parent.expression.getText(sf), 30)
      return `${callee}${label} callback`
    }
    default:
      return "<anonymous>"
  }
}

// Functions of one file, each with its complexity, span and nested spans.
const functionsOf = (sf) => {
  const found = []
  const visit = (node, owner) => {
    let current = owner
    if (FUNCTION_KINDS.has(node.kind) && node.body !== undefined) {
      const fn = {
        name: nameOf(node, sf),
        parent: owner,
        start: node.getStart(sf),
        end: node.getEnd(),
        complexity: 1,
        nested: []
      }
      owner?.nested.push([fn.start, fn.end])
      found.push(fn)
      current = fn
    } else if (current !== undefined) {
      if (DECISION_KINDS.has(node.kind)) current.complexity++
      else if (node.kind === SyntaxKind.BinaryExpression && LOGICAL_OPERATORS.has(node.operatorToken.kind)) current.complexity++
    }
    node.forEachChild((child) => visit(child, current))
  }
  visit(sf, undefined)
  return found
}

const lineStarts = (text) => {
  const starts = [0]
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) starts.push(i + 1)
  return starts
}

const lineOf = (starts, offset) => {
  let lo = 0
  let hi = starts.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (starts[mid] <= offset) lo = mid
    else hi = mid - 1
  }
  return lo + 1
}

const coverageOf = (fn, statements) => {
  const inSpan = statements.filter((s) => s.offset >= fn.start && s.offset < fn.end)
  const own = inSpan.filter((s) => !fn.nested.some(([a, b]) => s.offset >= a && s.offset < b))
  const pool = own.length > 0 ? own : inSpan
  if (pool.length === 0) return null
  return pool.filter((s) => s.hits > 0).length / pool.length
}

const fullName = (fn) => (fn.parent === undefined ? fn.name : `${fullName(fn.parent)} › ${fn.name}`)

if (!existsSync(COVERAGE)) {
  console.error("No coverage/coverage-final.json: run `npm run test:coverage` first.")
  process.exit(1)
}
const coverage = JSON.parse(readFileSync(COVERAGE, "utf8"))

const api = new API({ cwd: WEB })
const rows = []
try {
  const snapshot = api.updateSnapshot({ openProject: resolve(WEB, "tsconfig.json") })
  const project = snapshot.getProjects()[0]
  const files = project.program.getSourceFileNames().filter(isSourceFile).sort()
  for (const file of files) {
    const sf = project.program.getSourceFile(file)
    if (sf === undefined) continue
    const starts = lineStarts(sf.text)
    const fileCoverage = coverage[file]
    const statements = fileCoverage === undefined
      ? []
      : Object.entries(fileCoverage.statementMap).map(([id, { start }]) => ({
          offset: (starts[start.line - 1] ?? 0) + start.column,
          hits: fileCoverage.s[id] ?? 0
        }))
    for (const fn of functionsOf(sf)) {
      const measured = fileCoverage === undefined ? 0 : coverageOf(fn, statements)
      const cov = measured ?? 1
      const c = fn.complexity
      rows.push({
        file: relative(WEB, file),
        line: lineOf(starts, fn.start),
        name: fullName(fn),
        complexity: c,
        coverage: Math.round(cov * 1000) / 1000,
        crap: Math.round((c * c * (1 - cov) ** 3 + c) * 100) / 100
      })
    }
  }
} finally {
  api.close()
}

rows.sort((a, b) => b.crap - a.crap || b.complexity - a.complexity)
const above = rows.filter((r) => r.crap > THRESHOLD)

// Line and branch coverage per top-level src folder (files directly in src
// count as "src/").
const folders = {}
if (existsSync(SUMMARY)) {
  const summary = JSON.parse(readFileSync(SUMMARY, "utf8"))
  for (const [file, s] of Object.entries(summary)) {
    if (file === "total") continue
    const rel = relative(SRC, file).split("/")
    const key = rel.length > 1 ? `src/${rel[0]}` : "src/"
    const f = (folders[key] ??= { lines: [0, 0], branches: [0, 0] })
    f.lines[0] += s.lines.covered
    f.lines[1] += s.lines.total
    f.branches[0] += s.branches.covered
    f.branches[1] += s.branches.total
  }
}
const pct = ([covered, total]) => (total === 0 ? 100 : Math.round((covered / total) * 1000) / 10)

mkdirSync(dirname(OUT), { recursive: true })
writeFileSync(
  OUT,
  JSON.stringify(
    {
      threshold: THRESHOLD,
      functions: rows.length,
      aboveThreshold: above.length,
      folders: Object.fromEntries(
        Object.entries(folders).sort().map(([k, v]) => [k, { lines: pct(v.lines), branches: pct(v.branches) }])
      ),
      rows
    },
    null,
    2
  ) + "\n"
)

const pad = (s, n) => String(s).padStart(n)
console.log(`CRAP: ${rows.length} functions, ${above.length} above ${THRESHOLD}. Worst ${SHOW}:`)
console.log(`${pad("CRAP", 8)} ${pad("cc", 3)} ${pad("cov", 5)}  function (file:line)`)
for (const r of rows.slice(0, SHOW)) {
  console.log(`${pad(r.crap.toFixed(1), 8)} ${pad(r.complexity, 3)} ${pad(Math.round(r.coverage * 100) + "%", 5)}  ${r.name} (${r.file}:${r.line})`)
}
if (Object.keys(folders).length > 0) {
  console.log("\nCoverage by folder (lines / branches):")
  for (const [k, v] of Object.entries(folders).sort()) {
    console.log(`  ${k.padEnd(22)} ${pad(pct(v.lines) + "%", 6)} / ${pad(pct(v.branches) + "%", 6)}`)
  }
}
console.log(`\nWrote ${relative(WEB, OUT)}`)
