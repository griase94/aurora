// @vitest-environment node
/**
 * Atlas finds a specimen by the key Vite gives its file in the
 * registries' globs, which is the file's path relative to the showcase folder
 * (apps/docs/src/lib/kit/showcase). A key that climbs the wrong
 * number of folders loads nothing: the build fails with "indexed but not
 * loadable" and the dev site shows empty tiles.
 */
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import {
  globKey,
  keyFile,
} from "../../apps/docs/src/lib/kit/showcase/registry-keys.js";

const REPO = resolve(__dirname, "..", "..");
const SHOWCASE = join(REPO, "apps/docs/src/lib/kit/showcase");

const SPECIMENS = [
  "packages/svelte/src/lib/components/ui/button/Button.showcase.svelte",
];

describe("Atlas's registry keys", () => {
  it.each(SPECIMENS)("%s: the key is the path Vite gives it", (file) => {
    expect(existsSync(join(REPO, file))).toBe(true);
    expect(globKey(file)).toBe(
      relative(SHOWCASE, join(REPO, file)).split("\\").join("/"),
    );
    expect(keyFile(globKey(file))).toBe(file);
  });

  it("every glob of both registries starts where the keys start, in Aurora's package", () => {
    for (const name of ["registry.ts", "registry-eager.ts"]) {
      const text = readFileSync(join(SHOWCASE, name), "utf8");
      // Every pattern of every import.meta.glob call, negations included.
      const calls = [
        ...text.matchAll(/import\.meta\.glob\s*(?:<[^>]*>)?\s*\(([\s\S]*?)\)/g),
      ];
      const globs = calls.flatMap(([, args]) =>
        [...args!.matchAll(/["'`](!?[^"'`]+)["'`]/g)]
          .map((m) => m[1]!)
          .filter((p) => /^!?\.{1,2}\//.test(p)),
      );
      expect(calls.length, name).toBeGreaterThan(0);
      expect(globs.length, name).toBeGreaterThan(0);
      for (const glob of globs) {
        const pattern = glob.replace(/^!/, "");
        expect(pattern.startsWith(globKey("")), `${name}: ${glob}`).toBe(true);
        // No application specimen: the Atlas renders Aurora's package only.
        expect(
          relative(REPO, join(SHOWCASE, pattern)).split("\\").join("/"),
          `${name}: ${glob}`,
        ).toMatch(/^packages\//);
      }
    }
  });
});
