/** @type {import("../screen-rules.mjs").ScreenRule} */
export default {
  id: "toast-error",
  level: "error",
  files: "any",
  finds: "`toast.error(`, which Aurora's toast does not have",
  todo: "run the `toast-facade` codemod, then judge each call: a critical toast stays until it is closed",
  from: "references/toasts.md",
  examples: {
    bad: [
      '<script>\n  toast.error("Not saved");\n</script>',
      { path: "save.ts", text: 'toast.error("Not saved");' },
    ],
    good: ['<script>\n  toast.critical("Not saved");\n</script>'],
  },
  check: ({ code }) =>
    [...code.matchAll(/toast\.error\s*\(/g)].map(({ index }) => ({ index })),
};
