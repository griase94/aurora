// @vitest-environment node
/**
 * The Atlas reads kit:gen's output from the config's `factsDir`. With
 * `facts: "optional"` (a tree with no kit:gen run) an empty folder is no
 * facts: the modules read as empty, the index builds, and an entry loads
 * without its facts. With `facts: "required"` (this repository) the same
 * empty folder still fails with "run `pnpm kit:gen` first".
 */
import { afterAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ViteDevServer } from "vite";
import { createAtlasConfig } from "../../apps/docs/src/lib/kit/showcase/atlas-config.js";
import { atlasOptions } from "../../apps/docs/src/lib/kit/showcase/vite.config.js";
import { buildIndex } from "../../apps/docs/src/lib/kit/showcase/plugins/showcase-index.js";
import { factsModule } from "../../apps/docs/src/lib/kit/showcase/plugins/atlas-facts.js";
import { rootGlob } from "../../apps/docs/src/lib/kit/showcase/plugins/atlas-specimens.js";

const EMPTY = mkdtempSync(join(tmpdir(), "atlas-facts-"));
const SC = atlasOptions.root;
const BUTTON = join(
  atlasOptions.repo,
  "packages/svelte/src/lib/components/ui/button/Button.showcase.svelte",
);

afterAll(() => rmSync(EMPTY, { recursive: true, force: true }));

async function serve(facts: "required" | "optional"): Promise<ViteDevServer> {
  const { createServer } = await import("vite");
  return createServer({
    ...createAtlasConfig({
      ...atlasOptions,
      factsDir: EMPTY,
      facts,
      // The second server's config: no manifest pass of its own.
      manifestPass: true,
    }),
    configFile: false,
    logLevel: "error",
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: "custom",
    optimizeDeps: { noDiscovery: true, include: [] },
  });
}

describe("kit:gen's facts from the config's factsDir", () => {
  it("globs each file from factsDir, root-relative, with the flag", () => {
    const code = factsModule(SC, EMPTY, false, "virtual:atlas-facts-detail");
    expect(code).toContain("export const factsRequired = false;");
    expect(code).toContain(
      JSON.stringify(rootGlob(SC, join(EMPTY, "kit-tokens.json"))),
    );
    expect(code).toContain("export const contrast = fact(import.meta.glob(");
  });

  it("optional: an empty factsDir is no facts, and an entry loads without them", async () => {
    const server = await serve("optional");
    try {
      const facts = await server.ssrLoadModule("virtual:atlas-facts");
      expect(facts["factsRequired"]).toBe(false);
      expect(facts["status"]).toEqual([]);
      const detail = await server.ssrLoadModule("virtual:atlas-facts-detail");
      expect(detail["contrast"]).toEqual([]);
      expect(detail["tokens"]).toEqual([]);
      const maint = await server.ssrLoadModule(
        "virtual:atlas-facts-maintainer",
      );
      expect(maint["changelog"]).toEqual([]);
      expect(maint["usage"]).toEqual([]);
      expect(maint["callers"]).toEqual({});

      // The page's modules: the index builds, a status without a row says so.
      const meta = await server.ssrLoadModule(join(SC, "meta.ts"));
      expect(meta["KIT_STATUS"]).toEqual([]);
      const status = (
        meta["statusFor"] as (f: string, on: boolean) => { mark: string }
      )("packages/svelte/src/lib/components/ui/button/button.svelte", true);
      expect(status.mark).toBe("unreviewed");
      const detailTs = await server.ssrLoadModule(join(SC, "detail.ts"));
      expect(detailTs["LINES"]).toEqual({});
      const maintTs = await server.ssrLoadModule(join(SC, "maintainer.ts"));
      expect(
        (maintTs["historyFor"] as (f: string) => unknown[])("x.svelte"),
      ).toEqual([]);

      // A real specimen, joined with kit:gen's facts: there are none.
      const { entry } = (await server.ssrLoadModule(BUTTON)) as {
        entry: { id: string; title: string };
      };
      const { withKitFacts } = (await server.ssrLoadModule(
        join(SC, "facts.ts"),
      )) as { withKitFacts: <T>(e: T) => T };
      expect(withKitFacts(entry)).toEqual(entry);
      expect(entry.id).toBe("button");
    } finally {
      await server.close();
    }
  }, 120_000);

  it("required: an empty factsDir still fails with the kit:gen message", async () => {
    expect(() =>
      buildIndex(atlasOptions.repo, undefined, { dir: EMPTY, required: true }),
    ).toThrow(/kit-components\.json is missing: run `pnpm kit:gen` first/);
    const server = await serve("required");
    try {
      await expect(server.ssrLoadModule("virtual:atlas-facts")).rejects.toThrow(
        "kit-status.json is missing: run `pnpm kit:gen` first",
      );
      await expect(
        server.ssrLoadModule("virtual:atlas-facts-detail"),
      ).rejects.toThrow(
        "kit-contrast.json is missing: run `pnpm kit:gen` first",
      );
      await expect(
        server.ssrLoadModule("virtual:atlas-facts-maintainer"),
      ).rejects.toThrow(
        "kit-changelog.json is missing: run `pnpm kit:gen` first",
      );
    } finally {
      await server.close();
    }
  }, 120_000);
});
