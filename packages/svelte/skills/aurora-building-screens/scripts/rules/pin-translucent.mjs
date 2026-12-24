/** Class tokens that make a region translucent, blurred or see-through. */
const TRANSLUCENT =
  /^(backdrop-blur(?:-[\w[\]-]+)?|bg-[\w-]+(?:\[[^\]]*\])?\/(?:\d+|\[[^\]]*\])|bg-transparent)$/;
/** A full-cover layer (a scrim, an overlay) or an inert one is not a pinned region. */
const NOT_A_REGION = /^(inset-0|pointer-events-none)$/;
const PINNED = /position\s*:\s*(sticky|fixed)/;
const COVER = /(?:^|[\s;])inset\s*:\s*0(?:px)?\s*(?:;|$)/;
const SEE_THROUGH =
  /backdrop-filter\s*:\s*(?!none)|background(?:-color)?\s*:[^;]*(?:rgba\([^)]*,\s*0?\.\d+\)|\/\s*(?:0?\.\d+|\d{1,2}%)\s*\)|\btransparent\b)/;

/** @type {import("../screen-rules.mjs").ScreenRule} */
export default {
  id: "pin-translucent",
  level: "error",
  files: "any",
  finds:
    "a sticky or fixed element that is translucent or blurred: `backdrop-blur`, an alpha colour (`bg-…/80`), `bg-transparent`, or the same in CSS",
  todo: "paint a surface token (`bg-background`, `bg-card`)",
  from: "references/pinned-regions.md",
  examples: {
    bad: [
      '<div class="sticky top-0 bg-background/80 backdrop-blur">x</div>',
      '<nav class="fixed bottom-0 bg-transparent">x</nav>',
      '<div class={cn("sticky top-0", "bg-card/90")}>x</div>',
      {
        path: "a.css",
        text: ".bar { position: fixed; background: rgba(0, 0, 0, 0.5); }",
      },
      // its own declarations count beside a nested rule
      {
        path: "a.css",
        text: ".bar { position: sticky; background: transparent; &:hover { color: inherit; } }",
      },
    ],
    good: [
      '<div class="sticky top-0 bg-card">x</div>',
      '<div class="fixed inset-0 bg-black/40">x</div>',
      '<div class="sticky top-0 bg-card hover:bg-muted/50">x</div>',
      {
        path: "a.css",
        text: ".bar { position: sticky; background: var(--au-surface); }",
      },
      {
        path: "a.css",
        text: ".bar { position: sticky; .scrim { background: transparent; } top: 0; }",
      },
      {
        path: "a.css",
        text: ".scrim { position: fixed; inset: 0; background: rgb(0 0 0 / 0.5); }",
      },
    ],
  },
  check(file) {
    const tags = file
      .tags()
      .filter(
        ({ classes }) =>
          classes.some((c) => c === "sticky" || c === "fixed") &&
          !classes.some((c) => NOT_A_REGION.test(c)) &&
          classes.some((c) => TRANSLUCENT.test(c)),
      );
    const blocks = file.styles.filter(
      ({ body }) =>
        PINNED.test(body) && SEE_THROUGH.test(body) && !COVER.test(body),
    );
    return [...tags, ...blocks].map(({ index }) => ({ index }));
  },
};
