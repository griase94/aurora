const HAIRLINE = /^(shadow(?:-[\w[\]-]+)?|border-[bt](?:-[\w[\]-]+)?)$/;
/** A full-cover layer (a scrim, an overlay) or an inert one is not a pinned region. */
const NOT_A_REGION = /^(inset-0|pointer-events-none)$/;

/** @type {import("../screen-rules.mjs").ScreenRule} */
export default {
  id: "pin-shadow",
  level: "review",
  files: "any",
  finds:
    "a sticky or fixed element with a shadow or a hairline (`shadow-…`, `border-b`, `border-t`)",
  todo: "a pinned region fades content out instead of a line; keep it only on a modal or a toast",
  from: "references/pinned-regions.md",
  examples: {
    bad: [
      '<div class="sticky top-0 border-b bg-card">x</div>',
      '<div class="fixed bottom-4 bg-card shadow-lg">x</div>',
    ],
    good: [
      '<div class="sticky top-0 bg-card">x</div>',
      '<div class="border-b bg-card shadow-lg">x</div>',
    ],
  },
  check: (file) =>
    file
      .tags()
      .filter(
        ({ classes }) =>
          classes.some((c) => c === "sticky" || c === "fixed") &&
          !classes.some((c) => NOT_A_REGION.test(c)) &&
          classes.some((c) => HAIRLINE.test(c)),
      )
      .map(({ index }) => ({ index })),
};
