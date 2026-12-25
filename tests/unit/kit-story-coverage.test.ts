// @vitest-environment node
/**
 * Every kit component has a page, or is on a list that can only get shorter.
 *
 * The Kit-Handbuch's whole claim is that it shows the kit — all of it. That
 * claim decays the moment someone adds a component and does not add a page,
 * and nobody notices, because a missing page looks exactly like a page that
 * was never wanted. This test is the difference between the two: a component
 * without a page is red unless a human wrote its name down.
 *
 * THE LIST CAN ONLY SHRINK. An allowlist line whose target now has both a
 * story and an MDX page is ALSO red — with "delete this line". Without that
 * half, the list would quietly outlive the work it was meant to schedule, and
 * in a year it would be a list of components nobody remembers exempting.
 *
 * `*.ts`-only folders (field-class, overlay-motion) are exempt by construction
 * rather than by list: they export class constants and motion values, not
 * components, and they are cited as the owning anatomy on the pages that use
 * them.
 */
import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { KIT_SRC } from "./helpers/source-dirs";
import { hasApp } from "./helpers/scan-roots";

const REPO = resolve(__dirname, "..", "..");
const COMPONENTS = join(REPO, "src", "lib", "components");
/** Aurora's own components, in its package. */
const KIT_COMPONENTS = join(REPO, KIT_SRC, "lib", "components");
const ALLOWLIST = join(__dirname, "kit-story-coverage.allowlist.txt");
/** The application's own lines; the file stays with the application. */
const APP_ALLOWLIST = join(__dirname, "kit-story-coverage.app.allowlist.txt");

const rel = (p: string) => relative(REPO, p).split("\\").join("/");

/**
 * One thing that needs a page: either a folder (its pages sit inside it) or a
 * single file (its pages sit beside it).
 */
interface Target {
  /** The allowlist key and the failure message's subject. */
  key: string;
  /** Where the `.stories.svelte` and `.mdx` must live. */
  dir: string;
  /**
   * For a single file, the stem its pages must carry. For a folder this is
   * only what the failure message SUGGESTS — any stem satisfies a folder, see
   * `coverageOf`.
   */
  stem: string;
  kind: "folder" | "file";
}

function dirsIn(parent: string): string[] {
  if (!existsSync(parent)) return [];
  return readdirSync(parent)
    .map((e) => join(parent, e))
    .filter((p) => statSync(p).isDirectory());
}

function hasSvelte(dir: string): boolean {
  return readdirSync(dir).some(
    (f) =>
      f.endsWith(".svelte") &&
      !f.endsWith(".test.svelte") &&
      !f.endsWith(".showcase.svelte"),
  );
}

/** PascalCase of a kebab folder name: "empty-state" -> "EmptyState". */
function pascal(name: string): string {
  return name
    .split(/[-_]/)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join("");
}

export function targets(): Target[] {
  const out: Target[] = [];

  // 1. Every folder under ui/ that ships a component.
  for (const dir of dirsIn(join(KIT_COMPONENTS, "ui"))) {
    if (!hasSvelte(dir)) continue;
    out.push({
      key: rel(dir),
      dir,
      stem: pascal(basename(dir)),
      kind: "folder",
    });
  }

  // 2. Top-level ui/*.svelte — a component that never grew a folder. A demo is
  //    a helper of the story beside it.
  const uiRoot = join(KIT_COMPONENTS, "ui");
  for (const file of readdirSync(uiRoot)) {
    if (!file.endsWith(".svelte")) continue;
    if (/\.(test|stories|showcase|demo)\.svelte$/.test(file)) continue;
    const full = join(uiRoot, file);
    out.push({
      key: rel(full),
      dir: uiRoot,
      stem: basename(file, ".svelte"),
      kind: "file",
    });
  }

  // The application's own components (a tree with no application has none).
  if (hasApp()) {
    // 2b. product/: the product components that left core keep their
    //     pages, folders and top-level files alike.
    const productRoot = join(COMPONENTS, "product");
    for (const dir of dirsIn(productRoot)) {
      if (!hasSvelte(dir)) continue;
      out.push({
        key: rel(dir),
        dir,
        stem: pascal(basename(dir)),
        kind: "folder",
      });
    }
    for (const file of readdirSync(productRoot)) {
      if (!file.endsWith(".svelte")) continue;
      if (/\.(test|stories|showcase)\.svelte$/.test(file)) continue;
      const full = join(productRoot, file);
      out.push({
        key: rel(full),
        dir: productRoot,
        stem: basename(file, ".svelte"),
        kind: "file",
      });
    }

    // 3. layout/ and charts/ — components the app cannot render a screen without.
    for (const file of readdirSync(join(COMPONENTS, "layout"))) {
      if (!file.endsWith(".svelte")) continue;
      if (/\.(test|stories|showcase)\.svelte$/.test(file)) continue;
      const full = join(COMPONENTS, "layout", file);
      out.push({
        key: rel(full),
        dir: dirname(full),
        stem: basename(file, ".svelte"),
        kind: "file",
      });
    }
    for (const dir of dirsIn(join(COMPONENTS, "charts"))) {
      if (basename(dir).startsWith("_") || !hasSvelte(dir)) continue;
      out.push({
        key: rel(dir),
        dir,
        stem: pascal(basename(dir)),
        kind: "folder",
      });
    }

    // 4. The named admin/files items the brief puts in scope. Listed by hand
    //    ON PURPOSE: admin/ is full of screens, and a screen is not a kit
    //    component. Widening this to a glob would make the guard demand pages
    //    for things the handbook has no business documenting.
    for (const p of [
      "admin/YearMenu.svelte",
      "admin/inbox/DecisionBand.svelte",
      "admin/members/BeitragCell.svelte",
      "admin/members/BeitragCellDialog.svelte",
      "admin/members/CellPopover.svelte",
      "admin/members/MemberMatrixRows.svelte",
      "files/BelegViewer.svelte",
    ]) {
      const full = join(COMPONENTS, p);
      if (!existsSync(full)) continue;
      out.push({
        key: rel(full),
        dir: dirname(full),
        stem: basename(full, ".svelte"),
        kind: "file",
      });
    }
  }

  return out.sort((a, b) => a.key.localeCompare(b.key));
}

