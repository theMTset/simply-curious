// A member's public name, as a SQL expression on their profile `p` (joined
// with LEFT JOIN, so no profile reads as no name): their username if they
// show it, else their first name if they show that, else "A member"
// (phase 5b step 12: each member chooses which fields others see). Threads,
// replies, proposals, members' lists, events ("Added by") and public
// readings all show it; never read p.username or p.first_name for someone
// else directly.
export const PUBLIC_NAME = `COALESCE(
  CASE WHEN p.show_username = 1 THEN NULLIF(p.username, '') END,
  CASE WHEN p.show_first_name = 1 THEN NULLIF(p.first_name, '') END,
  'A member')`

// The username others may link to (a public profile at /profiles/:username),
// or NULL when the member hides it or has none.
export const PUBLIC_USERNAME = `CASE WHEN p.show_username = 1 THEN NULLIF(p.username, '') END`
