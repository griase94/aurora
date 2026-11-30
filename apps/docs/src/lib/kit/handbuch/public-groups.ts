/**
 * The chooser groups a public Handbook lists: what a reader can open and
 * import, the Handbook's own families. The app's product parts and the
 * undocumented rest are the maintainer's view. One rule for
 * the chooser block and for the build that decides which rows ship at all
 * (`.storybook/public-elide.ts`).
 */
export const PUBLIC_CHOOSE_GROUP = /^(Components\/|Patterns$|Foundations$)/;
