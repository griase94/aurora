// @vitest-environment node
/**
 * Every fact Atlas prints about a component comes from kit:gen and the
 * Handbuch pages, and a review found the facts disagreeing with each other:
 * a fixed gap still counted as open ("Fixed 22.10.2026 …"), lane jargon
 * (a campaign label) in the prose a builder reads, and in a folder of several
 * components every one wore the folder's callers and its sibling's gaps
 * (MembersBulkBar: "13 callers" above "No app code calls it yet"). These
 * hold the sources, so the pages cannot drift apart again.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { storyFacts } from "../../apps/docs/scripts/kit-index";
import { buildRegister } from "../../apps/docs/src/lib/kit/showcase/plugins/kit-inventory";
import { ensureKitGen } from "./helpers/ensure-kit-gen";
import { itApp } from "./helpers/scan-roots";

const REPO = resolve(__dirname, "../..");
ensureKitGen(REPO);
const gen = (name: string) =>
  JSON.parse(
    readFileSync(
      resolve(REPO, `apps/docs/src/lib/kit/generated/${name}.json`),
      "utf8",
    ),
  ) as unknown;
const issues = storyFacts().flatMap((f) =>
  f.knownIssues.map((k) => ({ file: f.file, ...k })),
);

describe("Atlas's truth layer", () => {
  it("records no fixed or closed item as an open gap", () => {
    const closed = issues.filter(
      (k) =>
        k.kind === "gap" &&
        /^(fixed|closed|resolved|done)\b/i.test(k.what.trim()),
    );
    expect(closed.map((k) => `${k.file}: ${k.what.slice(0, 60)}`)).toEqual([]);
  });

  it("keeps lane ids and review rounds out of gap and note prose", () => {
    const jargon = issues.filter((k) =>
      /\bW\d-[A-F]\b|\bround \d\b|\br\d\b/i.test(k.what),
    );
    expect(jargon.map((k) => `${k.file}: ${k.what.slice(0, 60)}`)).toEqual([]);
  });

  it("measures each component of a shared folder on its own", () => {
    const rows = buildRegister(REPO);
    const perTarget = new Map<string, number>();
    for (const r of rows)
      perTarget.set(r.target, (perTarget.get(r.target) ?? 0) + 1);
    const usage = new Map(
      (gen("kit-usage") as { component: string; callers: string[] }[]).map(
        (u) => [u.component, u.callers],
      ),
    );
    const shared = rows.filter((r) => (perTarget.get(r.target) ?? 0) > 1);
    expect(shared.length).toBeGreaterThan(0);
    for (const r of shared) {
      expect(r.own, r.file).toBeDefined();
      expect(r.own!.callers, r.file).toEqual(usage.get(r.name) ?? []);
    }
    // A lone component keeps its target's measure, with no second one.
    for (const r of rows.filter((x) => (perTarget.get(x.target) ?? 0) === 1))
      expect(r.own, r.file).toBeUndefined();
  });

  // Status reads the adoption snapshot (the apps' callers) and the page list
  // the kit's own measure: they agree only where an application is present.
  itApp("counts a target's callers from the list its page shows", () => {
    const callers = gen("kit-callers") as Record<string, string[]>;
    const status = gen("kit-status") as { folder: string; callers: number }[];
    for (const s of status)
      expect(callers[s.folder]?.length ?? 0, s.folder).toBe(s.callers);
  });

  it("gives StatCard none of StatCardStrip's gaps", () => {
    const rows = buildRegister(REPO);
    const by = (file: string) => rows.find((r) => r.file === file)!;
    const card = by(
      "packages/svelte/src/lib/components/ui/stat-card/StatCard.svelte",
    );
    const strip = by(
      "packages/svelte/src/lib/components/ui/stat-card/StatCardStrip.svelte",
    );
    expect(card.own!.gaps + strip.own!.gaps).toBeGreaterThan(0);
    const own = issues.filter(
      (k) => k.kind === "gap" && k.file.endsWith("/StatCard.stories.svelte"),
    ).length;
    expect(card.own!.gaps).toBe(own);
  });

  // The callers are an application's: a tree without one has none to tell apart.
  itApp("gives the bulk bar none of ListHead's callers", () => {
    const rows = buildRegister(REPO);
    const by = (file: string) => rows.find((r) => r.file === file)!;
    // list-toolbar still holds several (the Mitglieder bulk bar left it for
    // product/): SortButton's callers are its own, not ListHead's.
    const sort = by(
      "packages/svelte/src/lib/components/ui/list-toolbar/SortButton.svelte",
    );
    const head = by(
      "packages/svelte/src/lib/components/ui/list-toolbar/ListHead.svelte",
    );
    expect(sort.own!.callers).not.toEqual(head.own!.callers);
  });

  it("never stores an Ausgabe as a negative amount in a specimen", () => {
    // An Ausgabe is stored positive and signed by its kind; a negative one is
    // a refund, inked as income. The Money page's ledger once taught the
    // mistake moneySignMismatch exists to warn about.
    const files = execFileSync(
      "git",
      // The app's specimens and Aurora's, in its package.
      ["ls-files", "src/**/*.showcase.svelte", "packages/**/*.showcase.svelte"],
      { cwd: REPO, encoding: "utf8" },
    )
      .split("\n")
      .filter(Boolean);
    expect(files.length).toBeGreaterThan(50);
    const bad: string[] = [];
    const re =
      /cents:\s*-[\d_]+\s*,\s*kind:\s*"ausgabe"|kind:\s*"ausgabe"\s*,\s*cents:\s*-|valueInCents=\{-[\d_]+\}[^>]*kind="ausgabe"|kind="ausgabe"[^>]*valueInCents=\{-/;
    for (const f of files) {
      readFileSync(resolve(REPO, f), "utf8")
        .split("\n")
        .forEach((line, i) => {
          if (re.test(line)) bad.push(`${f}:${i + 1}`);
        });
    }
    expect(bad).toEqual([]);
  });
});
