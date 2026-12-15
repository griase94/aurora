/**
 * Atlas's quick start: the install line is derived from
 * packages/svelte and packages/tokens package.json, so a scope rename is a
 * one-line change there. No Atlas source may spell a published scope, and an
 * unpublished package (private, or the 0.0.0 placeholder) is never offered
 * with a version pin it does not have.
 */
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  ALIAS,
  auroraPackages,
  installCommand,
  isPublished,
  packageFacts,
  type AuroraPackages,
} from "../../apps/docs/src/lib/kit/showcase/install";

const ROOT = resolve(__dirname, "..", "..");
const SC = join(ROOT, "apps/docs/src/lib/kit/showcase");
/** The same function the build calls (vite.config.ts), over the same files. */
const manifest = (dir: string) =>
  JSON.parse(readFileSync(join(ROOT, dir, "package.json"), "utf8"));
// Released with npm on, so the command under test is the registry one.
const real: AuroraPackages = {
  ...auroraPackages(
    { ...manifest("packages/svelte"), private: false, version: "0.1.1" },
    { ...manifest("packages/tokens"), private: false, version: "0.1.1" },
    true,
  ),
};

describe("Atlas install line", () => {
  it("names the published packages under the import aliases", () => {
    const cmd = installCommand(real);
    expect(cmd).toContain(`${ALIAS.svelte}@npm:${real.svelte.name}`);
    expect(cmd).toContain(`${ALIAS.tokens}@npm:${real.tokens.name}`);
    for (const peer of real.svelte.peers) expect(cmd).toContain(peer);
  });
  it("puts one package on a line, each continued with a backslash", () => {
    const lines = installCommand(real).split("\n");
    expect(lines[0]).toBe("pnpm add \\");
    expect(lines[1]).toMatch(/^ {2}@aurora\/svelte@npm:\S+ \\$/);
    expect(Math.max(...lines.map((l) => l.length))).toBeLessThan(80);
  });
  it("derives the facts by the build's rules", () => {
    expect(
      packageFacts({
        name: "@x/a",
        version: "1.0.0",
        peerDependencies: { svelte: "^5", bits: "^1" },
        peerDependenciesMeta: { bits: { optional: true } },
      }),
    ).toEqual({
      name: "@x/a",
      version: "1.0.0",
      private: false,
      peers: ["svelte"],
    });
    expect(packageFacts({ name: "@x/a", version: "0.0.0" }).private).toBe(true);
    expect(
      packageFacts({ name: "@x/a", version: "1.0.0", private: true }).private,
    ).toBe(true);
  });
  it("follows a rename of the published name", () => {
    // A scope that is not the repository's, joined from parts: the Aurora
    // repository's scope check reads every `@<scope>/aurora-<name>` literal
    // as a stale name after a rename.
    const other = (name: string) => `@someone/${"aurora"}-${name}`;
    const renamed: AuroraPackages = {
      ...real,
      svelte: { ...real.svelte, name: other("svelte") },
      tokens: { ...real.tokens, name: other("tokens") },
    };
    expect(installCommand(renamed)).toContain(`@npm:${other("svelte")}`);
    expect(installCommand(renamed)).not.toContain(real.svelte.name);
  });
  it("pins a version only once the packages are published", () => {
    const unpublished = {
      ...real,
      svelte: { ...real.svelte, private: true, version: "0.0.0" },
      tokens: { ...real.tokens, private: true, version: "0.0.0" },
      channel: "workspace" as const,
    };
    expect(isPublished(unpublished)).toBe(false);
    expect(installCommand(unpublished)).not.toMatch(/@\^/);
    const out = { ...real.svelte, private: false, version: "1.2.0" };
    expect(installCommand({ ...real, svelte: out, tokens: out })).toContain(
      "@^1.2.0",
    );
  });
  it("no Atlas source spells a published package scope", () => {
    const scope = real.svelte.name.split("/")[0]!;
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (
          /\.(svelte|ts)$/.test(f) &&
          readFileSync(p, "utf8").includes(scope)
        )
          hits.push(p.slice(SC.length + 1));
      }
    };
    walk(SC);
    expect(hits).toEqual([]);
  });
});
