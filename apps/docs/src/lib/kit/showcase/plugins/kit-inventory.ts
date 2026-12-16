// virtual:kit-inventory: what exists on disk, decided at build time.
//
// A FILE LISTING, not a lazy import.meta.glob: a lazy glob would still make
// Vite bundle every component (and inline all of them in single-file mode).
// The listing gives the register (every public component, internals folded
// under their parent) and the build stamp. Everything the kit MEASURES about
// a component (status rung, guards, callers, history, token lines) is read
// from kit:gen's output (apps/docs/src/lib/kit/generated/*.json), never measured twice.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { basename, join, relative } from "node:path";
import type { Plugin } from "vite";
import {
  inHandbook,
  onlyKitInternal,
  storyFacts,
} from "../../../../../scripts/kit-index";
// The date engine itself, not the app's year module: this plugin runs in
// Vite's config loader, which resolves no aliases, and the app now reaches
// the engine as `@aurora/svelte/date` (app#646).
import { ymdIn } from "../../../../../../../packages/svelte/src/lib/engines/date/zone";
import {
  countsAsGap,
  ladderRung,
  ladderStatus,
  type LadderInput,
} from "../../status-ladder";
import { COMPONENT_ROOTS } from "./showcase-index";

export type KitArea = "ui" | "layout" | "charts";

export interface RegisterRow {
  /** Stable English kebab slug; never localised. */
  slug: string;
  /** Human component name (PascalCase, as imported). */
  name: string;
  /** Repo-relative path of the component file. */
  file: string;
  /** Repo-relative target (folder or lone file) the coverage guard counts. */
  target: string;
  area: KitArea;
  /** Internals folded under this component (dialog-portal, sheet-trigger…). */
  internals: string[];
  /** The Handbook (Storybook) docs id, from the stories file's title. */
  handbook?: string;
  /**
   * Its own rung inputs, when its target folder holds more than one
   * component (list-toolbar holds ListHead, SortButton and more,
   * stat-card StatCard and StatCardStrip). kit:gen measures a target, so
   * without this every component in the folder wore the folder's callers
   * and the sibling's gaps. Callers are the app files importing it by name
   * (kit-usage), gaps the dated gaps on its own Handbuch page, guards the
   * folder's guard tests that name this component (MembersBulkBar listed every list-toolbar test and none of its own).
   */
  own?: OwnRung;
  /**
   * The public build's stand-in for `own` (KIT_PUBLIC=1): this component's
   * public level only, Stable or Beta in the ladder's word "unverified". The
   * rung's evidence (callers, guards, reasons) is the maintainers' and ships
   * in internal builds only.
   */
  level?: "stable" | "unverified";
  /**
   * Public builds: the component has no story of its own, so its Handbook
   * link opens its folder's shared page (a structural fact, not evidence;
   * internal builds read it from `own.story`).
   */
  noStory?: true;
}

/** A component's own rung inputs (internal builds). */
export interface OwnRung {
  story: boolean;
  gaps: number;
  callers: string[];
  /** Apps' call sites of its name from the adoption snapshot (no files known). */
  adopted?: number;
  guards: string[];
}

/** The status a component of a shared folder earns on the ladder: its own story, gaps and callers, its folder's tests. */
export function ownStatus(
  folder: Omit<LadderInput, "hasStory" | "gaps" | "callers">,
  own: OwnRung,
): "stable" | "gap" | "unverified" {
  return ladderStatus(
    ladderRung({
      ...folder,
      hasStory: own.story,
      gaps: own.gaps,
      callers: own.callers.length + (own.adopted ?? 0),
    }),
  );
}

/** kit:gen's status row as the inventory reads it: full (internal) or the public stand-in. */
interface StatusFile {
  folder: string;
  status: string;
  guards?: string[];
  hasLocalTest?: boolean;
  consumerTests?: number;
  /** Public stand-in: the level of each component of a shared folder, by file. */
  parts?: Record<string, "stable" | "unverified">;
}

/** What the register reads from kit:gen; by default its generated files. */
export interface RegisterData {
  usage: Map<string, { callers: string[]; adopted?: number }>;
  status: StatusFile[];
}

/** The public level of a full status. */
const level = (s: string): "stable" | "unverified" =>
  s === "stable" ? "stable" : "unverified";

