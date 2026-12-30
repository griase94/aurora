/** @type {import("../screen-rules.mjs").ScreenRule} */
export default {
  id: "hand-url",
  level: "review",
  files: "any",
  finds:
    "`searchParams.get(`, `.set(` and the like in a file that has a list query",
  todo: "let the list query own the list's parameters",
  from: "references/lists.md",
  examples: {
    bad: [
      '<script>\n  const list = createListQuery({});\n  const page = url.searchParams.get("page");\n</script>',
    ],
    good: [
      "<script>\n  const list = createListQuery({});\n</script>",
      '<script>\n  const tab = url.searchParams.get("tab");\n</script>',
    ],
  },
  check: ({ code }) =>
    /createListQuery\s*\(/.test(code)
      ? [
          ...code.matchAll(/searchParams\.(set|get|append|delete|has)\s*\(/g),
        ].map(({ index }) => ({ index }))
      : [],
};
