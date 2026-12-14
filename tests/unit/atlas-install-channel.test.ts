// @vitest-environment node
/**
 * The Atlas install page follows where a build is distributed, by the same
 * rules as the agent index (tests/unit/kit-install-channel.test.ts): a
 * workspace build is not installable, a release distributed as assets shows
 * the two release tarballs, and only a release the workflow also sends to npm
 * shows the registry command.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  ALIAS,
  auroraPackages,
  installCommand,
  peersCommand,
  isPublished,
  releaseAssetInstall,
} from "../../apps/docs/src/lib/kit/showcase/install";
import {
  NPM_PUBLISH_ENV,
  npmPublishFromEnv,
} from "../../scripts/lib/install-channel.mjs";
import { packageFacts as indexFacts } from "../../apps/docs/scripts/kit-package";

const REPO = resolve(__dirname, "..", "..");
const manifest = (dir: string) =>
  JSON.parse(readFileSync(join(REPO, dir, "package.json"), "utf8"));
const svelte = manifest("packages/svelte");
const tokens = manifest("packages/tokens");

/** The manifests as the release build leaves them: a version, no `private`. */
function released(version: string) {
  const strip = (m: Record<string, unknown>) => {
    const { private: _private, ...rest } = m;
    return { ...rest, version } as typeof svelte;
  };
  return { svelte: strip(svelte), tokens: strip(tokens) };
}
const build = (npm: boolean, version = "0.1.1") =>
  auroraPackages(released(version).svelte, released(version).tokens, npm);

describe("the Atlas install page by channel", () => {
  it("a workspace build is not installable", () => {
    const p = auroraPackages(
      { ...svelte, private: true },
      { ...tokens, private: true },
      true,
    );
    expect(p.channel).toBe("workspace");
    expect(isPublished(p)).toBe(false);
    expect(installCommand(p)).not.toMatch(/@\^/);
  });

  it("a release distributed as assets shows the two tarball URLs of the release", () => {
    const p = build(false);
    expect(p.channel).toBe("release-assets");
    expect(isPublished(p)).toBe(false);
    const base = `https://github.com/${p.repository}/releases/download/v0.1.1`;
    const url = (name: string) =>
      `${base}/${name.slice(1).replace("/", "-")}-0.1.1.tgz`;
    expect(JSON.parse(releaseAssetInstall(p))).toEqual({
      dependencies: {
        [ALIAS.svelte]: url(svelte.name),
        [ALIAS.tokens]: url(tokens.name),
      },
      pnpm: {
        overrides: {
          [svelte.name]: url(svelte.name),
          [tokens.name]: url(tokens.name),
        },
      },
    });
  });

  it("prints the same entries as the agent index", () => {
    const p = build(false);
    expect(releaseAssetInstall(p)).toBe(
      indexFacts({ ...released("0.1.1"), npm: false }).install,
    );
  });

  it("a release the workflow also sends to npm shows the registry command", () => {
    const p = build(true);
    expect(p.channel).toBe("npm");
    expect(isPublished(p)).toBe(true);
    expect(installCommand(p)).toContain(`@npm:${svelte.name}@^0.1.1`);
  });

  it("agrees with the agent index on the channel for every input", () => {
    for (const npm of [false, true]) {
      expect(build(npm).channel).toBe(
        indexFacts({ ...released("0.1.1"), npm }).channel,
      );
    }
    const priv = { ...svelte, private: true };
    expect(auroraPackages(priv, tokens, true).channel).toBe(
      indexFacts({ svelte: priv, tokens, npm: true }).channel,
    );
  });

  it("reads the npm switch from the one variable, and only its value true", () => {
    expect(npmPublishFromEnv({ [NPM_PUBLISH_ENV]: "true" })).toBe(true);
    expect(npmPublishFromEnv({ [NPM_PUBLISH_ENV]: "True" })).toBe(true);
    expect(npmPublishFromEnv({ [NPM_PUBLISH_ENV]: "1" })).toBe(false);
    expect(npmPublishFromEnv({ [NPM_PUBLISH_ENV]: "" })).toBe(false);
    expect(npmPublishFromEnv({})).toBe(false);
  });
});

describe("the Atlas page keeps the peers command on every channel", () => {
  it("names the peers apart from the release-asset entries", () => {
    const p = build(false);
    expect(peersCommand(p)).toMatch(/^pnpm add /);
    expect(releaseAssetInstall(p)).not.toContain("pnpm add");
    expect(installCommand(build(true))).toContain(peersCommand(p));
  });
});
