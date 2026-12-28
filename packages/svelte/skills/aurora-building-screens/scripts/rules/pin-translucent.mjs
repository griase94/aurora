/** Class tokens that make a region translucent, blurred or see-through. */
const TRANSLUCENT =
  /^(backdrop-blur(?:-[\w[\]-]+)?|bg-[\w-]+(?:\[[^\]]*\])?\/(?:\d+|\[[^\]]*\])|bg-transparent)$/;
/** A full-cover layer (a scrim, an overlay) or an inert one is not a pinned region. */
const NOT_A_REGION = /^(inset-0|pointer-events-none)$/;
const PINNED = /position\s*:\s*(sticky|fixed)/;
/** Whether one of these properties is 0 in a style block. */
const isZero = (/** @type {string} */ body, /** @type {string[]} */ ...names) =>
  new RegExp(
    `(?:^|[\\s;])(?:${names.join("|")})\\s*:(?:\\s*0(?:px|rem)?(?![\\w.%]))+\\s*(?:!important\\s*)?(?:;|$)`,
  ).test(body);
/** The same in CSS: it covers everything, or takes no press. */
const covers = (/** @type {string} */ body) =>
  /(?:^|[\s;])pointer-events\s*:\s*none/.test(body) ||
  isZero(body, "inset") ||
  (isZero(body, "top", "inset-block", "inset-block-start") &&
    isZero(body, "bottom", "inset-block", "inset-block-end") &&
    isZero(body, "left", "inset-inline", "inset-inline-start") &&
    isZero(body, "right", "inset-inline", "inset-inline-end"));
const SEE_THROUGH =
  /backdrop-filter\s*:(?!\s*(?:none|initial|unset)\b)|background(?:-color)?\s*:[^;]*(?:rgba\([^)]*,\s*0?\.\d+\)|\/\s*(?:0?\.\d+|\d{1,2}%)\s*\)|\btransparent\b)/;

/** @type {import("../screen-rules.mjs").ScreenRule} */
export default {
  id: "pin-translucent",
  level: "error",
  files: "any",
  finds:
    "a sticky or fixed element that is translucent or blurred: `backdrop-blur`, an alpha colour (`bg-…/80`), `bg-transparent`, or the same in CSS",
  todo: "paint a surface token (`bg-background`, `bg-card`): text that shows through makes the bar and the rows unreadable. Say that to a person who asked for glass; if they still want it, put `aurora-check-ignore pin-translucent: <what they decided>` in a comment on the line before",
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
      // three sides are a bar, not a cover
      {
        path: "a.css",
        text: ".bar { position: fixed; right: 0; bottom: 0; left: 0; background: transparent; }",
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
      {
        path: "a.css",
        text: ".scrim { position: fixed; top: 0; right: 0; bottom: 0; left: 0; background: rgb(0 0 0 / 0.5); }",
      },
      // the blur taken off is the repair, not the fault
      {
        path: "a.css",
        text: ".bar { position: sticky; background: var(--au-surface); backdrop-filter: none; }",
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
        PINNED.test(body) && SEE_THROUGH.test(body) && !covers(body),
    );
    return [...tags, ...blocks].map(({ index }) => ({ index }));
  },
};
