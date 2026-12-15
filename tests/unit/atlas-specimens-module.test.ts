// @vitest-environment node
/**
 * The registries load the specimens through `virtual:atlas-specimens`, whose
 * globs come from the config's `specimens`, not from a path in the Atlas's
 * code. A tree other than this repository's gets its own literal glob, and
 * Vite keys each file by its path relative to the Atlas root, the key
 * registry-keys.ts (`globKey`, `keyFile`) expects.
 */
import { afterAll, describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  atlasSpecimens,
  specimensModule,
} from "../../apps/docs/src/lib/kit/showcase/plugins/atlas-specimens.js";

const TMP = mkdtempSync(join(tmpdir(), "atlas-specimens-"));
const ROOT = join(TMP, "app/atlas");
const GLOB = join(TMP, "lib/components/**/*.showcase.svelte");

afterAll(() => rmSync(TMP, { recursive: true, force: true }));

describe("virtual:atlas-specimens", () => {
  it("writes the configured glob, root-relative, as a literal", () => {
    const lazy = specimensModule(ROOT, [GLOB], false);
    const eager = specimensModule(ROOT, [GLOB], true);
    const literal = JSON.stringify(
      "/../../lib/components/**/*.showcase.svelte",
    );
    expect(lazy).toContain(`export const lazy = import.meta.glob([${literal}]`);
    expect(eager).toContain(
      `export const eager = import.meta.glob([${literal}]`,
    );
    expect(eager).toContain("eager: true");
    expect(lazy).not.toContain("eager: true");
  });

  it("keys the files as a glob in the root folder would", async () => {
    mkdirSync(ROOT, { recursive: true });
    mkdirSync(join(TMP, "lib/components/a"), { recursive: true });
    writeFileSync(join(TMP, "lib/components/a/A.showcase.svelte"), "");
    const { createServer } = await import("vite");
    const server = await createServer({
      configFile: false,
      root: ROOT,
      logLevel: "error",
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: "custom",
      optimizeDeps: { noDiscovery: true, include: [] },
      plugins: [atlasSpecimens({ root: ROOT, specimens: [GLOB] })],
    });
    try {
      const mod = await server.ssrLoadModule("virtual:atlas-specimens");
      expect(Object.keys(mod["lazy"] as object)).toEqual([
        "../../lib/components/a/A.showcase.svelte",
      ]);
    } finally {
      await server.close();
    }
  });
});
