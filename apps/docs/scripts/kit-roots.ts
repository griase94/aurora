/**
 * The trees the docs generators read, in one place.
 *
 * The generators (kit-gen, kit-index, the Atlas inventory, the budget check)
 * measure the KIT: its packages, this docs app and the example apps. A
 * consuming app's sources and tests are read only when a maintainer asks for
 * them with `KIT_APP_ROOT=<path>` AND the folder exists; the monorepo's root
 * scripts set it, so internal builds keep their caller lists. Without it the
 * adoption of the kit by real apps comes from `apps/docs/data/adoption.json`
 * (see `adoption()`), a snapshot of counts with no paths in it.
 *
 * No generator reads an app's `src/` or `tests/` except through this module.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** The repository the kit lives in (this file is apps/docs/scripts/kit-roots.ts). */
export const REPO = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../..",
);
/** The docs app. */
export const DOCS = join(REPO, "apps", "docs");
/** `apps/docs/kit.config.json`: the settings a repo of the kit may change. */
export const CONFIG_PATH = join(DOCS, "kit.config.json");
/** `apps/docs/data/adoption.json`: what consuming apps use, as counts. */
export const ADOPTION_PATH = join(DOCS, "data", "adoption.json");

export interface KitConfig {
  /**
   * The first day of the kit's history (YYYY-MM-DD): a component's page lists
   * the commits since, and counts those before. `KIT_ERA` overrides it.
   */
  era: string;
  /** The kit's own trees, relative to the repo. */
  roots: string[];
  /**
   * The kit's tests (and their helpers) that live at the repo root rather
   * than in its trees (relative paths; `*` matches within one path segment).
   * They belong to the kit: its tests count as its guards, never as a
   * consuming app's tests, and a public file may name them.
   */
  rootTests: string[];
}

const DEFAULT_CONFIG: KitConfig = {
  era: "2026-10-06",
  roots: ["packages", "apps/docs", "examples"],
  rootTests: [],
};

/** The kit's settings, `KIT_ERA` over the file over the defaults. */
export function kitConfig(
  env: Record<string, string | undefined> = process.env,
  file: string = CONFIG_PATH,
): KitConfig {
  const own = existsSync(file)
    ? (JSON.parse(readFileSync(file, "utf8")) as Partial<KitConfig>)
    : {};
  const era = env["KIT_ERA"] || own.era || DEFAULT_CONFIG.era;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(era))
    throw new Error(`kit era must be YYYY-MM-DD, got ${JSON.stringify(era)}`);
  return {
    era,
    roots: own.roots ?? DEFAULT_CONFIG.roots,
    rootTests: own.rootTests ?? DEFAULT_CONFIG.rootTests,
  };
}

/** A `rootTests` pattern as a regular expression over a repo path. */
export function rootTestPattern(glob: string): RegExp {
  const body = glob
    .split("*")
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join("[^/]*");
  return new RegExp(`^${body}$`);
}

/** Whether a repo path (relative, `/` separated) is one of the kit's root tests. */
export function isKitRootTest(
  path: string,
  config: KitConfig = kitConfig(),
): boolean {
  return config.rootTests.some((g) => rootTestPattern(g).test(path));
}

/** The kit's root tests present in the repo, absolute. */
export function kitRootTests(
  repo: string = REPO,
  config: KitConfig = kitConfig(),
): string[] {
  const out = new Set<string>();
  for (const glob of config.rootTests) {
    const dir = join(repo, dirname(glob));
    if (!existsSync(dir)) continue;
    const re = rootTestPattern(glob);
    for (const name of readdirSync(dir))
      if (re.test(`${dirname(glob)}/${name}`)) out.add(join(dir, name));
  }
  return [...out].sort();
}

/** The kit's own trees, absolute. */
export function kitRoots(repo: string = REPO): string[] {
  return kitConfig().roots.map((r) => join(repo, r));
}

/**
 * The consuming app the generators may read, absolute, or null.
 *
 * Asked for with `KIT_APP_ROOT` (absolute, or relative to the working
 * directory) and present: a folder with a `src/` in it. Asked for but absent
 * is no error (a public checkout of the kit runs the same scripts) and reads
 * as no app, with a warning on stderr (once per root) so a mistyped path does
 * not pass for a deliberate kit-only run.
 */
export function appRoot(
  env: Record<string, string | undefined> = process.env,
  cwd: string = process.cwd(),
  warn: (message: string) => void = warnOnce,
): string | null {
  const asked = env["KIT_APP_ROOT"];
  if (!asked) return null;
  const root = isAbsolute(asked) ? asked : resolve(cwd, asked);
  if (existsSync(join(root, "src"))) return root;
  warn(
    `KIT_APP_ROOT=${asked}: no src/ at ${root}, so no app is read (the kit's own trees and the adoption snapshot only)`,
  );
  return null;
}

const warned = new Set<string>();
function warnOnce(message: string) {
  if (warned.has(message)) return;
  warned.add(message);
  console.warn(message);
}

/** The app's `src/`, or null when no app is read. */
export function appSrc(root: string | null = appRoot()): string | null {
  return root ? join(root, "src") : null;
}

