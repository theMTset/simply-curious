export type Theme = "light" | "dark"

// Flip to the other theme. `current` is the theme in effect now, whether it
// was chosen or came from the system setting.
export const nextTheme = (current: Theme): Theme => (current === "dark" ? "light" : "dark")

export const parseTheme = (value: string | null | undefined): Theme | null =>
  value === "light" || value === "dark" ? value : null
