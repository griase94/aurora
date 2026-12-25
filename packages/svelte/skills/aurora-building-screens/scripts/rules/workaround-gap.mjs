/** `aurora-workaround: <what>; gap <slug>; …`, also over the lines of a comment. */
const NAMED =
  /aurora-workaround:(?:(?!aurora-workaround|\*\/|-->)[\s\S]){0,400}?;[\s*/]*gap\s+([a-z0-9]+(?:-[a-z0-9]+)*)/g;

/** @type {import("../screen-rules.mjs").ScreenRule} */
export default {
  id: "workaround-gap",
  level: "review",
  files: "any",
  finds: "a workaround that names a gap nobody recorded",
  todo: "record it (`pnpm exec aurora-skills gap new <slug>`, the skill aurora-reporting-gaps), or name the issue that stands for it",
  from: "A part was built beside Aurora and marked with a gap, and the hand-back said so; the gap was never written down, so the library never heard of it.",
  examples: {
    bad: [
      {
        gapRecords: [],
        text: "<!-- aurora-workaround: a pad to sign on; gap signature-pad; remove when it ships -->",
      },
      {
        gapRecords: ["row-count"],
        path: "pad.ts",
        text: "/**\n * aurora-workaround: a pad to sign on;\n * gap signature-pad; remove when it ships\n */",
      },
    ],
    good: [
      {
        gapRecords: ["signature-pad"],
        text: "<!-- aurora-workaround: a pad to sign on; gap signature-pad; remove when it ships -->",
      },
      {
        gapRecords: [],
        text: "<!-- aurora-workaround: a pad to sign on; https://github.com/example-owner/aurora/issues/7 -->",
      },
    ],
  },
  check: ({ text, gapRecords }) =>
    gapRecords
      ? [...text.matchAll(NAMED)]
          .filter((m) => !gapRecords.has(m[1] ?? ""))
          .map((m) => ({
            index: m.index,
            message: `the workaround names gap ${m[1]}, and .aurora/gaps/ has no such record`,
          }))
      : [],
};
