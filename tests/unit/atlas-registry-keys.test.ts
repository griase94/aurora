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
import { rootGlob } from "../../apps/docs/src/lib/kit/showcase/plugins/atlas-specimens.js";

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

  it("the registries glob nothing themselves: the config's specimens, in Aurora's package", () => {
    for (const name of ["registry.ts", "registry-eager.ts"]) {
      const text = readFileSync(join(SHOWCASE, name), "utf8");
      expect(text, name).not.toMatch(/import\.meta\.glob/);
      expect(text, name).toMatch(/from "virtual:atlas-specimens(-eager)?"/);
    }
    const config = readFileSync(join(SHOWCASE, "vite.config.ts"), "utf8");
    // No application specimen: the Atlas renders Aurora's package only.
    expect(config).toContain(
      'const KIT_LIB = join(REPO, "packages/svelte/src/lib");',
    );
    expect(config).toContain(
      'specimens: [join(KIT_LIB, "components/**/*.showcase.svelte")],',
    );
    expect(
      rootGlob(SHOWCASE, join(REPO, "packages/svelte/src/lib/components/x")),
    ).toBe("/" + globKey("packages/svelte/src/lib/components/x"));
  });
});