/**
 * A target is covered when a story and a page sit beside each other.
 *
 * For a FOLDER the pair may carry ANY stem, and that is a ruling, not laziness.
 * Deriving the expected name from the folder demanded `ListToolbar.mdx` from
 * `ui/list-toolbar` — a component DELETED:142, whose folder
 * now holds ListHead and SelectionBar. The line could never be removed from the
 * allowlist, which is the exact opposite of "the list can only shrink". Every
 * other folder passed only because its name happened to match its component;
 * `multiselect-chip` emits `data-slot="filter-chip"` and `money/` exports
 * `formatMoney`, so the coincidence was never the rule.
 *
 * It stays strict: a folder with a story and no page is still red, and so is a
 * folder with neither. For a single FILE the stem is the file's own name, which
 * is not a guess about anything.
 */
export function coverageOf(target: Target): { story: boolean; doc: boolean } {
  const files = existsSync(target.dir) ? readdirSync(target.dir) : [];
  if (target.kind === "file") {
    return {
      story: files.includes(`${target.stem}.stories.svelte`),
      doc: files.includes(`${target.stem}.mdx`),
    };
  }
  const stems = files
    .filter((f) => f.endsWith(".stories.svelte"))
    .map((f) => f.slice(0, -".stories.svelte".length));
  return {
    story: stems.length > 0,
    doc: stems.some((stem) => files.includes(`${stem}.mdx`)),
  };
}

/** Allowlist keys, comments and blank lines stripped. */
export function allowlist(): string[] {
  return [
    ALLOWLIST,
    // the application's lines mean nothing in a tree without one
    ...(hasApp() ? [APP_ALLOWLIST] : []),
  ].flatMap((file) =>
    readFileSync(file, "utf8")
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith("#")),
  );
}

describe("kit story coverage", () => {
  const all = targets();
  const allowed = new Set(allowlist());

  it("finds the kit at all — a guard over an empty list proves nothing", () => {
    // Without this, a rename of src/lib/components would turn the whole file
    // green by finding nothing to check.
    expect(all.length).toBeGreaterThan(40);
    expect(all.map((t) => t.key)).toContain(
      "packages/svelte/src/lib/components/ui/button",
    );
  });

  it("every kit component has a .stories.svelte and an .mdx, or a line on the list", () => {
    const missing = all
      .filter((t) => !allowed.has(t.key))
      .map((t) => ({ target: t, cover: coverageOf(t) }))
      .filter(({ cover }) => !cover.story || !cover.doc)
      .map(({ target, cover }) =>
        target.kind === "file"
          ? `${target.key} — missing ${[
              cover.story ? null : `${target.stem}.stories.svelte`,
              cover.doc ? null : `${target.stem}.mdx`,
            ]
              .filter(Boolean)
              .join(" + ")}`
          : `${target.key} — needs a <Stem>.stories.svelte with a <Stem>.mdx beside it (any stem; ${target.stem} is only the obvious one)`,
      );

    expect(
      missing,
      `Add the page, or add the key to tests/unit/kit-story-coverage.allowlist.txt in YOUR lane's section:\n${missing.join("\n")}`,
    ).toEqual([]);
  });

  it("the allowlist only ever shrinks — a covered target may not stay on it", () => {
    const byKey = new Map(all.map((t) => [t.key, t]));
    const stale = [...allowed].filter((key) => {
      const target = byKey.get(key);
      if (!target) return true; // the component is gone; so should the line be
      const cover = coverageOf(target);
      return cover.story && cover.doc;
    });

    expect(
      stale,
      `These lines have done their job. Delete them from tests/unit/kit-story-coverage.allowlist.txt:\n${stale.join("\n")}`,
    ).toEqual([]);
  });
});

