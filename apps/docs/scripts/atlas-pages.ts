/**
 * Which Handbook pages have an Atlas page, and under which id.
 *
 * "View in Atlas" used to link `/#/c/<kebab(name)>`, a guess: the Atlas page of
 * Sonner is `toaster`, Facet bodies has none, and a concept page such as the
 * List query Overview is not a component at all, so those links landed on the
 * Atlas's "Nothing on show here". The answer is in the Atlas's own index:
 * every showcase entry has an id (its `#/c/<id>`) and names the component
 * file it shows, and kit-gen's component rows name the same file. This joins
 * the two, so a Handbook page links the Atlas only where an Atlas page exists.
 */
import {
  listEntryFiles,
  readEntry,
} from "../src/lib/kit/showcase/plugins/showcase-index.js";

export interface AtlasPages {
  /** Handbook page title → Atlas page id (`#/c/<id>`). */
  pages: Record<string, string>;
  /** Every id the Atlas serves under `#/c/`. */
  ids: string[];
}

interface Row {
  slug: string;
  title: string | null;
  source: string | null;
}

export function atlasPages(repo: string, rows: Row[]): AtlasPages {
  const entries = listEntryFiles(repo).map((f) =>
    readEntry(repo, f, () => "-"),
  );
  const pages: Record<string, string> = {};
  for (const row of rows) {
    if (!row.title) continue;
    // The Atlas finds a page's facts by its source file, else by its id as
    // the kit slug (showcase-index.ts factsFor): the same two keys here.
    const entry =
      entries.find((e) => row.source !== null && e.source === row.source) ??
      entries.find((e) => e.id === row.slug);
    if (entry) pages[row.title] = entry.id;
  }
  return { pages, ids: entries.map((e) => e.id).sort() };
}
