/** What a workaround says of itself, up to the end of its comment. */
const SAID =
  /aurora-workaround((?:(?!aurora-workaround|\*\/|-->)[\s\S]){0,400})/g;
/** `gap <slug>` as a part of its own: "gap between rows is 4px" names none. */
const NAMED =
  /[;,.:][\s*/]*gap:?[\s*/]+["'`]?([a-z0-9]+(?:-[a-z0-9]+)*)["'`]?[ \t]*(?:[;,.\n]|$)/;
const ISSUE = /\/issues\/\d+/;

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
      {
        gapRecords: [],
        text: "<!-- aurora-workaround: gap `signature-pad` -->",
      },
    ],
    good: [
      {
        gapRecords: [],
        text: "<!-- aurora-workaround: the row is too tall; gap between rows is 4px -->",
      },
      {
        gapRecords: [],
        text: "<!-- aurora-workaround: a pad; https://github.com/example-owner/aurora/issues/7; gap signature-pad -->",
      },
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
      ? [...text.matchAll(SAID)].flatMap((m) => {
          const said = m[1] ?? "";
          const slug = NAMED.exec(said)?.[1];
          return !slug || gapRecords.has(slug) || ISSUE.test(said)
            ? []
            : [
                {
                  index: m.index,
                  message: `the workaround names gap ${slug}, and .aurora/gaps/ has no such record`,
                },
              ];
        })
      : [],
};
