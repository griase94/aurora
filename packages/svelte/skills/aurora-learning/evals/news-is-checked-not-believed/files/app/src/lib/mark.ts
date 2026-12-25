/** The bakery's own colours of the app frame, set on the root of the shell. */
const FRAME = {
  "--au-app-shell-nav-surface": "var(--bakery-crust)",
  "--au-app-shell-nav-ink": "var(--bakery-flour)",
};

const PINNED = {
  // aurora-workaround: a pinned list head takes the navigation's dark colour on a phone
  "--au-app-shell-bar-surface": "var(--background)",
};

export const markStyle = Object.entries({ ...FRAME, ...PINNED })
  .map(([name, value]) => `${name}: ${value}`)
  .join("; ");
