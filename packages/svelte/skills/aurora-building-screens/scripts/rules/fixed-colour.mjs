/**
 * A colour written as a value stays what it is when the brand changes, in Dark
 * and under more contrast. One finding for a file, with every value and its
 * lines: a hand-built part has a handful of them, and they go together.
 */
const VALUE =
  "#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\\w-])|\\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\\((?!\\s*from\\b)[^)]*\\)";
const COLOUR = new RegExp(VALUE, "gi");
const UTILITY =
  "(?<![\\w-])(?:bg|text|border(?:-[xytrblse])?|ring(?:-offset)?|outline|fill|stroke|from|via|to|shadow|decoration|divide|accent|caret|placeholder)";
/** Tailwind's own palette, and a value in brackets. */
const CLASSES = new RegExp(
  `${UTILITY}-(?:(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|[1-9]00|950)(?![\\w-])|\\[(?:color:)?(?:${VALUE})[^\\]\\s]*\\])`,
  "gi",
);
/** `property: value`, up to the end of the declaration. */
const DECLARATION = /(?<![\w-])([a-z-]+)\s*:\s*([^;{}]+)/gi;
/** What may hold a colour that is none on the screen: an address, a fallback. */
const NOT_SHOWN = /url\([^)]*\)|,\s*[^(),]*(?:\([^()]*\))?\s*\)/g;
const blank = (/** @type {string} */ s) => " ".repeat(s.length);

/** @type {import("../screen-rules.mjs").ScreenRule} */
export default {
  id: "fixed-colour",
  level: "review",
  files: "any",
  finds:
    "a colour written as a value (a hex, `rgb(…)`, a class of Tailwind's own palette): it does not follow the brand or Dark; one finding per file, with every value and its lines",
  todo: "use a component, or the token for that purpose (`node_modules/@aurora/tokens/AGENTS.md` lists them); a value that has to stay, such as a logo's, gets a comment that says why",
  from: "Tokens, not values (SKILL.md): a reader saw three hex values the check had passed.",
  examples: {
    bad: [
      "<style>\n  .track {\n    background: #c9ccd3;\n  }\n</style>",
      { path: "a.css", text: ".a { border: 1px solid rgb(0 0 0 / 0.1); }" },
      '<p class="text-red-600">x</p>',
      '<p class="p-2 dark:bg-[#111827]">x</p>',
      '<p style="color: #fff">x</p>',
      '<script>\n  const tones = { late: "bg-amber-100 text-amber-900" };\n</script>',
    ],
    good: [
      "<style>\n  .track {\n    background: var(--au-surface-sunken);\n  }\n</style>",
      '<p class="text-muted-foreground bg-card">x</p>',
      // where a brand is defined, values are the point
      { path: "brand.css", text: ":root { --au-primary: #0b7a57; }" },
      // the value of a token that is not there, and a reference by id
      {
        path: "a.css",
        text: ".a { color: var(--au-ink-1, #111); filter: url(#fade); }",
      },
      // a mask has no colour, only cover
      {
        path: "a.css",
        text: ".a { mask-image: linear-gradient(#000, transparent); }",
      },
      // made from a token
      {
        path: "a.css",
        text: ".a { color: rgb(from var(--au-ink-1) r g b / 0.5); }",
      },
      '<a href="#fade">x</a>',
      '<svg><path fill="#0b7a57" /></svg>',
    ],
  },
  check(file, { waived, lineOf }) {
    /** @type {[string, number][]} */
    const found = [];
    const declared = (/** @type {string} */ css, /** @type {number} */ at) => {
      for (const d of css.matchAll(DECLARATION)) {
        const [whole, property = "", value = ""] = d;
        if (property.startsWith("--") || property.includes("mask")) continue;
        const from = at + d.index + whole.length - value.length;
        // a fallback is the last part of a `var(…)`
        const shown = value.includes("var(")
          ? value.replace(NOT_SHOWN, blank)
          : value.replace(/url\([^)]*\)/g, blank);
        for (const c of shown.matchAll(COLOUR))
          found.push([c[0], from + c.index]);
      }
    };
    for (const { body, index } of file.styles) declared(body, index + 1);
    for (const { tag, index } of file.kind === "svelte" ? file.tags() : [])
      for (const s of tag.matchAll(/\bstyle\s*=\s*(["'])([\s\S]*?)\1/g))
        declared(
          s[2] ?? "",
          index + s.index + s[0].length - 1 - (s[2] ?? "").length,
        );
    for (const c of file.code.matchAll(CLASSES)) found.push([c[0], c.index]);

    /** @type {Map<string, number[]>} */
    const values = new Map();
    for (const [value, index] of found.sort((a, b) => a[1] - b[1]))
      if (!waived(index))
        values.set(value, [...(values.get(value) ?? []), index]);
    if (!values.size) return [];
    const parts = [...values].map(([value, at]) => {
      const lines = [...new Set(at.map(lineOf))];
      return `${value} (line ${lines.slice(0, 5).join(", ")}${lines.length > 5 ? " and more" : ""})`;
    });
    const more = parts.length - 8;
    return [
      {
        index: Math.min(...[...values.values()].flat()),
        message: `colours written as values, which follow neither the brand nor Dark: ${parts.slice(0, 8).join("; ")}${more > 0 ? `; and ${more} more` : ""}`,
      },
    ];
  },
};
