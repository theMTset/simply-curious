// Random tokens and their hashes. Only the SHA-256 of a link or session
// token is stored, so a leaked database can't be used to sign in.
export const randomHex = (bytes: number): string =>
  [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("")

export const sha256 = async (text: string): Promise<string> => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("")
}

// A plain ASCII address: dot-atoms before the @ (no quotes, spaces, control
// characters, angle brackets, commas or other characters that mean something
// in a mail header) and DNS labels after it, ending in a letter TLD or an
// xn-- one. It goes into the email's To field, so anything the mail service
// might read as a second recipient or a new header line is refused here.
// Addresses with non-ASCII characters are refused too, for now.
const LOCAL = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/i
const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i
const TLD = /^(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/i

export const isEmail = (email: string): boolean => {
  if (email.length > 254) return false
  const at = email.lastIndexOf("@")
  if (at < 1) return false
  const local = email.slice(0, at)
  const labels = email.slice(at + 1).split(".")
  return local.length <= 64 && LOCAL.test(local) && labels.length >= 2 &&
    labels.every((label) => LABEL.test(label)) && TLD.test(labels.at(-1)!)
}

// A token in a link is hex. Keep only hex when echoing it into a page.
export const cleanToken = (token: string): string => token.replace(/[^a-f0-9]/g, "")
