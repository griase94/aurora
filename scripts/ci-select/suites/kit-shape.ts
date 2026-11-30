/**
 * The pure readers of the kit suite: a story title's slug, the title a
 * stories file declares, and the shape of a kit spec. No imports, so the kit's
 * spec filter (apps/docs/tests/kit/_helpers/select.ts) moves to Aurora without
 * the app's selection engine; suites/kit.ts re-exports them.
 */

/** Storybook's id slug of a title: `Components/Actions/Button` → `components-actions-button`. */
export function titleSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * The title a stories file or an `.mdx` page declares, or null. The closing
 * quote is the opening one, so `"Start/Do and don't"` keeps its apostrophe.
 */
export function declaredTitle(src: string): string | null {
  const m =
    /defineMeta\(\s*\{[\s\S]*?\btitle:\s*(["'`])((?:(?!\1)[^\n])+)\1/.exec(
      src,
    ) ?? /<Meta\s+title=(["'])((?:(?!\1)[^\n])+)\1/.exec(src);
  return m ? m[2]! : null;
}

export interface KitSpecShape {
  /** Reads Storybook's index and makes one test per story. */
  indexDriven: boolean;
  /** Story-id prefixes (title slugs) it names literally. */
  targets: string[];
  /** Builds story ids at runtime, so its literal list is not the whole truth. */
  dynamicIds: boolean;
}

export function kitSpecShape(src: string): KitSpecShape {
  return {
    indexDriven: /index\.json/.test(src),
    targets: [
      ...new Set(
        [...src.matchAll(/["'`]([a-z0-9]+(?:-[a-z0-9]+)*)--[a-z0-9-]+/g)].map(
          (m) => m[1]!,
        ),
      ),
    ].sort(),
    dynamicIds: /--\$\{|\}--/.test(src),
  };
}
