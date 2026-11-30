/**
 * Atlas coverage guard (fast lane; reads from disk, so it is never
 * narrowed by --changed).
 *
 * 1. Every component folder or lone component under ui/, layout/ and charts/
 *    has a *.showcase.svelte entry, or a line on the allowlist.
 * 2. The allowlist only shrinks: a covered target still listed is red
 *    ("delete these lines"), and so is a line naming something gone.
 * 3. Every entry's `source` exists; every `id` is unique and kebab-case.
 * 4. Every entry's `group` is in groups.ts.
 * 5. Every register component is on show: an entry's own page or a part of
 *    one, so Status never counts a component as "Not on show yet".
 */
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import {
  buildRegister,
  listTargets,
} from "../../apps/docs/src/lib/kit/showcase/plugins/kit-inventory";
import { GROUPS } from "../../apps/docs/src/lib/kit/showcase/groups";
import { COMPONENT_ROOTS } from "../../apps/docs/src/lib/kit/showcase/plugins/showcase-index";

const REPO = resolve(__dirname, "..", "..");
const ALLOWLIST = join(__dirname, "kit-showcase-coverage.allowlist.txt");

function walk(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    // `_sentinel.showcase.svelte` is the app.css fence's test fixture, not an entry.
    else if (f.endsWith(".showcase.svelte") && !f.startsWith("_")) out.push(p);
  }
  return out;
}

export interface EntryFacts {
  file: string;
  id: string;
  source: string;
  group: string;
}

export function readEntries(repo = REPO): EntryFacts[] {
  // The app's components and Aurora's, in its package.
  return COMPONENT_ROOTS.filter((r) => existsSync(join(repo, r)))
    .flatMap((r) => walk(join(repo, r)))
    .map((file) => {
      const src = readFileSync(file, "utf8");
      const pick = (k: string) =>
        new RegExp(`\\b${k}:\\s*"([^"]+)"`).exec(src)?.[1] ?? "";
      return {
        file: relative(repo, file),
        id: pick("id"),
        source: pick("source"),
        group: pick("group"),
      };
    });
}

export function readAllowlist(path = ALLOWLIST): string[] {
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8")
    .split("\n")
    .map((l) => l.replace(/#.*$/, "").trim())
    .filter(Boolean);
}

/** The whole verdict, as data, so the planted red/green proofs can reuse it. */
export function coverage(repo = REPO, allow = readAllowlist()) {
  // `_shared/` folders hold a family's internals (format helpers, the
  // charts' axis and legend pieces): no component of their own, each piece
  // is shown as a part of the entries that use it.
  const targets = listTargets(repo).filter((t) => !/\/_shared\/$/.test(t));
  const entries = readEntries(repo);
  const covered = new Set(
    targets.filter((t) =>
      entries.some((e) =>
        t.endsWith("/") ? e.source.startsWith(t) : e.source === t,
      ),
    ),
  );
  return {
    uncovered: targets.filter((t) => !covered.has(t) && !allow.includes(t)),
    staleCovered: allow.filter((a) => covered.has(a)),
    staleGone: allow.filter((a) => !targets.includes(a)),
    badSource: entries
      .filter((e) => !e.source || !existsSync(join(repo, e.source)))
      .map((e) => `${e.file} → ${e.source || "(none)"}`),
    dupIds: entries.map((e) => e.id).filter((id, i, a) => a.indexOf(id) !== i),
    badIds: entries
      .filter((e) => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.id))
      .map((e) => `${e.file}: ${e.id}`),
    badGroups: entries
      .filter((e) => !GROUPS.some((g) => g.id === e.group))
      .map((e) => `${e.file}: ${e.group}`),
    entries,
    targets,
  };
}

// It reads every kit source file: a loaded bare-tree run took past the 5 s default.
describe("Atlas coverage", { timeout: 30_000 }, () => {
  const c = coverage();

  it("has entries at all", () => {
    expect(c.entries.length).toBeGreaterThan(0);
  });
  it("every ui/, layout/ and charts/ target has an entry or an allowlist line", () => {
    expect(
      c.uncovered,
      "Add a *.showcase.svelte beside these, or (reluctantly) an allowlist line",
    ).toEqual([]);
  });
  it("the allowlist only shrinks: no covered target is still listed", () => {
    expect(
      c.staleCovered,
      "These now have an entry: delete these lines from the allowlist",
    ).toEqual([]);
  });
  it("the allowlist names nothing that is gone", () => {
    expect(
      c.staleGone,
      "These targets no longer exist: delete these lines",
    ).toEqual([]);
  });
  it("every entry's source exists", () => {
    expect(c.badSource).toEqual([]);
  });
  it("ids are unique and kebab-case", () => {
    expect(c.dupIds).toEqual([]);
    expect(c.badIds).toEqual([]);
  });
  it("every group is in groups.ts", () => {
    expect(c.badGroups).toEqual([]);
  });
  it("every register component is on show, as a page or a part of one", () => {
    // A story demo (`*.demo.svelte`) is not a component (31.10: eight demos
    // from the smart inputs stood on the wall as "Not on show yet").
    const parts = new Set(
      c.entries.flatMap((e) => {
        const src = readFileSync(join(REPO, e.file), "utf8");
        const list = /\bparts:\s*\[([^\]]*)\]/.exec(src)?.[1] ?? "";
        return [...list.matchAll(/"([^"]+)"/g)].map((m) => m[1]!);
      }),
    );
    const sources = new Set(c.entries.map((e) => e.source));
    const off = buildRegister(REPO)
      .filter((r) => !sources.has(r.file) && !parts.has(r.slug))
      .map((r) => `${r.slug} (${r.file})`);
    expect(
      off,
      "Give these an entry, or name them in an entry's `parts`",
    ).toEqual([]);
  });
});
