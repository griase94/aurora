/**
 * A colour written as a value stays what it is when the brand changes, in Dark
 * and under more contrast. One finding for a file, with every value and its
 * lines: a hand-built part has a handful of them, and they go together.
 */
const FUNCTION = "\\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\\(";
const COLOUR = new RegExp(
  `#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\\w-])|${FUNCTION}(?!\\s*from\\b)[^)]*\\)`,
  "gi",
);
const UTILITY =
  "(?<![\\w-])(?:bg|text|border(?:-[xytrblse])?|ring(?:-offset)?|outline|fill|stroke|from|via|to|shadow|drop-shadow|decoration|divide|accent|caret|placeholder)";
/** Tailwind's own palette, black and white with it; not a veil of them (`bg-black/50`). */
const PALETTE = new RegExp(
  `${UTILITY}-(?:(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|[1-9]00|950)(?![\\w-])|(?:black|white)(?![\\w/-]))`,
  "gi",
);
/** A value in brackets (`bg-[#111]`), or a whole declaration (`[color:#111]`). */
const BRACKETS = new RegExp(
  `(?:${UTILITY}-|(?<![\\w-])(?=\\[(?!--)(?![a-z-]*mask)[a-z-]+:))\\[([^\\]\\s]+)\\]`,
  "gi",
);
/** `property: value`, up to the end of the declaration. */
const DECLARATION = /(?<![\w-])([a-z-]+)\s*:\s*([^;{}]+)/gi;
/** What may hold a colour that is none on the screen: a string, an address, a `var()` with its fallback. */
const NOT_SHOWN =
  /"[^"\n]*"|'[^'\n]*'|url\([^)]*\)|var\((?:[^()]|\([^()]*\))*\)/g;
/** A colour made from a token: `rgb(var(--channels) / 0.4)`, `rgb(from var(--ink) r g b)`. */
const FROM_TOKEN = new RegExp(
  `${FUNCTION}(?:[^()]|\\([^()]*\\))*var\\((?:[^()]|\\([^()]*\\))*\\)(?:[^()]|\\([^()]*\\))*\\)`,
  "gi",
);
const blank = (/** @type {string} */ s) => " ".repeat(s.length);
const shown = (/** @type {string} */ value) =>
  value.replace(FROM_TOKEN, blank).replace(NOT_SHOWN, blank);

/** @type {import("../screen-rules.mjs").ScreenRule} */
export default {
  id: "fixed-colour",
  level: "review",
  files: "any",
  finds:
    "a colour written as a value (a hex, `rgb(…)`, a class of Tailwind's own palette): it does not follow the brand or Dark; one finding per file, with every value and its lines",
  todo: "use a component, or the token for that purpose (`node_modules/@aurora/tokens/AGENTS.md` lists them); a value that has to stay, such as a logo's, gets the comment `aurora-check-ignore fixed-colour: <reason>` on the line before it",
  from: "Tokens, not values (SKILL.md): a reader saw hex values the check had passed.",
  examples: {
    bad: [
      "<style>\n  .track {\n    background: #c9ccd3;\n  }\n</style>",
      { path: "a.css", text: ".a { border: 1px solid rgb(0 0 0 / 0.1); }" },
      {
        path: "a.css",
        text: ".a { background: linear-gradient(var(--au-surface), #fff); }",
      },
      '<p class="text-red-600">x</p>',
      '<p class="p-2 dark:bg-[#111827]">x</p>',
      '<p style="color: #fff">x</p>',
      "<p style={`color: #fff`}>x</p>",
      '<p style:color="#fff">x</p>',
      '<p class="bg-white">x</p>',
      '<p class="hover:[color:#fff]">x</p>',
      '<p class="shadow-[0_1px_2px_rgb(0_0_0/0.1)]">x</p>',
      // beside a nested rule
      {
        path: "a.css",
        text: ".a { color: #fff; &:hover { color: var(--au-ink-1); } }",
      },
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
      {
        path: "a.css",
        text: '.a { color: rgb(var(--channels) / 0.4); content: "#fff"; } a:not(#add) { top: 0; }',
      },
      '<p class="bg-[rgb(from_var(--au-ink-1)_r_g_b/0.5)] [--dot:#fff]">x</p>',
      '<img class="outline-black/10 dark:outline-white/10" alt="" />',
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
        for (const c of shown(value).matchAll(COLOUR))
          found.push([c[0], from + c.index]);
      }
    };
    for (const { body, index } of file.styles) declared(body, index + 1);
    for (const { tag, index } of file.kind === "svelte" ? file.tags() : []) {
      for (const s of tag.matchAll(
        /\bstyle\s*=\s*(?:\{\s*)?(["'`])([\s\S]*?)\1/g,
      ))
        declared(
          s[2] ?? "",
          index + s.index + s[0].length - 1 - (s[2] ?? "").length,
        );
      // `style:color="#fff"` is the declaration `color: #fff`
      for (const s of tag.matchAll(
        /\bstyle:([\w-]+)\s*=\s*(?:\{\s*)?(["'`])([^"'`]*)\2/g,
      )) {
        const [whole, property = "", , value = ""] = s;
        declared(
          `${property}:${value}`,
          index + s.index + whole.length - 2 - value.length - property.length,
        );
      }
    }
    for (const c of file.code.matchAll(PALETTE)) found.push([c[0], c.index]);
    for (const c of file.code.matchAll(BRACKETS))
      if (shown((c[1] ?? "").replaceAll("_", " ")).match(COLOUR))
        found.push([c[0], c.index]);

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
