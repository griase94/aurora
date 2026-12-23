/**
 * select.ts — narrow the kit's test list to what a change affects, before
 * shard.ts deals it ("shard.ts gets `--select <titles-file>` and filters the test list before it deals").
 *
 * The units come from the selection engine (`scripts/ci-select/local.ts kit`):
 * Storybook titles, one per line, and whole kit spec files (`apps/docs/tests/kit/…`).
 * A test runs when
 *
 *   1. its spec file is a whole unit (edited, imports a changed file, or names
 *      a selected story literally), or
 *   2. its title names a selected story: the title itself
 *      (`Components/Actions/Button · every story, Light and Dark`) or a story id of
 *      it (`components-actions-button--states at 390`), or
 *   3. it is a suite-level check of an index-driven spec (one that reads
 *      `index.json` and makes a test per story): a test that names no story
 *      at all, such as "the built index contains stories at all".
 *
 * Both projects (`chromium`, `chromium-390`) and both themes stay in for every
 * selected story: the filter looks at titles only, never at the project.
 */
import {
  kitSpecShape,
  titleSlug,
} from "../../../../../scripts/ci-select/suites/kit-shape.js";

/** One test as `playwright test --list --reporter=json` reports it. */
export type ListedTest = { project: string; file: string; titles: string[] };

export interface KitUnits {
  titles: Set<string>;
  /** Spec files as the engine names them (`apps/docs/tests/kit/links.spec.ts`). */
  specs: Set<string>;
}

export function parseUnits(text: string): KitUnits {
  const titles = new Set<string>();
  const specs = new Set<string>();
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (/^apps\/docs\/tests\/kit\/.+\.spec\.ts$/.test(line)) specs.add(line);
    else titles.add(line);
  }
  return { titles, specs };
}

/** The story titles a Storybook `index.json` declares, longest first. */
export function indexTitles(indexJson: string): string[] {
  const raw = JSON.parse(indexJson) as {
    entries?: Record<string, { title?: string }>;
  };
  const titles = new Set<string>();
  for (const e of Object.values(raw.entries ?? {}))
    if (typeof e.title === "string") titles.add(e.title);
  return [...titles].sort((a, b) => b.length - a.length);
}

const TITLE_EDGE = /[A-Za-z0-9/]/;
const STORY_ID =
  /(?<![a-z0-9-])([a-z0-9]+(?:-[a-z0-9]+)*)--[a-z0-9]+(?:-[a-z0-9]+)*/g;

/**
 * The stories a test title names, by title and by story-id prefix. `known`
 * is longest first, so `Charts/Cashflow Mini` claims its text before
 * `Charts/Cashflow` can match inside it.
 */
export function namedStories(
  text: string,
  known: string[],
  knownSlugs: Set<string>,
): { titles: Set<string>; slugs: Set<string> } {
  const titles = new Set<string>();
  let rest = text;
  for (const t of known) {
    let at = rest.indexOf(t);
    while (at >= 0) {
      const before = at === 0 ? "" : rest[at - 1]!;
      const after = rest[at + t.length] ?? "";
      if (!TITLE_EDGE.test(before) && !TITLE_EDGE.test(after)) {
        titles.add(t);
        rest =
          rest.slice(0, at) +
          "\u0000".repeat(t.length) +
          rest.slice(at + t.length);
      }
      at = rest.indexOf(t, at + 1);
    }
  }
  const slugs = new Set<string>();
  for (const m of text.matchAll(STORY_ID)) {
    if (knownSlugs.has(m[1]!)) slugs.add(m[1]!);
  }
  return { titles, slugs };
}

/** The spec a unit names, matched against Playwright's file (relative to the testDir). */
function specOf(units: KitUnits, file: string): boolean {
  for (const s of units.specs)
    if (s === file || s.endsWith(`/${file}`)) return true;
  return false;
}

export function selectTests(
  tests: ListedTest[],
  units: KitUnits,
  known: string[],
  isIndexDriven: (file: string) => boolean,
): ListedTest[] {
  const knownSlugs = new Set(known.map(titleSlug));
  const wantedSlugs = new Set([...units.titles].map(titleSlug));
  return tests.filter((t) => {
    if (specOf(units, t.file)) return true;
    const named = namedStories(t.titles.join(" › "), known, knownSlugs);
    for (const x of named.titles) if (units.titles.has(x)) return true;
    for (const x of named.slugs) if (wantedSlugs.has(x)) return true;
    return (
      named.titles.size === 0 && named.slugs.size === 0 && isIndexDriven(t.file)
    );
  });
}

/** `isIndexDriven` for the real suite: the spec's source, read once. */
export function indexDrivenReader(read: (file: string) => string | null) {
  const cache = new Map<string, boolean>();
  return (file: string): boolean => {
    let v = cache.get(file);
    if (v === undefined) {
      const src = read(file);
      v = src === null ? false : kitSpecShape(src).indexDriven;
      cache.set(file, v);
    }
    return v;
  };
}
