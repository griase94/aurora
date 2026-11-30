/**
 * What the public build (`KIT_PUBLIC=1`) never compiles or serves.
 *
 * An owner decision (2026-11-13): maintainer content (which app files import a
 * component, rulings, commit history, coverage lists, notes to the next
 * maintainer) belongs only in internal builds. Hiding it at render time was
 * not enough: `<KitMaintainer>` children were still compiled into the page
 * modules and the generated datasets still shipped as public assets (app file
 * paths, commit subjects, a maintainer's name). Two build-time plugins now
 * keep it out of the bundle altogether:
 *
 *  - `remarkPublicElide` drops every `<KitMaintainer>` and `<KitInternalOnly>`
 *    element from an MDX page before it compiles, so its children never reach
 *    a module;
 *  - `publicStoryMeta` removes the `history` (rulings, PR numbers, the owner's
 *    name) and `guards` (test paths) lists from a stories file's
 *    `parameters.kit` before it compiles: only the maintainer's Provenance
 *    chapter reads them;
 *  - `publicStoryMeta` also drops a Known gap's `where` when it names a file
 *    of the app (`src/lib/...`): a reader sees the gap, not the app's tree;
 *  - `publicDatasets` answers an import of a maintainer dataset with an empty
 *    one (the citation map an empty object), the status rows with the rung alone (package folders only), the
 *    titles without the app's own story files, and the chooser's dataset with
 *    the public families only.
 *
 * `scripts/check-site.ts` scans the built public assets for what is left.
 */
import { readFileSync } from "node:fs";
import type { Plugin } from "vite";
import { PUBLIC_CHOOSE_GROUP } from "../src/lib/kit/handbuch/public-groups";

type Node = { type: string; name?: string | null; children?: Node[] };

/** The MDX components whose children only an internal build shows. */
export const MAINTAINER_TAGS = ["KitMaintainer", "KitInternalOnly"];

function drop(node: Node): void {
  if (!node.children) return;
  node.children = node.children.filter(
    (child) =>
      !(
        (child.type === "mdxJsxFlowElement" ||
          child.type === "mdxJsxTextElement") &&
        child.name &&
        MAINTAINER_TAGS.includes(child.name)
      ),
  );
  for (const child of node.children) drop(child);
}

/** A remark plugin; a no-op unless it is built for the public site. */
export function remarkPublicElide(options: { enabled: boolean }) {
  return (tree: Node) => {
    if (options.enabled) drop(tree);
  };
}

/**
 * The tags a reader sees (the sidebar's Tag filters menu lists every tag that
 * is not one of Storybook's built-ins, and `handbook/index.json` carries
 * them): the public status words only, no coverage or tooling tags.
 */
const PUBLIC_STATUS_TAG = /^status:(?:gap|unverified)$/;
const TOOLING_TAGS = new Set(["visual", "svelte-csf-v5"]);
export function publicTags(tags: readonly string[] | undefined): string[] {
  const out: string[] = [];
  for (const raw of tags ?? []) {
    if (TOOLING_TAGS.has(raw)) continue;
    const tag = PUBLIC_STATUS_TAG.test(raw) ? "status:beta" : raw;
    if (!out.includes(tag)) out.push(tag);
  }
  return out;
}

type IndexInput = { tags?: string[] };
type IndexerLike = {
  createIndex: (...args: never[]) => Promise<IndexInput[]>;
};

/**
 * The indexers with their entries' tags passed through `publicTags`
 * (`experimental_indexers` in main.ts, public builds only). Maps the tags an
 * indexer reports; Storybook adds its own built-ins afterwards.
 */
export function publicIndexers<T extends IndexerLike>(existing: T[]): T[] {
  return existing.map((indexer) => ({
    ...indexer,
    createIndex: (async (...args: never[]) => {
      const entries = await indexer.createIndex(...args);
      return entries.map((entry) => ({
        ...entry,
        tags: publicTags(entry.tags),
      }));
    }) as T["createIndex"],
  }));
}

/** The datasets only a maintainer reads: shipped empty in a public build. */
export const MAINTAINER_DATASETS =
  /generated\/kit-(usage|changelog|callers|choose-missing)\.json$/;
