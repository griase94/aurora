// @vitest-environment node
/**
 * The link guard (scripts/check-aurora-links.mjs): Aurora reaches the
 * app through the workspace only, never as a `link:` or `file:` spec.
 */
import { describe, expect, it } from "vitest";
import {
  findLinks,
  packageJsonLinks,
  yamlLinks,
} from "../../scripts/check-aurora-links.mjs";

const pkg = (body: Record<string, unknown>) => JSON.stringify(body);

describe("package.json", () => {
  it("refuses a link: or file: spec for an Aurora package, in any field", () => {
    expect(
      packageJsonLinks(
        "package.json",
        pkg({
          dependencies: { "@aurora/svelte": "link:../aurora/packages/svelte" },
          devDependencies: { "@griase94/aurora-tokens": "file:../t.tgz" },
          pnpm: { overrides: { "@aurora/tokens": "link:../tokens" } },
          resolutions: {
            "@aurora/svelte": "npm:@griase94/aurora-svelte@file:../x",
          },
        }),
      ),
    ).toHaveLength(4);
  });

  it("lets the workspace alias, other packages and plain versions pass", () => {
    expect(
      packageJsonLinks(
        "package.json",
        pkg({
          devDependencies: {
            "@aurora/svelte": "workspace:@griase94/aurora-svelte@*",
            "@griase94/aurora-tokens": "workspace:*",
            "some-tool": "link:../some-tool",
          },
          peerDependencies: { "@aurora/tokens": "^0.1.0" },
        }),
      ),
    ).toEqual([]);
  });
});

describe("pnpm-workspace.yaml and pnpm-lock.yaml", () => {
  it("refuses an override and an importer specifier that link", () => {
    const workspace = [
      "packages:",
      "  - .",
      "overrides:",
      "  '@aurora/svelte': link:../aurora/packages/svelte",
      "",
    ].join("\n");
    expect(yamlLinks("pnpm-workspace.yaml", workspace)).toEqual([
      "pnpm-workspace.yaml:4: '@aurora/svelte' is pinned to link:../aurora/packages/svelte",
    ]);
    const lock = [
      "importers:",
      "  .:",
      "    devDependencies:",
      "      '@aurora/svelte':",
      "        specifier: file:../aurora-svelte-0.1.0.tgz",
      "        version: file:../aurora-svelte-0.1.0.tgz",
      "",
    ].join("\n");
    expect(yamlLinks("pnpm-lock.yaml", lock)).toEqual([
      "pnpm-lock.yaml:5: '@aurora/svelte' is specified as file:../aurora-svelte-0.1.0.tgz",
    ]);
  });

  it("keeps the lockfile's record of a workspace package", () => {
    const lock = [
      "importers:",
      "  .:",
      "    devDependencies:",
      "      '@aurora/svelte':",
      "        specifier: workspace:@griase94/aurora-svelte@*",
      "        version: link:packages/svelte",
      "      some-tool:",
      "        specifier: link:../some-tool",
      "        version: link:../some-tool",
      "",
    ].join("\n");
    expect(yamlLinks("pnpm-lock.yaml", lock)).toEqual([]);
  });
});

describe("this checkout", () => {
  it("names Aurora through the workspace only", () => {
    expect(findLinks()).toEqual([]);
  });
});
