// @vitest-environment node
/**
 * The Handbook's build rewrites `import { x } from "./generated"` so a block
 * imports only the dataset module it reads (HP-2): through the barrel, Storybook's
 * strict execution order initialised every dataset for every importer.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  BarrelSplitError,
  barrelMap,
  splitBarrelImports,
} from "../../apps/docs/scripts/barrel-split";

const BARREL = resolve("apps/docs/src/lib/kit/handbuch/generated.ts");
const HB = resolve("apps/docs/src/lib/kit/handbuch");
const map = barrelMap(BARREL);

describe("barrel splitting", () => {
  it("maps every dataset name the barrel exports to its own module", () => {
    expect(map.get("changelog")).toBe(`${HB}/data/changelog`);
    expect(map.get("docsIdFor")).toBe(`${HB}/data/titles`);
    expect(map.get("currentCitation")).toBe(`${HB}/data/citations`);
    // A type is not a runtime import: nothing to split.
    expect(map.has("type ChangelogRow")).toBe(false);
  });

  it("splits one barrel import into one import per module, aliases and types kept", () => {
    const code = `<script lang="ts">\n\timport { tokens as generated, choose, type TokenRow } from "./generated";\n</script>`;
    const out = splitBarrelImports(
      code,
      `${HB}/TokensTable.svelte`,
      BARREL,
      map,
    )!;
    expect(out).toContain(
      `import { tokens as generated } from "${HB}/data/tokens";`,
    );
    expect(out).toContain(`import { choose } from "${HB}/data/choose";`);
    expect(out).toContain(`import type { TokenRow } from "${HB}/generated";`);
    expect(out).not.toContain(`from "./generated"`);
  });

  it("resolves the barrel from another folder, and leaves everything else alone", () => {
    const start = `${resolve("apps/docs/src/lib/kit/start")}/TaskDoors.svelte`;
    expect(
      splitBarrelImports(
        `import { docsIdFor } from "../handbuch/generated";`,
        start,
        BARREL,
        map,
      ),
    ).toBe(`import { docsIdFor } from "${HB}/data/titles";`);
    // Another module named generated, a package, and a type-only import.
    for (const code of [
      `import { x } from "../other/generated";`,
      `import { y } from "svelte";`,
      `import type { ChangelogRow } from "../handbuch/generated";`,
    ])
      expect(splitBarrelImports(code, start, BARREL, map), code).toBeNull();
  });

  it("refuses a way of reaching the barrel that cannot be split, instead of leaving it whole", () => {
    const start = `${resolve("apps/docs/src/lib/kit/start")}/TaskDoors.svelte`;
    for (const code of [
      `import { unknownName } from "../handbuch/generated";`,
      `import { docsIdFor, unknownName } from "../handbuch/generated";`,
      `import * as all from "../handbuch/generated";`,
      `import all from "../handbuch/generated";`,
      `export * from "../handbuch/generated";`,
      `export { choose } from "../handbuch/generated";`,
      `import { choose } from "$lib/kit/handbuch/generated";`,
    ])
      expect(() => splitBarrelImports(code, start, BARREL, map), code).toThrow(
        BarrelSplitError,
      );
  });

  it("finds no source of the docs app that reaches the barrel in a way it cannot split", () => {
    const walk = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory()
          ? e.name === "node_modules" || e.name === "generated"
            ? []
            : walk(join(dir, e.name))
          : [join(dir, e.name)],
      );
    const sources = [
      ...walk(resolve("apps/docs/src")),
      ...walk(resolve("apps/docs/.storybook")),
    ].filter((f) => /\.(?:svelte|ts|tsx|js|mdx)$/.test(f) && f !== BARREL);
    let seen = 0;
    for (const file of sources) {
      const code = readFileSync(file, "utf8");
      if (!code.includes("generated")) continue;
      seen++;
      expect(
        () => splitBarrelImports(code, file, BARREL, map),
        file,
      ).not.toThrow();
    }
    expect(seen).toBeGreaterThan(10);
  });
});
