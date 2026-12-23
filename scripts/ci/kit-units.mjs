/**
 * Which part of the Handbook a change reaches: the story titles and kit spec
 * files a pull request has to run (`run-kit-tests.sh --select`), or the reason
 * why it needs the full kit. `kit-select.mjs` calls this in CI's `changes`
 * job: tracked files only, no install and no build.
 *
 * How it decides:
 *  1. It reads the static imports of the package, the docs app, Storybook's
 *     config and the kit specs, and follows them backwards from every changed
 *     file to the stories files and MDX pages that load it. Type-only imports
 *     do not count.
 *  2. Everything Storybook's preview or the doc blocks load is on every page:
 *     a change there is a full run.
 *  3. Pages that read generated data (the status board, the chooser, the
 *     changelog) describe the whole library: they are in every selection.
 *  4. A kit spec runs whole when it changed, loads a changed file or names a
 *     selected story, and always when it neither names stories nor makes one
 *     test per story: nothing tells what such a spec looks at.
 *  5. It never guesses: a deleted or moved file, a file outside the graph, an
 *     import that does not resolve and a source file that reaches no page are
 *     full runs.
 *
 * What it cannot see: a style of one component that changes another one with no
 * import between them. The nightly full kit on `main` is the net for that.
 */
import { posix } from "node:path";
import {
  declaredTitle,
  kitSpecShape,
  titleSlug,
} from "../ci-select/suites/kit-shape.ts";
import { kebab } from "../../apps/docs/src/lib/kit/slug.ts";

const SVELTE = "packages/svelte/";
const KIT = "apps/docs/src/lib/kit/";
const STORYBOOK = "apps/docs/.storybook/";
const KIT_TESTS = "apps/docs/tests/kit/";

/** The tracked files the graph is made of. */
const IN_GRAPH = [
  /^packages\/svelte\/src\/.+\.(svelte|ts|js|mdx|css)$/,
  /^apps\/docs\/src\/.+\.(svelte|ts|tsx|js|mdx|css)$/,
  /^apps\/docs\/\.storybook\/.+\.(svelte|ts|tsx|css)$/,
  /^apps\/docs\/tests\/kit\/.+\.ts$/,
];
/** Unit tests, their host components, fixtures and snapshots. */
const TEST = /\.test\.[^/]+$|\/__(snapshots|golden)__\//;
/**
 * The language catalogues load every component's `messages.ts`. A walk enters
 * them and stops there: a component's words reach a page through the component.
 */
const isCatalogue = (/** @type {string} */ f) =>
  f.startsWith("packages/svelte/src/lib/locales/");
/**
 * A page that reads one of these describes the whole library, so any source
 * change can alter it. The other generated data follows from tokens, icons and
 * page titles (full runs or the pages themselves) or only rewrites a line
 * number in a source link (`citations`).
 */
const LIBRARY_DATA =
  /import\s*\{[^}]*\b(?:apiCharter|changelog|choose|status)\b[^}]*\}\s*from\s*["'][^"']*(?:handbuch\/|\.\/)(?:generated|data\/\w+)["']/;

/**
 * Changed files no page and no kit spec reads. Another job holds each of them:
 * `unit` the budgets, the guards and every page's citation pins, `atlas` the
 * Atlas specs and the screen templates.
 */
const NOT_IN_HANDBOOK = [
  TEST,
  /^packages\/svelte\/(upgrade-notes|codemods|skills|templates)\//,
  /^packages\/svelte\/src\/guards\//,
  /^packages\/[^/]+\/(README|AGENTS|CHARTER|CHANGELOG)\.md$/,
  /^apps\/docs\/(tests\/atlas\/|playwright\.atlas\.config\.ts$)/,
  /^apps\/docs\/(budget-raises|kit-entry-budgets)\//,
  /^apps\/docs\/tests\/kit\/citations\.lock\.json$/,
];
/**
 * Data `kit:gen` turns into the pages about the whole library, and the size
 * budgets the first kit shard checks: any kit run covers them.
 */