/** The app's `src/lib`, or null when no app is read. */
export function appLib(root: string | null = appRoot()): string | null {
  return root ? join(root, "src", "lib") : null;
}

/**
 * Where the app keeps tests: its `tests/` and the tests beside its sources.
 * Empty when no app is read.
 */
export function appTestRoots(root: string | null = appRoot()): string[] {
  return root ? [join(root, "tests"), join(root, "src")] : [];
}

/**
 * Whether a repo path (relative, `/` separated) belongs to the kit: one of its
 * trees, or one of its root tests.
 */
export function inKit(path: string, config: KitConfig = kitConfig()): boolean {
  return (
    config.roots.some((r) => path === r || path.startsWith(`${r}/`)) ||
    isKitRootTest(path, config)
  );
}

/** A path relative to the repo, `/` separated. */
export function repoPath(abs: string, repo: string = REPO): string {
  return relative(repo, abs).split("\\").join("/");
}

// ── adoption ───────────────────────────────────────────────────────────────

/** One consuming app's use of one component target. */
export interface AdoptionCount {
  /** Files of the app that import the target (kit:gen's caller rule). */
  callSites: number;
  /** Distinct route folders among them (the screens it is on). */
  screens: number;
  /** Test files of the app that import it (they hold it in place). */
  tests: number;
}

/**
 * `apps/docs/data/adoption.json`. Keys are kit targets (repo paths under
 * `packages/`); consumers are anonymous (`app-1`). No file path, no name of
 * an app and no route string is recorded.
 */
export interface AdoptionSnapshot {
  $schema?: string;
  schemaVersion: 1;
  /** Passed in by whoever regenerates it (`pnpm kit:adoption`), never the clock. */
  generated: string;
  consumers: string[];
  /** Per kit target, per consumer. */
  components: Record<string, Record<string, AdoptionCount>>;
  /**
   * Per component NAME (as imported), per consumer: call sites only. Atlas
   * grades each component of a folder that holds several by its name.
   */
  names?: Record<string, Record<string, number>>;
}

/** The snapshot, or null when the repo has none. */
export function readAdoption(
  file: string = ADOPTION_PATH,
): AdoptionSnapshot | null {
  if (!existsSync(file)) return null;
  const data = JSON.parse(readFileSync(file, "utf8")) as AdoptionSnapshot;
  if (data.schemaVersion !== 1)
    throw new Error(
      `${repoPath(file)}: schemaVersion ${String(data.schemaVersion)} is not 1`,
    );
  return data;
}

/** What to do when a run reads no app and the repo has no snapshot. */
export const NO_ADOPTION_HINT =
  "run `pnpm kit:adoption` in a checkout that has a consuming app, set KIT_APP_ROOT to an app, or set KIT_NO_ADOPTION=1 to grade the kit on its own evidence alone";

/**
 * The snapshot a run without an app grades adoption from. A missing file is
 * an error unless `KIT_NO_ADOPTION=1` says the run means it: without the
 * snapshot every component would lose its apps' callers and tests, and the
 * generated levels would be wrong without a word.
 */
export function requireAdoption(
  env: Record<string, string | undefined> = process.env,
  file: string = ADOPTION_PATH,
): AdoptionSnapshot | null {
  if (existsSync(file)) return readAdoption(file);
  if (env["KIT_NO_ADOPTION"] === "1") return null;
  throw new Error(`no ${repoPath(file)}: ${NO_ADOPTION_HINT}`);
}

/** A target's counts summed over every consumer in the snapshot. */
export function adoptionOf(
  snapshot: AdoptionSnapshot | null,
  target: string,
): AdoptionCount {
  const sum: AdoptionCount = { callSites: 0, screens: 0, tests: 0 };
  for (const c of Object.values(snapshot?.components[target] ?? {})) {
    sum.callSites += c.callSites;
    sum.screens += c.screens;
    sum.tests += c.tests;
  }
  return sum;
}

/** A component name's call sites summed over every consumer in the snapshot. */
export function adoptedByName(
  snapshot: AdoptionSnapshot | null,
  name: string,
): number {
  return Object.values(snapshot?.names?.[name] ?? {}).reduce(
    (n, c) => n + c,
    0,
  );
}

/**
 * Fails with a message that names the first missing file of `relPaths`
 * (repo paths of the kit's own test helpers, `tests/unit/helpers/*`) instead
 * of a bare "Cannot find module". The helpers move with the kit; a helper
 * that imports another needs both, so a caller names every file it reaches.
 */
export function requireKitFiles(
  relPaths: string[],
  why: string,
  repo: string = REPO,
): void {
  for (const relPath of relPaths) {
    const abs = join(repo, relPath);
    if (![abs, abs.replace(/\.js$/, ".ts")].some((f) => existsSync(f)))
      throw new Error(
        `kit:gen needs ${relPath} (${why}); it moves with the kit: copy it from the kit's repository`,
      );
  }
}

/** A module from the kit's own test helpers, after `requireKitFiles`. */
export async function kitHelper<T>(
  relPath: string,
  why: string,
  alsoNeeds: string[] = [],
): Promise<T> {
  requireKitFiles([relPath, ...alsoNeeds], why);
  return (await import(join(REPO, relPath))) as T;
}
