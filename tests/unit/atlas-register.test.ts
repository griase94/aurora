// @vitest-environment node
/**
 * Atlas's register (#/all, the Status board, the palette) lists what a
 * builder can pick. Two ways it went wrong in review: story and Handbuch
 * helpers (ToastSpecimen, ReadingTheChart …) were listed and graded as
 * components, and every row without a group fell into "Data display", which
 * turned that group into a junk drawer.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  appImports,
  EXAMPLE_APP_CSS,
  buildRegister,
  KIT_INTERNAL,
} from "../../apps/docs/src/lib/kit/showcase/plugins/kit-inventory";
import { buildIndex } from "../../apps/docs/src/lib/kit/showcase/plugins/showcase-index";
import {
  STUB_GROUP,
  stubGroup,
} from "../../apps/docs/src/lib/kit/showcase/groups";
import { inPackage } from "../../apps/docs/src/lib/kit/showcase/public";
import { ensureKitGen } from "./helpers/ensure-kit-gen";

const REPO = resolve(__dirname, "../..");
ensureKitGen(REPO);
const rows = buildRegister(REPO);
const entries = buildIndex(REPO).entries;
const withEntry = new Set(entries.map((e) => e.source));

describe("Atlas's register", () => {
  it("skips files marked @kit-internal", () => {
    const leaked = rows.filter((r) =>
      readFileSync(join(REPO, r.file), "utf8")
        .slice(0, 600)
        .includes(KIT_INTERNAL),
    );
    expect(leaked.map((r) => r.file)).toEqual([]);
  });

  it("lists none of the known story and Handbuch helpers", () => {
    const helpers = ["ToastSpecimen", "ReadingTheChart", "OverlayFrame"];
    expect(
      rows.filter((r) => helpers.includes(r.name)).map((r) => r.file),
    ).toEqual([]);
    expect(rows.some((r) => r.file.endsWith("Button.done-demo.svelte"))).toBe(
      false,
    );
  });

  it("lists every component name once", () => {
    const seen = new Map<string, string[]>();
    for (const r of rows)
      seen.set(r.name, [...(seen.get(r.name) ?? []), r.file]);
    // list-toolbar's SelectionBar is the Mitglieder bulk bar, shown as its own
    // page (members-bulk-bar); the core SelectionBar is the one in selection-bar/.
    const dupes = [...seen].filter(
      ([name, files]) => files.length > 1 && name !== "SelectionBar",
    );
    expect(dupes).toEqual([]);
  });

  it("puts every ui row without a page in a named group, never the default", () => {
    // A part sits with its whole (stubGroup's first rule), so a row some
    // entry names in `parts` has its group; only a row nobody shows falls.
    const asPart = new Set(entries.flatMap((e) => e.parts ?? []));
    const fallen = rows.filter(
      (r) =>
        r.area === "ui" &&
        !withEntry.has(r.file) &&
        !asPart.has(r.slug) &&
        !STUB_GROUP[r.slug],
    );
    expect(fallen.map((r) => `${r.slug} (${r.file})`)).toEqual([]);
  });

  it("files a part in its whole's group, whatever its own stub group says", () => {
    const astray: string[] = [];
    for (const e of entries) {
      for (const slug of e.parts ?? []) {
        const row = rows.find((r) => r.slug === slug);
        if (!row || withEntry.has(row.file)) continue;
        const got = stubGroup(row, e.group as never);
        if (got !== e.group)
          astray.push(`${slug}: ${got}, whole ${e.id}: ${e.group}`);
      }
    }
    expect(astray).toEqual([]);
    // The two rows review found astray, by name.
    expect(stubGroup({ slug: "x", area: "ui" }, "actions")).toBe("actions");
    expect(stubGroup({ slug: "badge", area: "ui" })).toBe(STUB_GROUP.badge);
    expect(stubGroup({ slug: "nothing-listed", area: "layout" })).toBe(
      "frames",
    );
  });

  it("names only real register rows as parts (no helper, no stale id)", () => {
    const slugs = new Set(rows.map((r) => r.slug));
    const dangling = entries.flatMap((e) =>
      (e.parts ?? []).filter((p) => !slugs.has(p)).map((p) => `${e.id} → ${p}`),
    );
    expect(dangling).toEqual([]);
  });

  it("tells a public page which components share their folder's Handbook page, as the internal build does", () => {
    // ComponentPage names the shared page ("Open DateField in Handbook") for a
    // component with no story of its own; the public build keeps that fact
    // although it drops the rung's evidence.
    const internal = buildRegister(REPO, undefined, false);
    const pub = buildRegister(REPO, undefined, true);
    const shared = (list: typeof rows) =>
      list
        .filter((r) => (r.own ? !r.own.story : r.noStory))
        .map((r) => r.name)
        .sort();
    expect(shared(pub)).toEqual(shared(internal));
    expect(shared(pub)).toEqual(
      expect.arrayContaining([
        "DateCalendar",
        "ErrorSummaryEcho",
        "GateReason",
      ]),
    );
    for (const r of pub) expect(r.own).toBeUndefined();
  });

  it("sends every public package component to a Handbook page (no 'API & usage' dead end)", () => {
    const byFile = new Map(rows.map((r) => [r.file, r]));
    // A public page of a package component links "API & usage" to the
    // Handbook: its own docs page, or the entry's `handbook` override for a
    // component (GateReason) that a sibling's page documents.
    const missing = entries
      .filter((e) => inPackage(e.source))
      .filter((e) => !e.handbook && !byFile.get(e.source)?.handbook)
      .map((e) => e.id);
    expect(missing).toEqual([]);
  });

  it("reads an app's stylesheet imports from the kit's reference example, in order", () => {
    const css = readFileSync(join(REPO, EXAMPLE_APP_CSS), "utf8");
    const want = [...css.matchAll(/^@import\s+"([^"]+)";/gm)].map((m) => m[1]);
    expect(appImports(REPO)).toEqual(want);
    // The published entries only: no path into a monorepo or an app.
    expect(want).toEqual([
      "@aurora/svelte/css",
      "@aurora/svelte/fonts.css",
      "tailwindcss",
    ]);
    const adopt = readFileSync(
      join(REPO, "apps/docs/src/lib/kit/showcase/pages/Adopt.svelte"),
      "utf8",
    );
    // Adopt's quick start names the published CSS entries: each is
    // an export of the package.
    const pkg = JSON.parse(
      readFileSync(join(REPO, "packages/svelte/package.json"), "utf8"),
    ) as { exports: Record<string, unknown> };
    for (const entry of ["css", "fonts.css"]) {
      expect(adopt).toContain(`\${ALIAS.svelte}/${entry}`);
      expect(Object.keys(pkg.exports)).toContain(`./${entry}`);
    }
    expect(adopt).not.toMatch(/data-density="comfortable"/);
  });
});