const LIBRARY_INPUT = [
  /^packages\/svelte\/choose\//,
  /^apps\/docs\/(kit-api\.exceptions|site-budgets)\.json$/,
];
/** The code example a component page shows, by the page's slug. */
const EXAMPLE = /^apps\/docs\/examples\/([a-z0-9-]+)\.svelte$/;
/** Atlas sources: no page is a fine answer for them, the Atlas job runs them. */
const ATLAS = [/\.showcase\.svelte$/, /^apps\/docs\/src\/lib\/kit\/showcase\//];

const isPage = (/** @type {string} */ f) => /\.(stories\.svelte|mdx)$/.test(f);
const isSpec = (/** @type {string} */ f) =>
  f.startsWith(KIT_TESTS) && f.endsWith(".spec.ts");

/**
 * The import specifiers of a source file: what it loads at run time, and what
 * it only takes types from.
 * @param {string} file
 * @param {string} src
 * @returns {{ loads: string[], types: string[] }}
 */
export function importsOf(file, src) {
  /** @type {Set<string>} */
  const out = new Set();
  /** @type {Set<string>} */
  const types = new Set();
  if (file.endsWith(".css")) {
    const css = src.replace(/\/\*[\s\S]*?\*\//g, "");
    for (const m of css.matchAll(
      /@(?:import|reference)\s+(?:url\()?\s*["']([^"']+)["']/g,
    ))
      out.add(/** @type {string} */ (m[1]));
    return { loads: [...out], types: [] };
  }
  // Whole-line and block comments quote imports in examples.
  const code = src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/^\s*\/\/.*$/gm, "");
  for (const m of code.matchAll(
    /^\s*(?:import|export)\s+(type\s+)?(?:[\w$*\s{},]+?\s+from\s*)?["']([^"'\n]+)["']/gm,
  ))
    (m[1] ? types : out).add(/** @type {string} */ (m[2]));
  for (const m of code.matchAll(/\bimport\(\s*["']([^"'\n]+)["']/g))
    out.add(/** @type {string} */ (m[1]));
  return { loads: [...out], types: [...types] };
}

/**
 * The source file a package entry points at, `./locales/*` patterns included.
 * @param {Record<string, unknown>} entries the package's `exports`
 * @param {string} entry
 */
function entryPath(entries, entry) {
  const star = Object.keys(entries).find(
    (k) => k.endsWith("*") && entry.startsWith(k.slice(0, -1)),
  );
  const target = entries[entry] ?? (star && entries[star]);
  const to =
    target && typeof target === "object"
      ? /** @type {Record<string, string>} */ (
          target["svelte"] ??
            /** @type {Record<string, string>} */ (target)["default"]
        )
      : /** @type {string | undefined} */ (target);
  return star && !entries[entry]
    ? to?.replaceAll("*", entry.slice(star.length - 1))
    : to;
}

/**
 * @typedef {{ files: string[], read: (file: string) => string }} Tree
 *   The tracked files and their text.
 */

/**
 * The import graph, backwards: file to the files that load it.
 * @param {Tree} tree
 */
export function importGraph({ files, read }) {
  const nodes = files.filter(
    (f) => IN_GRAPH.some((re) => re.test(f)) && !TEST.test(f),
  );
  const known = new Set(nodes);
  /** @type {Record<string, unknown>} */
  const entries = JSON.parse(read(`${SVELTE}package.json`)).exports;

  /** @type {(from: string, spec: string) => string | null | undefined} null: outside the graph on purpose */
  const resolve = (from, spec) => {
    const bare = spec.replace(/\?.*$/, "");
    let path;
    if (bare.startsWith(".")) path = posix.join(posix.dirname(from), bare);
    else if (bare === "$kit-blocks") path = `${STORYBOOK}blocks/index.ts`;
    else if (bare.startsWith("$kit/")) path = KIT + bare.slice(5);
    else if (bare.startsWith("$atlas/"))
      path = `${KIT}showcase/${bare.slice(7)}`;
    else if (bare === "@aurora/svelte" || bare.startsWith("@aurora/svelte/")) {
      const to = entryPath(entries, `.${bare.slice("@aurora/svelte".length)}`);
      if (!to) return undefined;
      path = posix.join(SVELTE, to);
    } else return null;
    // Written by kit:gen on every build: rule 3 looks after its readers.
    if (path.startsWith(`${KIT}generated/`)) return null;
    // Another tree (tokens, JSON, scripts): a change there is a full run by path.
    if (
      !/^(packages\/svelte\/src|apps\/docs\/(src|\.storybook|tests\/kit))\//.test(
        path,
      )
    )
      return null;
    if (/\.(json|png|svg|woff2)$/.test(path)) return null;
    const stem = path.replace(/\.js$/, "");
    for (const to of [
      path,
      `${stem}.ts`,
      `${stem}.tsx`,
      `${stem}.svelte`,
      `${stem}/index.ts`,
    ])
      if (known.has(to)) return to;
    return undefined;
  };

  /** @type {Map<string, Set<string>>} */
  const loadedBy = new Map();
  /** @type {Map<string, Set<string>>} */
  const loads = new Map();
  /** @type {string[]} */
  const unresolved = [];
  /** @type {string[]} */
  const readsLibrary = [];
  /** @type {Set<string>} Files something takes types from, and nothing loads. */
  const typesOnly = new Set();
  for (const file of nodes) {
    const src = read(file);
    if (!file.startsWith(`${KIT}handbuch/data/`) && LIBRARY_DATA.test(src))
      readsLibrary.push(file);
    const imports = importsOf(file, src);
    for (const spec of imports.types) {
      const to = resolve(file, spec);
      if (to) typesOnly.add(to);
    }
    for (const spec of imports.loads) {
      const to = resolve(file, spec);
      if (to === undefined) unresolved.push(`${file} imports ${spec}`);
      if (!to) continue;
      if (!loadedBy.has(to)) loadedBy.set(to, new Set());
      /** @type {Set<string>} */ (loadedBy.get(to)).add(file);
      if (!loads.has(file)) loads.set(file, new Set());
      /** @type {Set<string>} */ (loads.get(file)).add(to);
    }
  }
  for (const f of loadedBy.keys()) typesOnly.delete(f);
  return { nodes, known, loadedBy, loads, typesOnly, unresolved, readsLibrary };
}

/**
 * Everything reachable from `starts` along `edges`, the starts included.
 * @param {Iterable<string>} starts
 * @param {Map<string, Set<string>>} edges
 * @param {(file: string) => boolean} [stop] files the walk enters but does not leave
 */
export function reach(starts, edges, stop = () => false) {
  const seen = new Set(starts);
  const queue = [...seen];
  for (let f = queue.pop(); f !== undefined; f = queue.pop()) {
    if (stop(f)) continue;
    for (const next of edges.get(f) ?? [])
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
  }
  return seen;
}

/**
 * @typedef {{ mode: "full", reason: string }
 *   | { mode: "units", titles: string[], specs: string[], share: number, reason: string }} KitUnits
 */

/**
 * @param {Tree & { changed: string[] }} input the changed paths, both sides of a move
 * @returns {KitUnits}
 */
export const kitUnits = ({ files, read, changed }) =>
  kitSelector({ files, read })(changed);

/**
 * The selection over one tree: the graph is read once, then asked per change.
 * @param {Tree} tree
 * @returns {(changed: string[]) => KitUnits}
 */
export function kitSelector({ files, read }) {
  /** @type {(reason: string) => KitUnits} */
  const full = (reason) => ({ mode: "full", reason });
  const tracked = new Set(files);
  const graph = importGraph({ files, read });
  if (graph.unresolved.length) {
    const reason = `an import does not resolve: ${graph.unresolved[0]}`;
    return () => full(reason);
  }

  const pageFiles = graph.nodes.filter(isPage);
  const titles = pageTitles(pageFiles, graph.known, read);
  const untitled = pageFiles.find((f) => !titles.has(f));
  if (untitled) {
    const reason = `${untitled} declares no title the selection can read`;
    return () => full(reason);
  }
  const storiesIn = new Map(
    pageFiles.map((f) => [f, (read(f).match(/<Story[\s>]/g) ?? []).length]),
  );
  const stories = [...storiesIn.values()].reduce((sum, n) => sum + n, 0);
  const everyPage = reach(
    graph.nodes.filter((f) => f.startsWith(STORYBOOK)),
    graph.loads,
    isCatalogue,
  );
  // The doc blocks read generated data too, but show a component's data on
  // its own page.
  const library = [...reach(graph.readsLibrary, graph.loadedBy)].filter(isPage);
  const specs = graph.nodes
    .filter(isSpec)
    .map((file) => ({ file, ...kitSpecShape(read(file)) }));

  /** The pages that show an example: named after the slug or the title's last part. */
  const pagesOfExample = (/** @type {string} */ example) =>
    pageFiles.filter(
      (f) =>
        kebab(titles.get(f)?.split("/").pop() ?? "") === example ||
        new RegExp(`\\bslug:\\s*["']${example}["']`).test(read(f)),
    );

  /** What one changed file reaches, or why it needs the full kit. */
  const reached = (/** @type {string} */ file) => {
    if (NOT_IN_HANDBOOK.some((re) => re.test(file))) return null;
    if (!tracked.has(file)) return `${file} was deleted or moved`;
    if (LIBRARY_INPUT.some((re) => re.test(file))) return library;
    const example = EXAMPLE.exec(file)?.[1];
    if (example) {
      const shown = pagesOfExample(example);
      return shown.length ? shown : `no page shows the example ${example}`;
    }
    if (!graph.known.has(file)) return `${file} is outside the import graph`;
    if (everyPage.has(file)) return `${file} is loaded on every page`;
    const from = reach(
      [file],
      graph.loadedBy,
      isCatalogue(file) ? undefined : isCatalogue,
    );
    const found = [...from].filter((f) => isPage(f) || isSpec(f));
    if (found.length) return found;
    if (ATLAS.some((re) => re.test(file))) return null;
    // An entry module no page loads only passes a component on to apps, and a
    // file of types has nothing to load.
    if (/\/index\.ts$/.test(file) || graph.typesOnly.has(file)) return [];
    return `${file} reaches no page and no spec`;
  };

  return (changed) => {
    /** @type {Set<string>} */
    const hit = new Set();
    let sources = 0;
    for (const file of changed) {
      const found = reached(file);
      if (found === null) continue;
      if (typeof found === "string") return full(found);
      sources += 1;
      for (const f of found) hit.add(f);
    }
    if (sources) for (const f of library) hit.add(f);

    const picked = new Set([...hit].flatMap((f) => titles.get(f) ?? []));
    const slugs = new Set([...picked].map(titleSlug));
    const whole = specs.filter(
      (s) =>
        hit.has(s.file) ||
        (!s.indexDriven &&
          (s.dynamicIds || !s.targets.length
            ? sources > 0
            : s.targets.some((t) => slugs.has(t)))),
    );
    // A title's stories count once, whichever of its files was hit.
    const selected = pageFiles
      .filter((f) => picked.has(titles.get(f) ?? ""))
      .reduce((sum, f) => sum + (storiesIn.get(f) ?? 0), 0);
    return {
      mode: "units",
      titles: [...picked].sort(),
      specs: whole.map((s) => s.file).sort(),
      share: stories ? selected / stories : 1,
      reason: `${sources} changed ${sources === 1 ? "file reaches" : "files reach"} ${picked.size} of ${new Set(titles.values()).size} pages`,
    };
  };
}

/**
 * The title of every page file: a stories file declares its own, an MDX page
 * its own or that of the stories file it documents (`<Meta of={Stories}>`).
 * @param {string[]} pages
 * @param {Set<string>} known
 * @param {(file: string) => string} read
 * @returns {Map<string, string>}
 */
export function pageTitles(pages, known, read) {
  /** @type {Map<string, string>} */
  const titles = new Map();
  for (const file of pages) {
    const src = read(file);
    let title = declaredTitle(src);
    const of = title ? null : /<Meta\s+of=\{(\w+)\}/.exec(src)?.[1];
    if (of) {
      const spec = new RegExp(`import \\* as ${of} from ["']([^"']+)["']`).exec(
        src,
      )?.[1];
      const stories = spec && posix.join(posix.dirname(file), spec);
      if (stories && known.has(stories)) title = declaredTitle(read(stories));
    }
    if (title) titles.set(file, title);
  }
  return titles;
}
