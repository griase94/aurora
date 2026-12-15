// @vitest-environment node
/**
 * Which way the imports point inside the kit. The application's half
 * (the server and domain direction, the engine-era domain modules) is
 * dependency-direction.app.test.ts.
 *
 *   engines  (packages/svelte/src/lib/engines)      import nothing but each other
 *   core     (packages/svelte/src/lib/components/ui) may import the engines and
 *                                    the rest of the kit, never a file outside
 *                                    `packages/` (no application domain, no
 *                                    `$lib`, no docs site)
 *
 * ESLint's `no-restricted-imports` only ever sees the specifier string, so a
 * relative path walks past it (eslint.config.js names that blind spot). The
 * reader in helpers/import-graph.ts resolves every specifier to a real file
 * first. The whole core boundary (client, `$app`, product folders) is
 * tests/unit/core-boundary.test.ts.
 */
import { describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileTempRoot } from "../../_helpers/temp-root.js";
import {
  KIT_LIB,
  ROOT,
  edgesOf,
  importsOf,
  isShipped,
  rel,
  under,
  walk,
} from "../helpers/import-graph";

const TMP = fileTempRoot("dep-dir");
const FILES = walk(KIT_LIB);
const EDGES = edgesOf(FILES);

const inEngines = under("packages/svelte/src/lib/engines");
const inCore = under("packages/svelte/src/lib/components/ui");
const inPackages = under("packages");

/**
 * Packages an engine may import: `esm-env`'s `DEV` is a build-time
 * condition with no code of its own (it resolves to `true` or `false`), the
 * one way a dev-only warning runs both in Vite and in plain Node.
 */
const ENGINE_PACKAGES = new Set(["esm-env"]);

describe("engines import nothing but engines", () => {
  const engineFiles = FILES.filter((f) => inEngines(f) && isShipped(f));

  it("has engine files to check", () => {
    expect(engineFiles.length).toBeGreaterThan(10);
  });

  it("every specifier resolves inside packages/svelte/src/lib/engines", () => {
    const offenders: string[] = [];
    for (const f of engineFiles)
      for (const { to, edge } of EDGES.get(f)!)
        if (
          (!inEngines(to) || to!.endsWith(".svelte")) &&
          !(to === null && ENGINE_PACKAGES.has(edge.specifier))
        )
          offenders.push(`${rel(f)} -> ${edge.specifier}`);
    expect(offenders).toEqual([]);
  });
});

describe("the date engine's time, week and range modules stay inside the date engine", () => {
  const DATE = "packages/svelte/src/lib/engines/date/";
  const NEW = ["time", "instant", "duration", "events", "week", "ranges"];
  const ALLOWED = new Set(
    [
      ...NEW,
      "calendar",
      "zone",
      "locale",
      "phrases",
      "hour-cycle",
      "order",
      "duration-style",
    ].map((m) => `${DATE}${m}.ts`),
  );
  const files = FILES.filter((f) =>
    NEW.some((m) => rel(f) === `${DATE}${m}.ts`),
  );

  it("has every module to check", () => {
    expect(files.map(rel).sort()).toEqual(
      NEW.map((m) => `${DATE}${m}.ts`).sort(),
    );
  });

  it("imports only each other and calendar, zone, locale, phrases, hour-cycle, order and duration-style", () => {
    const offenders: string[] = [];
    for (const f of files)
      for (const { to, edge } of EDGES.get(f)!)
        if (to === null || !ALLOWED.has(rel(to)))
          offenders.push(`${rel(f)} -> ${edge.specifier}`);
    expect(offenders).toEqual([]);
  });
});

describe("core imports the kit and the engines, never the application", () => {
  const coreFiles = FILES.filter((x) => inCore(x) && isShipped(x));

  it("has core files to check", () => {
    expect(coreFiles.length).toBeGreaterThan(50);
  });

  /** The imports of `files` that land outside `packages/` (a bare package is fine). */
  const outsidePackages = (edges: ReturnType<typeof edgesOf>) =>
    [...edges].flatMap(([f, list]) =>
      list
        .filter(({ to }) => to !== null && !inPackages(to))
        .map(({ edge }) => `${rel(f)} -> ${edge.specifier}`),
    );

  it("every specifier of a core file resolves to a package or a file under packages/", () => {
    // `$lib/…` resolves to the application's src/lib unless the kit moved the
    // path, and a relative path out of `packages/` lands in `src/` or in the
    // docs app: all of them are outside `packages/`.
    expect(
      outsidePackages(new Map(coreFiles.map((f) => [f, EDGES.get(f)!]))),
    ).toEqual([]);
  });

  it("sees a core file that imports an application module, a docs file or a sibling tree (inversion)", () => {
    const dir = mkdtempSync(join(TMP, "case-"));
    const bad = join(dir, "Bad.svelte");
    // The specifiers are assembled so this file's own imports stay clean.
    writeFileSync(
      bad,
      [
        `import a from "$lib/domain/${"year"}.js";`,
        `import b from "${relative(dir, join(ROOT, "apps/docs/src/lib/kit/taxonomy"))}.js";`,
        `import c from "@aurora/svelte/tone";`,
        `import d from "zod";`,
      ].join("\n"),
    );
    expect(
      outsidePackages(edgesOf([bad])).map((o) => o.split(" -> ")[1]),
    ).toEqual([
      "$lib/domain/year.js",
      expect.stringMatching(/apps\/docs\/src\/lib\/kit\/taxonomy\.js$/),
    ]);
  });
});

describe("the import reader itself (self-test)", () => {
  it("reads static, re-export, side-effect and dynamic imports, and knows type-only ones", () => {
    const src = [
      'import { a } from "$lib/a.js";',
      "import type { B } from './b.js';",
      'import {\n  c,\n  type D,\n} from "../c.js";',
      'export * from "./e.js";',
      'export type { F } from "./f.js";',
      'import "./g.css";',
      'const h = await import("./h.svelte");',
      'export const i = "from \\"./not-an-import.js\\"";',
      '// import { j } from "./commented.js";',
      "/* import { k } from './block.js'; */",
    ].join("\n");
    expect(importsOf(src)).toEqual([
      { specifier: "$lib/a.js", typeOnly: false },
      { specifier: "./b.js", typeOnly: true },
      { specifier: "../c.js", typeOnly: false },
      { specifier: "./e.js", typeOnly: false },
      { specifier: "./f.js", typeOnly: true },
      { specifier: "./g.css", typeOnly: false },
      { specifier: "./h.svelte", typeOnly: false },
    ]);
  });
});
