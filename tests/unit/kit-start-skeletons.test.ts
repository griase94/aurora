// @vitest-environment node
/**
 * The Start page's copy-paste skeletons import what exists.
 *
 * A skeleton a builder pastes must compile. What this checks of that: every
 * `$lib/…` import resolves to a file, every NAMED import is exported by that
 * file (an index re-export or a declaration), every part the door lists is
 * imported, and every door links to a Patterns page that exists. Types and
 * props are not checked here; the skeletons are copies of the Patterns
 * pages' own markup, which svelte-check compiles.
 */
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { SKELETONS } from "../../apps/docs/src/lib/kit/start/skeletons";
import { docsIdOf, storyFacts } from "../../apps/docs/scripts/kit-index";
import { entryFile } from "../../scripts/aurora-entries.mjs";
import { itApp } from "./helpers/scan-roots";

const REPO = resolve(__dirname, "..", "..");

function fileOf(spec: string): string | null {
  // Aurora through its package entries, the app through `$lib`.
  if (spec.startsWith("@aurora/")) {
    const entry = entryFile(spec);
    return entry ? join(REPO, entry) : null;
  }
  const base = join(REPO, "src/lib", spec.replace(/^\$lib\//, ""));
  return (
    [base, base.replace(/\.js$/, ".ts"), `${base}.ts`, `${base}/index.ts`].find(
      (p) => existsSync(p),
    ) ?? null
  );
}

const resolves = (spec: string) => fileOf(spec) !== null;

/**
 * Whether a module file exports `name`: a re-export list, a declaration, or
 * an `export * from "./x"` whose target exports it (followed, not assumed:
 * any barrel with one `export *` used to pass for every name).
 */
function exports(file: string, name: string, depth = 0): boolean {
  const text = readFileSync(file, "utf8");
  if (file.endsWith(".svelte")) {
    return new RegExp(
      `export\\s+(?:const|function|let|type|interface|class)\\s+${name}\\b`,
    ).test(text);
  }
  return (
    new RegExp(`export\\s*(?:type\\s*)?\\{[^}]*\\b${name}\\b[^}]*\\}`).test(
      text,
    ) ||
    new RegExp(
      `export\\s+(?:const|function|let|type|interface|class|enum)\\s+${name}\\b`,
    ).test(text) ||
    (depth < 3 &&
      [...text.matchAll(/export\s+\*\s+from\s+["']([^"']+)["']/g)].some((m) => {
        const spec = m[1]!;
        if (!spec.startsWith(".")) return false;
        const base = join(dirname(file), spec);
        const target = [
          base,
          base.replace(/\.js$/, ".ts"),
          `${base}.ts`,
          `${base}/index.ts`,
        ].find((p) => existsSync(p) && !p.endsWith("/"));
        return target ? exports(target, name, depth + 1) : false;
      }))
  );
}

/**
 * The skeletons that import a part of the application (`$lib/…`), not of the
 * kit. Today's debt, recorded so the kit's own run names each one: the
 * `$lib` imports resolve only where `src/` exists. Keyed by the skeleton's
 * title, valued by the lane that rewrites it onto kit parts. Shrink only, and
 * EMPTY before the split (S1).
 */
const POINTS_AT_APP: Record<string, string> = {};

const SPEC = /from "((?:\$lib|@aurora)\/[^"]+)"/g;
const usesApp = (code: string) => /from "\$lib\//.test(code);

/**
 * The checks of one skeleton over the specifiers `keep` selects: every one
 * resolves, every named import is exported, every part is imported, and the
 * pattern page exists.
 */
function checkSkeleton(
  s: (typeof SKELETONS)[number],
  docs: Set<string>,
  keep: (spec: string) => boolean,
) {
  const specs = [...s.code.matchAll(SPEC)].map((m) => m[1]!).filter(keep);
  expect(specs.length).toBeGreaterThan(1);
  expect(specs.filter((p) => !resolves(p))).toEqual([]);
  const unexported = [
    ...s.code.matchAll(
      /import\s+(?:type\s+)?\{([^}]+)\}\s+from\s+"((?:\$lib|@aurora)\/[^"]+)"/g,
    ),
  ]
    .filter((m) => keep(m[2]!))
    .flatMap((m) =>
      m[1]!
        .split(",")
        .map(
          (n) =>
            n
              .trim()
              .replace(/^type\s+/, "")
              .split(/\s+as\s+/)[0]!,
        )
        .filter(Boolean)
        .filter((n) => !exports(fileOf(m[2]!)!, n))
        .map((n) => `${n} from ${m[2]}`),
    );
  expect(unexported).toEqual([]);
  const imported = s.code.slice(0, s.code.indexOf("</script>"));
  expect(
    s.parts.filter((p) => !new RegExp(`\\b${p}\\b`).test(imported)),
  ).toEqual([]);
  expect(docs.has(s.pattern)).toBe(true);
}

describe("Start skeletons", () => {
  const docs = new Set(storyFacts().map((s) => docsIdOf(s.title)));

  for (const s of SKELETONS) {
    // The kit's own check, in either tree: the `@aurora` imports resolve and
    // are exported, the parts are imported, the pattern exists. A skeleton
    // that also imports the application is named in POINTS_AT_APP.
    it(`${s.title}: the kit imports resolve and are exported, parts are imported, the pattern exists`, () => {
      checkSkeleton(s, docs, (p) => p.startsWith("@aurora/"));
      expect(
        usesApp(s.code) ? s.title in POINTS_AT_APP : true,
        `"${s.title}" imports the application: rewrite it onto kit parts; the split carries no reference into the application`,
      ).toBe(true);
    });
    if (usesApp(s.code))
      itApp(
        `${s.title}: the application imports resolve and are exported`,
        () => {
          checkSkeleton(s, docs, () => true);
        },
      );
  }

  it("the points-at-app list only shrinks", () => {
    const still = new Set(
      SKELETONS.filter((s) => usesApp(s.code)).map((s) => s.title),
    );
    const done = Object.keys(POINTS_AT_APP).filter((t) => !still.has(t));
    expect(
      done,
      `Fixed, delete from POINTS_AT_APP: ${done.join(", ")}`,
    ).toEqual([]);
  });
});

it("the points-at-app list stays empty: the split carries no reference into the application", () => {
  expect(Object.keys(POINTS_AT_APP)).toEqual([]);
});