export interface HistoryEntry {
  date: string;
  subject: string;
  sha: string;
}

/** The register and the stamp: in the first load (the index, the colophon). */
export interface KitInventory {
  targets: string[];
  register: RegisterRow[];
  /**
   * An app's stylesheet imports, in order, as the kit's reference example
   * writes them (examples/sveltekit/src/app.css): the published entries, never
   * a path into a monorepo.
   */
  appImports: string[];
  build: { sha: string; at: string };
}

const AREAS: KitArea[] = ["ui", "layout", "charts"];

export function pascal(base: string): string {
  return base
    .split(/[-_]/)
    .filter(Boolean)
    .map((s) => s[0]!.toUpperCase() + s.slice(1))
    .join("");
}
export function kebab(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1-$2")
    .toLowerCase();
}

// A story demo (`<Name>.demo.svelte`) holds a page's stills and sheets for
// its stories alone: a page beside the component, never a component.
const isComponent = (f: string) =>
  f.endsWith(".svelte") &&
  !f.endsWith(".test.svelte") &&
  !f.endsWith(".stories.svelte") &&
  !f.endsWith(".showcase.svelte") &&
  !f.endsWith(".demo.svelte");

/**
 * A story or Handbuch helper beside a component (ToastSpecimen, a
 * deprecated shim listed once elsewhere) says so in its
 * first lines with `@kit-internal: <why>`. It is not a component a builder
 * picks, so the register and the Status board skip it.
 */
export const KIT_INTERNAL = "@kit-internal";
function internal(path: string): boolean {
  try {
    return readFileSync(path, "utf8").slice(0, 600).includes(KIT_INTERNAL);
  } catch {
    return false;
  }
}

/** Every coverage target: a component folder, or a lone component file. Shared helper folders (`_shared`) hold no component. */
export function listTargets(
  repo: string,
  roots: readonly string[] = COMPONENT_ROOTS,
): string[] {
  const out: string[] = [];
  for (const area of AREAS)
    for (const root of roots) {
      const dir = join(repo, root, area);
      if (!existsSync(dir)) continue;
      for (const f of readdirSync(dir).sort()) {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) {
          if (readdirSync(p).some(isComponent) && !onlyKitInternal(p))
            out.push(relative(repo, p) + "/");
        } else if (isComponent(f)) {
          out.push(relative(repo, p));
        }
      }
    }
  return out;
}

