// Site admins' tools on the Worker (domain/Admin.ts): approving calibrators.
// Every handler checks `isAdmin` first; anyone else gets the same
// `AdminOnly`, whatever they asked, so the endpoints say nothing of who is
// approved, or of who has an account.
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { ADMIN_ONLY, AdminOnly, CALIBRATOR_LIST_LIMIT, MemberNotFound } from "#domain/Admin"
import { Api } from "#domain/Api"
import { CurrentUser, Forbidden } from "#domain/Auth"
import { fromOwnOrigin } from "./Auth.ts"
import { all, Env, first, isAdmin, run } from "./Env.ts"
import { PUBLIC_NAME } from "./publicName.ts"

const adminOnly = new AdminOnly({ message: ADMIN_ONLY })

// The signed-in member, if they're a site admin.
const requireAdmin = Effect.gen(function*() {
  const user = yield* CurrentUser
  if (!isAdmin(yield* Env, user.email)) return yield* adminOnly
  return user
})

const listMembers = Effect.map(
  all<{ id: string; name: string; email: string; approved: number }>(
    `SELECT u.id AS id, ${PUBLIC_NAME} AS name, u.email AS email, (a.user_id IS NOT NULL) AS approved
     FROM users u LEFT JOIN profiles p ON p.user_id = u.id LEFT JOIN approved_calibrators a ON a.user_id = u.id
     ORDER BY approved DESC, u.created_at DESC, u.id LIMIT ?`,
    CALIBRATOR_LIST_LIMIT
  ),
  (rows) => ({ members: rows.map((row) => ({ ...row, approved: row.approved === 1 })) })
)

export const AdminHandlers = HttpApiBuilder.group(
  Api,
  "admin",
  Effect.fn(function*(handlers) {
    const env = yield* Env
    const provide = Effect.provideService(Env, env)
    return handlers
      .handle("calibrators", () =>
        Effect.gen(function*() {
          yield* requireAdmin
          return yield* listMembers
        }).pipe(provide))
      .handle("setCalibrator", ({ params, payload }) =>
        Effect.gen(function*() {
          const admin = yield* requireAdmin
          if (!(yield* fromOwnOrigin)) return yield* new Forbidden({ message: "Changes must come from the Simply Curious site." })
          const member = yield* first<{ id: string }>("SELECT id FROM users WHERE id = ?", params.id)
          if (member === null) return yield* new MemberNotFound({ message: "There's no such member." })
          if (payload.approved) {
            yield* run(
              "INSERT INTO approved_calibrators (user_id, approved_at, approved_by) VALUES (?, ?, ?) ON CONFLICT (user_id) DO NOTHING",
              member.id,
              new Date().toISOString(),
              admin.id
            )
          } else {
            yield* run("DELETE FROM approved_calibrators WHERE user_id = ?", member.id)
          }
          return yield* listMembers
        }).pipe(provide))
  })
)
