import { DatabaseSync } from "node:sqlite"
import { describe, expect, it } from "vitest"
import { PUBLIC_NAME, PUBLIC_USERNAME } from "./publicName.ts"
import { schemaSteps } from "./testing.ts"

// Step 12: each member chooses which fields others see. The public name is
// the shown username, else the shown first name, else "A member".
describe("a member's public name", () => {
  const db = new DatabaseSync(":memory:")
  for (const step of schemaSteps()) db.exec(step.sql)
  db.exec(`INSERT INTO users (id, email, created_at) VALUES
      ('both', 'b@x', ''), ('noname', 'n@x', ''), ('first', 'f@x', ''), ('hideuser', 'h@x', ''), ('hideall', 'a@x', ''),
      ('hidefirst', 'hf@x', ''), ('noprofile', 'np@x', ''), ('defaults', 'd@x', '');
    INSERT INTO profiles (user_id, first_name, username, show_first_name, show_username, updated_at) VALUES
      ('both', 'Ada', 'ada_l', 1, 1, ''),
      ('noname', '', NULL, 1, 1, ''),
      ('first', 'Bo', NULL, 1, 1, ''),
      ('hideuser', 'Cy', 'cy_c', 1, 0, ''),
      ('hideall', 'Di', 'di_d', 0, 0, ''),
      ('hidefirst', 'Ed', NULL, 0, 1, '');
    INSERT INTO profiles (user_id, first_name, username, updated_at) VALUES ('defaults', 'Fay', 'fay_f', '');`)
  const nameOf = (id: string) =>
    db.prepare(`SELECT ${PUBLIC_NAME} AS name, ${PUBLIC_USERNAME} AS username FROM users u LEFT JOIN profiles p ON p.user_id = u.id WHERE u.id = ?`)
      .get(id)

  it("is the username when shown, else the first name when shown, else \"A member\"", () => {
    expect(nameOf("both")).toEqual({ name: "ada_l", username: "ada_l" })
    expect(nameOf("first")).toEqual({ name: "Bo", username: null })
    expect(nameOf("hideuser")).toEqual({ name: "Cy", username: null })
    expect(nameOf("hideall")).toEqual({ name: "A member", username: null })
    expect(nameOf("hidefirst")).toEqual({ name: "A member", username: null })
    expect(nameOf("noname")).toEqual({ name: "A member", username: null })
    expect(nameOf("noprofile")).toEqual({ name: "A member", username: null })
  })

  it("shows both names by default, as before step 12", () => {
    expect(nameOf("defaults")).toEqual({ name: "fay_f", username: "fay_f" })
  })
})
