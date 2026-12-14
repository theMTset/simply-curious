// The site menu. Pure data, so the header and tests share one list.
export interface NavItem {
  readonly tag: string
  readonly label: string
}

export const primaryNav: ReadonlyArray<NavItem> = [
  { tag: "Archive", label: "Archive" },
  { tag: "Practice", label: "Practice" },
  { tag: "Sessions", label: "Calibrate" },
  { tag: "Conversations", label: "Conversations" },
  { tag: "Events", label: "Events" },
  { tag: "CommonGround", label: "Common Ground" },
  { tag: "IChing", label: "I Ching" },
  { tag: "Mobius", label: "Möbius" }
]
