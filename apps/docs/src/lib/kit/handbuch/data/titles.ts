import { pick } from "./pick";
import type { TitleRow } from "./types";

export const titles = /* @__PURE__ */ pick<TitleRow[]>(
  import.meta.glob("../../generated/kit-titles.json", { eager: true }),
);

/**
 * The docs pages of the app's product stories (app#663). kit-gen indexes them
 * with Aurora's (the Status board and the chooser count every component),
 * but they live in the app's workshop, not in the Handbuch: a stories file
 * under the app's `src/` is the workshop's (as the kit specs tell the two
 * apart, tests/kit/_helpers/served.ts).
 */
let productDocs: Set<string> | undefined;
function isProductDocs(id: string): boolean {
  // Built on first use, not at import: a top-level pass over `titles` would
  // keep the whole dataset in every page that imports this module.
  productDocs ??= new Set(
    (titles ?? []).flatMap((t) =>
      t.docsId && t.file.startsWith("src/") ? [t.docsId] : [],
    ),
  );
  return productDocs.has(id);
}

/** A docs id the Handbuch serves, else null: no link to a page it lacks. */
export function servedDocsId(id: string | null | undefined): string | null {
  return id && !isProductDocs(id) ? id : null;
}

/**
 * The Handbuch page of a component by its name, e.g. "EntityList" →
 * "components-data-display-entitylist--docs": the title whose last segment is the name and
 * that has a page here. Null when no Handbuch page documents it.
 */
export function docsIdFor(name: string): string | null {
  const hit = (titles ?? []).find(
    (t) => servedDocsId(t.docsId) && t.title.split("/").pop() === name,
  );
  return hit?.docsId ?? null;
}
