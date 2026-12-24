/** @type {import("../screen-rules.mjs").ScreenRule} */
export default {
  id: "dir-pseudo",
  level: "error",
  files: "any",
  finds:
    "`:dir(`, which the build turns into a match on the language and breaks",
  todo: 'write a `[dir="rtl"]` ancestor selector',
  from: "references/layout.md",
  examples: {
    bad: [
      "<style>\n  .arrow:dir(rtl) {\n    rotate: 180deg;\n  }\n</style>",
      { path: "a.css", text: ".arrow:dir(rtl) { rotate: 180deg; }" },
    ],
    good: [
      '<style>\n  [dir="rtl"] .arrow {\n    rotate: 180deg;\n  }\n</style>',
    ],
  },
  check: ({ code }) =>
    [...code.matchAll(/:dir\(/g)].map(({ index }) => ({ index })),
};
