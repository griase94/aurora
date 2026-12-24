/** @type {import("../screen-rules.mjs").ScreenRule} */
export default {
  id: "empty-heading",
  level: "error",
  files: "any",
  finds: "`<EmptyState>` or `<NoResults>` without `headingLevel`",
  todo: "pass the level that comes under the page's heading",
  from: "references/lists.md",
  examples: {
    bad: [
      '<EmptyState title="No bookings" />',
      '<EmptyState.Root title="No bookings">x</EmptyState.Root>',
      "<NoResults {query} />",
    ],
    good: [
      '<EmptyState title="No bookings" headingLevel={2} />',
      "<NoResults {...empty} />",
    ],
  },
  check: (file) =>
    file
      .tags("EmptyState", "NoResults", "EmptyState.Root")
      .filter(
        ({ tag }) => !/\bheadingLevel\b/.test(tag) && !/\{\s*\.\.\./.test(tag),
      )
      .map(({ index, name }) => ({
        index,
        message: `<${name}> without headingLevel`,
      })),
};
