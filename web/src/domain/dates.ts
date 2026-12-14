// A day as a reader sees it, in their own time zone: "Dec 11, 2026".
export const formatDay = (iso: string): string =>
  new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