export function buildRegister(
  repo: string,
  data: RegisterData = readData(repo),
  publicBuild: boolean = process.env["KIT_PUBLIC"] === "1",
  roots: readonly string[] = COMPONENT_ROOTS,
): RegisterRow[] {
  const rows: RegisterRow[] = [];
  for (const target of listTargets(repo, roots)) {
    const area = target.split("/")[3] as KitArea;
    if (target.endsWith("/")) {
      const dir = join(repo, target);
      const files = readdirSync(dir)
        .filter((f) => isComponent(f) && !internal(join(dir, f)))
        .sort();
      const bases = files.map((f) => f.replace(/\.svelte$/, ""));
      const internalOf = (b: string) =>
        bases.find((o) => o !== b && b.startsWith(o + "-"));
      for (const f of files) {
        const b = f.replace(/\.svelte$/, "");
        if (internalOf(b)) continue;
        rows.push({
          slug: "",
          name: pascal(b),
          file: target + f,
          target,
          area,
          internals: bases
            .filter((o) => internalOf(o) === b)
            .map((o) => o + ".svelte"),
        });
      }
    } else {
      if (internal(join(repo, target))) continue;
      const b = basename(target).replace(/\.svelte$/, "");
      rows.push({
        slug: "",
        name: pascal(b),
        file: target,
        target,
        area,
        internals: [],
      });
    }
  }
  // Slugs: kebab of the name; a name that occurs twice is prefixed by its
  // folder, unless the folder already IS that name.
  const count = new Map<string, number>();
  for (const r of rows) count.set(r.name, (count.get(r.name) ?? 0) + 1);
  for (const r of rows) {
    const k = kebab(r.name);
    const folder = r.target.endsWith("/") ? basename(r.target) : "";
    r.slug =
      (count.get(r.name) ?? 0) > 1 && folder && folder !== k
        ? `${folder}-${k}`
        : k;
  }
  const pages = new Map(
    storyFacts()
      .filter((f) => (f.mdx || f.autodocs) && inHandbook(f.file))
      .map((f) => [f.file, f.docsId]),
  );
  for (const r of rows) r.handbook = handbookId(r, pages);
  const perTarget = new Map<string, number>();
  for (const r of rows)
    perTarget.set(r.target, (perTarget.get(r.target) ?? 0) + 1);
  const facts = storyFacts();
  const usage = data.usage;
  const statusBy = new Map(
    data.status.map((r) => [r.folder.replace(/\/$/, ""), r]),
  );
  const text = new Map<string, string>();
  const read = (f: string) => {
    if (!text.has(f))
      text.set(
        f,
        existsSync(join(repo, f)) ? readFileSync(join(repo, f), "utf8") : "",
      );
    return text.get(f)!;
  };
  for (const r of rows) {
    if ((perTarget.get(r.target) ?? 0) < 2) continue;
    const kit = statusBy.get(r.target.replace(/\/$/, ""));
    // The public stand-in already says each part's level (kit:gen KIT_PUBLIC=1).
    const story = ownStory(r, facts);
    if (kit && !kit.guards) {
      r.level = kit.parts?.[r.file] ?? level(kit.status);
      if (!story) r.noStory = true;
      continue;
    }
    const named = new RegExp(`\\b${r.name}\\b`);
    const use = usage.get(r.name);
    const own: OwnRung = {
      story: !!story,
      // Counted as kit:gen counts a folder's: dated gaps, never notes.
      gaps: story ? story.knownIssues.filter(countsAsGap).length : 0,
      callers: use?.callers ?? [],
      ...(use?.adopted ? { adopted: use.adopted } : {}),
      guards: (kit?.guards ?? []).filter((g) => named.test(read(g))),
    };
    if (publicBuild && kit) {
      if (!story) r.noStory = true;
      r.level = level(
        ownStatus(
          {
            hasLocalTest: kit.hasLocalTest ?? false,
            guards: kit.guards ?? [],
            consumerTests: kit.consumerTests ?? 0,
          },
          own,
        ),
      );
    } else r.own = own;
  }
  return rows;
}

/**
 * Each part's public level, for kit:gen's public stand-in rows: the register
 * computed from the full data, reduced to target → file → level.
 */
export function partLevels(
  repo: string,
  data: RegisterData,
): Map<string, Record<string, "stable" | "unverified">> {
  const out = new Map<string, Record<string, "stable" | "unverified">>();
  for (const r of buildRegister(repo, data, true)) {
    if (!r.level) continue;
    const t = r.target.replace(/\/$/, "");
    out.set(t, { ...out.get(t), [r.file]: r.level });
  }
  return out;
}

/** kit:gen's usage and status files, or none before the first kit:gen. */
function readData(
  repo: string,
  dir = join(repo, "apps/docs/src/lib/kit/generated"),
): RegisterData {
  const f = join(dir, "kit-status.json");
  return {
    usage: readUsage(dir),
    status: existsSync(f)
      ? (JSON.parse(readFileSync(f, "utf8")) as StatusFile[])
      : [],
  };
}

/** The stories file that documents exactly this component (same folder, same stem). */
function ownStory<T extends { file: string }>(
  r: RegisterRow,
  facts: T[],
): T | undefined {
  const dir = r.file.slice(0, r.file.lastIndexOf("/"));
  const base = basename(r.file)
    .replace(/\.svelte$/, "")
    .toLowerCase();
  return facts.find(
    (f) =>
      f.file.startsWith(dir + "/") &&
      !f.file.slice(dir.length + 1).includes("/") &&
      basename(f.file, ".stories.svelte").toLowerCase() === base,
  );
}

/** kit:gen's callers by component name (kit-usage.json), empty before the first kit:gen. */
function readUsage(
  dir: string,
): Map<string, { callers: string[]; adopted?: number }> {
  try {
    const rows = JSON.parse(
      readFileSync(join(dir, "kit-usage.json"), "utf8"),
    ) as { component: string; callers: string[]; adopted?: number }[];
    return new Map(rows.map((u) => [u.component, u]));
  } catch {
    return new Map();
  }
}

