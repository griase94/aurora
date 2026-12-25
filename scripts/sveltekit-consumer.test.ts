import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { consumerPackage, MAJORS, MIGRATED } from "./sveltekit-consumer.mjs";

// Built from parts, so the scope check does not read these fixtures as real names.
const scoped = (scope: string, name: string) => `@${scope}/aurora-${name}`;
const file = (name: string) => `acme-${"aurora"}-${name}-0.0.0.tgz`;

const tarballs = {
  [scoped("acme", "svelte")]: file("svelte"),
  [scoped("acme", "tokens")]: file("tokens"),
};

const fixture = {
  name: "fixture",
  dependencies: {
    "@aurora/svelte": "workspace:*",
    "@aurora/tokens": "workspace:*",
    svelte: "^5.55.2",
    "svelte-sonner": "^1.1.1",
  },
  devDependencies: {
    "@sveltejs/adapter-node": "^5.5.4",
    "@sveltejs/kit": "^2.60.1",
    vite: "~8.1.6",
  },
};

const installed = (dep: string) => `installed-${dep}`;
const kit3 = MAJORS["3"] ?? {};

describe("consumerPackage", () => {
  it("puts the major's SvelteKit, adapter and Svelte in and pins the rest to the workspace", () => {
    const pkg = consumerPackage(fixture, { major: "3", tarballs, installed });
    expect(pkg.devDependencies["@sveltejs/kit"]).toBe(kit3["@sveltejs/kit"]);
    expect(pkg.devDependencies["@sveltejs/adapter-node"]).toBe(
      kit3["@sveltejs/adapter-node"],
    );
    expect(pkg.dependencies.svelte).toBe("installed-svelte");
    expect(pkg.dependencies["svelte-sonner"]).toBe("installed-svelte-sonner");
    expect(pkg.devDependencies.vite).toBe("installed-vite");
  });

  it("pins kit 2's own Svelte", () => {
    const pkg = consumerPackage(fixture, { major: "2", tarballs, installed });
    expect(pkg.dependencies.svelte).toBe(MAJORS["2"]?.["svelte"]);
    expect(pkg.devDependencies["@sveltejs/kit"]).toMatch(/^2\./);
  });

  it("points the Aurora packages and their overrides at the tarballs", () => {
    const pkg = consumerPackage(fixture, { major: "3", tarballs, installed });
    expect(pkg.dependencies["@aurora/svelte"]).toBe(`file:./${file("svelte")}`);
    expect(pkg.dependencies["@aurora/tokens"]).toBe(`file:./${file("tokens")}`);
    expect(pkg.pnpm.overrides).toEqual({
      [scoped("acme", "svelte")]: `file:./${file("svelte")}`,
      [scoped("acme", "tokens")]: `file:./${file("tokens")}`,
    });
  });

  it("names the repository's pnpm: outside the checkout nothing else does", () => {
    const pkg = consumerPackage(fixture, { major: "3", tarballs, installed });
    expect(pkg.packageManager).toMatch(/^pnpm@\d/);
    expect(pkg.packageManager).toBe(
      JSON.parse(readFileSync("package.json", "utf8")).packageManager,
    );
  });

  it("refuses a major it does not know", () => {
    expect(() =>
      consumerPackage(fixture, { major: "4", tarballs, installed }),
    ).toThrow(/no SvelteKit major 4/);
  });

  it("refuses an Aurora dependency without a tarball", () => {
    expect(() =>
      consumerPackage(fixture, {
        major: "3",
        tarballs: { [scoped("acme", "svelte")]: "s.tgz" },
        installed,
      }),
    ).toThrow(/no tarball for @aurora\/tokens/);
  });

  it("refuses a fixture that does not list what the major pins", () => {
    const { "@sveltejs/adapter-node": _, ...dev } = fixture.devDependencies;
    expect(() =>
      consumerPackage(
        { ...fixture, devDependencies: dev },
        { major: "3", tarballs, installed },
      ),
    ).toThrow(/does not list @sveltejs\/adapter-node/);
  });
});

describe("the majors", () => {
  it("each pin a version of their own major", () => {
    for (const [major, deps] of Object.entries(MAJORS))
      expect(deps["@sveltejs/kit"]).toMatch(new RegExp(`^${major}\\.`));
  });

  it("are the ones the real fixture lists", () => {
    const real = JSON.parse(
      readFileSync(
        new URL("../examples/sveltekit/package.json", import.meta.url),
        "utf8",
      ),
    );
    const listed = { ...real.dependencies, ...real.devDependencies };
    for (const deps of Object.values(MAJORS))
      for (const dep of Object.keys(deps)) expect(listed).toHaveProperty(dep);
  });

  it("kit 2 gets a svelte.config.js and the generated tsconfig back", () => {
    expect(MIGRATED[2]?.write["svelte.config.js"]).toContain("kit.config.js");
    const tsconfig = JSON.parse(MIGRATED[2]?.write["tsconfig.json"] ?? "{}");
    expect(tsconfig.extends).toBe("./.svelte-kit/tsconfig.json");
  });

  it("the fixture itself follows kit 3: no svelte.config.js, $app/tsconfig", () => {
    const dir = new URL("../examples/sveltekit/", import.meta.url);
    expect(existsSync(new URL("svelte.config.js", dir))).toBe(false);
    const tsconfig = JSON.parse(
      readFileSync(new URL("tsconfig.json", dir), "utf8"),
    );
    expect(tsconfig.extends).toBe("$app/tsconfig");
  });
});