/**
 * List surfaces show their four hard states.
 *
 * A list page is judged by what it shows when there is nothing to list, when
 * it is still loading, when the load failed and when a filter matched nothing
 * ("Leere Zustände?"). The States story of each list surface
 * marks one frame per state with `data-state-frame="…"`, so the check reads
 * markup, not captions.
 *
 * The surfaces are DISCOVERED, not listed: every story file whose title's
 * last segment is a list page or ends in "List" or "Strip" (Patterns/List
 * page, EntityList, StatCardStrip). A new list surface is held from its first
 * commit. The allowlist names the surfaces still missing frames, must be a
 * subset of what discovery finds, and can only shrink.
 */
// A BarList compares a few figures its card already has. It loads, but it
// holds no records that could be missing, filtered away or fail on their own.
const LIST_TITLE = /(?:^List page|(?<!^Bar)List|Strip)$/;

function discoverListSurfaces(): string[] {
  const out: string[] = [];
  const walkStories = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walkStories(full);
      else if (name.endsWith(".stories.svelte")) {
        const title = /\btitle:\s*["'`]([^"'`]+)["'`]/.exec(
          readFileSync(full, "utf8"),
        )?.[1];
        const last = title?.split("/").pop() ?? "";
        if (LIST_TITLE.test(last)) out.push(relative(REPO, full));
      }
    }
  };
  if (hasApp()) walkStories(join(REPO, "src", "lib"));
  // Aurora's stories, in its package, and the Handbuch's own
  // patterns, in its docs app.
  walkStories(join(REPO, KIT_SRC, "lib"));
  walkStories(join(REPO, "apps", "docs", "src", "lib"));
  return out.sort();
}

const LIST_SURFACES = discoverListSurfaces();
const STATE_FRAMES = ["loading", "empty", "error", "no-results"] as const;
/** Surfaces still without all four frames. Shrink only. */
const STATE_FRAME_ALLOWLIST = new Set([
  "apps/docs/src/lib/kit/patterns/ListPage.stories.svelte",
  "packages/svelte/src/lib/components/ui/entity-row/EntityList.stories.svelte",
  "packages/svelte/src/lib/components/ui/stat-card/StatCardStrip.stories.svelte",
]);

function missingFrames(file: string): string[] {
  const text = readFileSync(join(REPO, file), "utf8");
  return STATE_FRAMES.filter(
    (s) => !new RegExp(`data-state-frame=["'{]?${s}["'}]?`).test(text),
  );
}

describe("list surfaces show loading, empty, error and no-results", () => {
  it("discovery finds the list surfaces, and the allowlist names only those", () => {
    expect(LIST_SURFACES).toContain(
      "apps/docs/src/lib/kit/patterns/ListPage.stories.svelte",
    );
    expect(
      [...STATE_FRAME_ALLOWLIST].filter(
        (f) => !LIST_SURFACES.includes(f) || !existsSync(join(REPO, f)),
      ),
    ).toEqual([]);
  });

  it("each list surface marks all four state frames, or is on the allowlist", () => {
    const missing = LIST_SURFACES.filter((f) => !STATE_FRAME_ALLOWLIST.has(f))
      .map((f) => ({ f, gaps: missingFrames(f) }))
      .filter(({ gaps }) => gaps.length > 0)
      .map(({ f, gaps }) => `${f}: no data-state-frame for ${gaps.join(", ")}`);
    expect(missing).toEqual([]);
  });

  it("the state-frame allowlist only shrinks", () => {
    const done = [...STATE_FRAME_ALLOWLIST].filter(
      (f) => missingFrames(f).length === 0,
    );
    expect(
      done,
      `All four frames are there — remove from STATE_FRAME_ALLOWLIST:\n${done.join("\n")}`,
    ).toEqual([]);
  });
});
