/** @type {import("../screen-rules.mjs").ScreenRule} */
export default {
  id: "toast-critical",
  level: "review",
  files: "any",
  finds: "`toast.critical(` without a `duration`: it never closes by itself",
  todo: "keep it only for a failure the person must acknowledge; else put the error on the field or give it a lifetime",
  from: "references/toasts.md",
  examples: {
    bad: ['<script>\n  toast.critical("Not saved");\n</script>'],
    good: [
      '<script>\n  toast.critical("Not saved", { duration: "long" });\n</script>',
      '<script>\n  toast.critical("Not saved", {\n    duration: "long",\n  });\n</script>',
      '<script>\n  toast.success("Saved");\n</script>',
    ],
  },
  check: ({ code }) =>
    [...code.matchAll(/toast\.critical\s*\(/g)]
      // The call's own line and the three after it.
      .filter(
        ({ index }) =>
          !/duration/.test(
            code
              .slice(code.lastIndexOf("\n", index) + 1)
              .split("\n", 4)
              .join("\n"),
          ),
      )
      .map(({ index }) => ({ index })),
};