/** The moved-citation map names app files (`src/lib/...`): empty in a public build. */
const CITATIONS = /generated\/kit-citations\.json$/;
/** The app screen parts kit-gen tracks (kit-parameters.ts): none in a public build. */
const TRACKED = /\/kit\/tracked-screen-parts\.ts$/;
const CHOOSE = /generated\/kit-choose\.json$/;
/** The page header's status badge reads the measured rung; the test paths and reasons stay home. */
const STATUS = /generated\/kit-status\.json$/;
/** The title index the doc links read: the app's own stories (`src/...`) are no reader's. */
const TITLES = /generated\/kit-titles\.json$/;
/** A folder or story file of the app, not of a package or of this docs app. */
const APP_FILE = /^src\//;

/** Vite plugin; in a public build it answers those imports with no rows. */
export function publicDatasets(): Plugin {
  return {
    name: "aurora:public-datasets",
    enforce: "pre",
    load(id) {
      const file = id.split("?")[0]!;
      if (MAINTAINER_DATASETS.test(file)) return "[]";
      if (CITATIONS.test(file)) return "{}";
      if (TRACKED.test(file)) return "export const TRACKED_SCREEN_PARTS = [];";
      if (CHOOSE.test(file)) {
        const rows = JSON.parse(readFileSync(file, "utf8")) as {
          group: string;
        }[];
        return JSON.stringify(
          rows.filter((r) => PUBLIC_CHOOSE_GROUP.test(r.group)),
        );
      }
      if (STATUS.test(file)) {
        const rows = JSON.parse(readFileSync(file, "utf8")) as {
          folder: string;
          status: string;
        }[];
        return JSON.stringify(
          rows
            .filter((r) => !APP_FILE.test(r.folder))
            .map(({ folder, status }) => ({ folder, status })),
        );
      }
      if (TITLES.test(file)) {
        const rows = JSON.parse(readFileSync(file, "utf8")) as {
          file: string;
        }[];
        return JSON.stringify(rows.filter((r) => !APP_FILE.test(r.file)));
      }
      return null;
    },
  };
}

/**
 * `history: [...]` and `guards: [...]` properties of a stories file's `kit`
 * object, removed. Both stand at the start of a line (one property per line
 * in every stories file, tests/unit/kit-doc-blocks.test.ts reads them so);
 * the bracket is matched through strings and template literals.
 */
export function stripMaintainerMeta(source: string): string {
  return stripGuardProps(stripAppWhere(stripMaintainerLists(source)));
}

/**
 * A `guard: "<test path>"` property inside an object (a canon row's proof):
 * a test path, maintainer content like `guards`. The property goes, the
 * object stays.
 */
export function stripGuardProps(source: string): string {
  return source
    .replace(/,\s*["']?\bguard["']?\s*:\s*(["'`])[^"'`\n]*\1/g, "")
    .replace(/(\{\s*)["']?\bguard["']?\s*:\s*(["'`])[^"'`\n]*\2\s*,\s*/g, "$1");
}

/** A Known gap's `where: "src/lib/...",` line: the app's own file, one property per line. */
export function stripAppWhere(source: string): string {
  return source.replace(
    /^[ \t]*["']?where["']?:\s*(["'`])src\/[^\n]*\1,?[ \t]*\n/gm,
    "",
  );
}

function stripMaintainerLists(source: string): string {
  const start = /^[ \t]*["']?(?:history|guards)["']?:\s*\[/gm;
  let out = "";
  let at = 0;
  for (let m = start.exec(source); m; m = start.exec(source)) {
    if (m.index < at) continue;
    let depth = 0;
    let i = m.index + m[0].length - 1;
    for (; i < source.length; i++) {
      const c = source[i]!;
      if (c === '"' || c === "'" || c === "`") {
        for (i++; i < source.length && source[i] !== c; i++)
          if (source[i] === "\\") i++;
      } else if (c === "[") depth++;
      else if (c === "]" && --depth === 0) break;
    }
    let end = i + 1;
    if (source[end] === ",") end++;
    if (source[end] === "\n") end++;
    out += source.slice(at, m.index);
    at = end;
    start.lastIndex = end;
  }
  return out + source.slice(at);
}

/** Vite plugin: strip the maintainer's meta from every stories file (public builds only). */
export function publicStoryMeta(): Plugin {
  return {
    name: "aurora:public-story-meta",
    enforce: "pre",
    transform(code, id) {
      const file = id.split("?")[0]!;
      if (!file.endsWith(".stories.svelte")) return null;
      const next = stripMaintainerMeta(code);
      return next === code ? null : { code: next, map: null };
    },
  };
}
