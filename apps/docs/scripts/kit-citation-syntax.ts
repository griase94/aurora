/**
 * What a Handbuch citation looks like, in one place: apps/docs/scripts/kit-citations.ts
 * checks citations with it, and the selection engine (scripts/ci-select/graph.ts)
 * turns each one into an edge from the page to the cited file, so a change to
 * a cited file selects the page that cites it.
 *
 * A path with a source extension followed by `:line`, a range `:a-b` (or
 * `a–b`), or a list `:a, b-c`. Group 1 is the path as written, group 2 the
 * line part. Kept free of I/O so the engine can import it.
 */
const EXT = "svelte|ts|js|mjs|cjs|css|md|json|sh|yml|yaml|sql|html";

export const CITE = new RegExp(
  `(?<![\\w./$+-])((?:\\$lib\\/)?(?:[\\w.@+\\[\\]-]+\\/)*[\\w.+-]+\\.(?:${EXT})):(\\d+(?:[-–]\\d+)?(?:,\\s*\\d+(?:[-–]\\d+)?)*)(?![\\w-])`,
  "g",
);

/**
 * A page is every `.mdx` and `.stories.svelte` of the kit: Aurora's own pages
 * beside their components in packages/ and the kit site's in the docs
 * app. An application's own stories are its workshop's, not the
 * Handbook's.
 */
export function isCitingPage(file: string): boolean {
  return (
    /^(packages\/[^/]+|apps\/docs)\/src\//.test(file) &&
    /\.(mdx|stories\.svelte)$/.test(file)
  );
}
