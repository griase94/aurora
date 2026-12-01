// @vitest-environment node
/**
 * The agent index's install facts follow where a build is distributed: a
 * workspace build installs nothing, a release build prints the release-asset
 * entries of docs/CONSUMING.md, and only a release the workflow also sends to
 * npm prints the registry command.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  installSection,
  NPM_PUBLISH_ENV,
  packageFacts,
  repositoryOf,
} from "../../apps/docs/scripts/kit-package";

const REPO = resolve(__dirname, "..", "..");
const manifest = (dir: string) =>
  JSON.parse(readFileSync(join(REPO, dir, "package.json"), "utf8"));
const svelte = manifest("packages/svelte");
const tokens = manifest("packages/tokens");
const repository = repositoryOf(svelte);

/** The manifests as the release build leaves them: a version, no `private`. */
function released(version: string) {
  const strip = (m: Record<string, unknown>) => {
    const { private: _private, ...rest } = m;
    return { ...rest, version } as typeof svelte;
  };
  return { svelte: strip(svelte), tokens: strip(tokens) };
}

describe("the install facts by channel", () => {
  it("a workspace build installs nothing and says it is not published", () => {
    const p = packageFacts({ svelte, tokens, npm: true });
    expect(p.channel).toBe("workspace");
    expect(p.published).toBe(false);
    expect(p.install).toBeNull();
    const text = installSection(p).join("\n");
    expect(text).toContain("not published to the registry yet");
    expect(text).toContain("consumes them as workspace packages");
    expect(text).not.toContain("pnpm add");
  });

  it("a release distributed as assets prints the release URLs and the overrides", () => {
    const p = packageFacts({ ...released("0.1.1"), npm: false });
    expect(p.channel).toBe("release-assets");
    expect(p.published).toBe(false);
    const base = `https://github.com/${repository}/releases/download/v0.1.1`;
    const svelteUrl = `${base}/${svelte.name.slice(1).replace("/", "-")}-0.1.1.tgz`;
    const tokensUrl = `${base}/${tokens.name.slice(1).replace("/", "-")}-0.1.1.tgz`;
    expect(JSON.parse(p.install!)).toEqual({
      dependencies: { [p.alias]: svelteUrl, [p.tokensAlias]: tokensUrl },
      pnpm: {
        overrides: { [svelte.name]: svelteUrl, [tokens.name]: tokensUrl },
      },
    });
    const text = installSection(p).join("\n");
    expect(text).toContain("not on the npm registry");
    expect(text).toContain("```json");
    expect(text).toContain(svelteUrl);
    expect(text).not.toContain("pnpm add");
    expect(text).not.toContain("npmjs.com");
  });

  it("a release the workflow also sends to npm prints the registry command", () => {
    const p = packageFacts({ ...released("0.1.1"), npm: true });
    expect(p.channel).toBe("npm");
    expect(p.published).toBe(true);
    expect(p.install).toBe(
      `pnpm add ${p.alias}@npm:${svelte.name}@0.1.1 ${p.tokensAlias}@npm:${tokens.name}@0.1.1`,
    );
    const text = installSection(p).join("\n");
    expect(text).toContain("Packages (npmjs.com)");
    expect(text).not.toContain("releases/download");
  });

  it("reads the npm switch from the variable the release build sets, and only its value true", () => {
    const before = process.env[NPM_PUBLISH_ENV];
    try {
      process.env[NPM_PUBLISH_ENV] = "true";
      expect(packageFacts(released("0.1.1")).channel).toBe("npm");
      // The workflow's `vars.NPM_PUBLISH == 'true'` ignores case.
      process.env[NPM_PUBLISH_ENV] = "True";
      expect(packageFacts(released("0.1.1")).channel).toBe("npm");
      process.env[NPM_PUBLISH_ENV] = "1";
      expect(packageFacts(released("0.1.1")).channel).toBe("release-assets");
      process.env[NPM_PUBLISH_ENV] = "";
      expect(packageFacts(released("0.1.1")).channel).toBe("release-assets");
      delete process.env[NPM_PUBLISH_ENV];
      expect(packageFacts(released("0.1.1")).channel).toBe("release-assets");
    } finally {
      if (before === undefined) delete process.env[NPM_PUBLISH_ENV];
      else process.env[NPM_PUBLISH_ENV] = before;
    }
    const workflow = readFileSync(
      join(REPO, ".github/workflows/release-build.yml"),
      "utf8",
    );
    expect(workflow).toContain(`${NPM_PUBLISH_ENV}: \${{ vars.NPM_PUBLISH }}`);
    const release = readFileSync(
      join(REPO, ".github/workflows/release.yml"),
      "utf8",
    );
    expect(release).toContain("vars.NPM_PUBLISH == 'true'");
  });

  it("prints the release-asset entries docs/CONSUMING.md documents", () => {
    const doc = readFileSync(join(REPO, "docs/CONSUMING.md"), "utf8");
    const today = doc.slice(doc.indexOf("## Today: release assets"));
    const block = /```json\n([\s\S]*?)\n```/.exec(today)?.[1];
    expect(block).toBeTruthy();
    const documented = JSON.parse(block!) as {
      dependencies: Record<string, string>;
      pnpm: { overrides: Record<string, string> };
    };
    // The document writes 0.1.0 and `<owner>`; generate the same version.
    const p = packageFacts({ ...released("0.1.0"), npm: false });
    const owner = repository.split("/")[0]!;
    const generated = JSON.parse(
      p.install!.replaceAll(
        `https://github.com/${owner}/`,
        "https://github.com/<owner>/",
      ),
    ) as typeof documented;
    expect(generated.pnpm.overrides).toEqual(documented.pnpm.overrides);
    for (const [alias, url] of Object.entries(documented.dependencies))
      expect(generated.dependencies[alias]).toBe(url);
  });
});
