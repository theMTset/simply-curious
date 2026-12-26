// The recording page's colours: the site's dark theme (styles.css,
// `:root[data-theme="dark"]`), whatever theme the visitor has chosen, so the
// take always looks the same: the dark background, Qian in gold and Kun in
// the dark theme's green (`--strong`), as Matt's brief asks ("dark
// background, gold and green lines"). videoLook.test.ts checks these against
// styles.css.
export const VIDEO_LOOK = {
  // --bg
  background: "#0f1115",
  // --gold
  qian: "#c9a84c",
  // --strong
  kun: "#5bc4a0",
  // --text-primary, for the title
  title: "#ebe7df"
} as const