/**
 * The Handbuch page of a component: the docs id kit:gen gives the stories file
 * beside it (apps/docs/scripts/kit-index.ts, one sanitiser for both sites), only when
 * that file really has a docs page (an MDX page or autodocs).
 */
function handbookId(
  r: RegisterRow,
  pages: Map<string, string>,
): string | undefined {
  const dir = r.file.slice(0, r.file.lastIndexOf("/"));
  const base = basename(r.file)
    .replace(/\.svelte$/, "")
    .toLowerCase();
  const own = [...pages.keys()].filter(
    (f) => f.startsWith(dir + "/") && !f.slice(dir.length + 1).includes("/"),
  );
  const hit =
    own.find((f) => basename(f, ".stories.svelte").toLowerCase() === base) ??
    (r.target.endsWith("/") && own.length === 1 ? own[0] : undefined);
  return hit ? pages.get(hit) : undefined;
}

function git(repo: string, args: string[]): string {
  try {
    return execFileSync("git", args, {
      cwd: repo,
      maxBuffer: 64 * 1024 * 1024,
    }).toString();
  } catch {
    return "";
  }
}

/** Every commit reachable from a remote branch: shared history, not local scaffolding. */
function remoteShas(repo: string): Set<string> {
  return new Set(
    git(repo, ["rev-list", "--remotes"]).split("\n").filter(Boolean),
  );
}

/**
 * The build stamp names the newest SHARED commit the tree is built from, so a
 * local scaffolding commit (the showcase baseline, a spike) never appears as
 * if it were history.
 */
export function buildSha(
  repo: string,
  shared: Set<string>,
  env: Record<string, string | undefined> = process.env,
): string {
  for (const sha of git(repo, ["rev-list", "--max-count=400", "HEAD"]).split(
    "\n",
  )) {
    if (sha && shared.has(sha)) return sha.slice(0, 8);
  }
  // A Vercel checkout has no remote-tracking refs, but names its commit.
  const vercel = env["VERCEL_GIT_COMMIT_SHA"];
  if (vercel) return vercel.slice(0, 8);
  return "unknown";
}

/** The kit's reference example of an app stylesheet: the published entries, in order. */
export const EXAMPLE_APP_CSS = "examples/sveltekit/src/app.css";

/** Every `@import "…"` of the reference example's app.css, in order. */
export function appImports(
  repo: string,
  file: string = join(repo, EXAMPLE_APP_CSS),
): string[] {
  const css = readFileSync(file, "utf8");
  return [...css.matchAll(/^@import\s+["']([^"']+)["']\s*;/gm)].map(
    (m) => m[1]!,
  );
}

/** "YYYY-MM-DD HH:MM" in Berlin, for the colophon's build stamp. */
function berlinStamp(d: Date): string {
  const hm = new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(d);
  return `${ymdIn(d, "Europe/Berlin")} ${hm}`;
}

export function kitInventory(opts: {
  repo: string;
  /** Repo-relative component folders; default COMPONENT_ROOTS. */
  componentRoots?: readonly string[];
  /** The reference app stylesheet (absolute); default EXAMPLE_APP_CSS. */
  exampleAppCss?: string;
  /** The public build: register rows carry the public stand-in, not callers or guards. */
  public?: boolean;
  /** kit:gen's output folder (absolute); default this repository's. */
  factsDir?: string;
}): Plugin {
  const INV = "virtual:kit-inventory";
  let cache: KitInventory | null = null;
  const build = (): KitInventory => ({
    targets: listTargets(opts.repo, opts.componentRoots),
    appImports: appImports(opts.repo, opts.exampleAppCss),
    register: buildRegister(
      opts.repo,
      readData(opts.repo, opts.factsDir),
      opts.public,
      opts.componentRoots,
    ),
    build: {
      sha: buildSha(opts.repo, remoteShas(opts.repo)),
      // Europe/Berlin, like the app and the commit dates beside it; the UTC
      // stamp read as a day before the newest History entry. The day comes
      // from the app's one Berlin-today, the clock time beside it.
      at: berlinStamp(new Date()),
    },
  });
  return {
    name: "kit-inventory",
    resolveId(id) {
      return id === INV ? "\0" + id : null;
    },
    load(id) {
      if (id !== "\0" + INV) return null;
      cache ??= build();
      return `export default ${JSON.stringify(cache)};`;
    },
  };
}
