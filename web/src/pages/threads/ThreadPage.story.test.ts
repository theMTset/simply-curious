import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlCommand } from "effect/ui/html"
import { Story } from "effect/ui/testing"
import { ProposeStatement, RemoveMember, SetMemberRole } from "#threads/queries/Threads"
import { ThreadMessage, ThreadPageNoDeps } from "./ThreadPage.ts"

describe("ThreadPage", () => {
  it.effect("checks a proposal before sending it, then sends the statement and threshold", () =>
    Effect.gen(function*() {
      const s = (yield* Story.make(ThreadPageNoDeps, { id: "t1" })).keepPending("thread")
      assert.strictEqual(s.model.threshold, 3)
      s.send(ThreadMessage.SubmittedProposal())
      assert.deepStrictEqual(s.model.proposing, { _tag: "Failed", reason: "Write a statement of at least 3 characters." })
      s.send(ThreadMessage.UpdatedProposal({ statement: "Rest is practice too." }))
        .send(ThreadMessage.ChangedThreshold({ threshold: "40" }))
        .send(ThreadMessage.SubmittedProposal())
      assert.deepStrictEqual(s.model.proposing, { _tag: "Failed", reason: "Choose from 1 to 25 readings." })
      s.send(ThreadMessage.ChangedThreshold({ threshold: "" }))
      assert.strictEqual(s.model.threshold, 40)
      s.send(ThreadMessage.ChangedThreshold({ threshold: "2" }))
        .send(ThreadMessage.SubmittedProposal())
      assert.strictEqual(s.model.proposing._tag, "Sending")
      assert.deepStrictEqual(s.pending[0]!.command.args, { params: { id: "t1" }, payload: { statement: "Rest is practice too.", threshold: 2 } })
      s.resolve(ProposeStatement, { id: "p1" })
      assert.deepStrictEqual(s.model.proposing, { _tag: "Posted" })
      assert.strictEqual(s.model.proposal, "")
    }))

  it.effect("removes a member only once confirmed, and runs one action at a time", () =>
    Effect.gen(function*() {
      const s = (yield* Story.make(ThreadPageNoDeps, { id: "t1" })).keepPending("thread")
      // Asking moves focus to the question; keeping returns it.
      s.send(ThreadMessage.ClickedRemoveMember({ member: "m1" })).expectExact(HtmlCommand.Focus)
      assert.strictEqual(s.model.removing, "m1")
      s.resolve(HtmlCommand.Focus, { found: true })
      s.send(ThreadMessage.ClickedKeepMember({ member: "m1" })).expectExact(HtmlCommand.Focus)
      assert.strictEqual(s.model.removing, null)
      s.resolve(HtmlCommand.Focus, { found: true })
      s.send(ThreadMessage.ClickedRemoveMember({ member: "m1" })).resolve(HtmlCommand.Focus, { found: true })
        .send(ThreadMessage.ConfirmedRemoveMember({ member: "m1" }))
      assert.deepStrictEqual(s.model.action, { _tag: "Sending" })
      assert.deepStrictEqual(s.pending[0]!.command.args, { params: { id: "t1" }, payload: { member: "m1" } })
      // Another action waits until this one is done.
      s.keepPending(RemoveMember).send(ThreadMessage.ClickedJoin())
      assert.strictEqual(s.pending.length, 1)
      s.resolve(RemoveMember, {})
      assert.deepStrictEqual(s.model.action, { _tag: "Done", message: "Removed from the conversation." })
      assert.strictEqual(s.model.removing, null)
    }))

  it.effect("changes a role only once the picked role is confirmed", () =>
    Effect.gen(function*() {
      const s = (yield* Story.make(ThreadPageNoDeps, { id: "t1" })).keepPending("thread")
      s.send(ThreadMessage.PickedMemberRole({ member: "m1", role: "admin" }))
      assert.deepStrictEqual(s.model.roleDraft, { member: "m1", role: "admin" })
      assert.strictEqual(s.pending.length, 0)
      s.send(ThreadMessage.PickedMemberRole({ member: "m1", role: "boss" }))
      assert.deepStrictEqual(s.model.roleDraft, { member: "m1", role: "admin" })
      s.send(ThreadMessage.ChangedMemberRole({ member: "m1", role: "admin" }))
      assert.strictEqual(s.model.roleDraft, null)
      assert.deepStrictEqual(s.pending[0]!.command.args, { params: { id: "t1" }, payload: { member: "m1", role: "admin" } })
      s.resolve(SetMemberRole, {})
      assert.deepStrictEqual(s.model.action, { _tag: "Done", message: "Role changed to admin." })
    }))
})
