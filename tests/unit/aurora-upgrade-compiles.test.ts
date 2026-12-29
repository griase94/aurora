// @vitest-environment node
/**
 * The app's own compiler and printer build what the package ships as source.
 * `aurora-upgrade check` says which part they cannot build, before the app's
 * build stops in a file nobody there wrote.
 */
import { mkdirSync, mkdtempSync, renameSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { main } from "../../packages/svelte/upgrade/cli.mjs";
import {
  toolsOf,
  unbuildable,
} from "../../packages/svelte/upgrade/compiles.mjs";
import type { Tools } from "../../packages/svelte/upgrade/compiles.mjs";
import { fileTempRoot } from "../_helpers/temp-root.js";

const TMP = fileTempRoot("aurora-upgrade-compiles");
const HERE = join(import.meta.dirname, "../../packages/svelte");
const tools = (await toolsOf(HERE)) as Tools;

const files: Record<string, string> = {
  "node_modules/@aurora/svelte/package.json": JSON.stringify({
    name: "@aurora/svelte",
    exports: { "./*": { svelte: "./dist/*/index.js" } },
  }),
  "node_modules/@aurora/svelte/dist/good/index.js":
    'export { default as Good } from "./Good.svelte";',
  "node_modules/@aurora/svelte/dist/good/Good.svelte":
    '<script lang="ts">\n  let { a = "" }: { a?: string } = $props();\n</script>\n{#snippet row(b: string)}{b}{/snippet}\n{@render row(a)}\n',
  "node_modules/@aurora/svelte/dist/good/state.svelte.js":
    "export const s = $state({ n: 0 });",
  "node_modules/@aurora/svelte/dist/other/index.js":
    'export { default as Other } from "./Other.svelte";',
  "node_modules/@aurora/svelte/dist/other/Other.svelte": "<p>unbuildable</p>",
  "package.json": '{ "dependencies": { "@aurora/svelte": "*" } }',
  "src/app.css": '@import "@aurora/svelte/css";\n',
  "src/app.html": "<html></html>\n",
  "src/Page.svelte":
    '<script>\n  import { Good } from "@aurora/svelte/good";\n</script>\n<Good />\n',
};
const appWith = (more: Record<string, string> = {}) => {
  const app = mkdtempSync(join(TMP, "app-"));
  for (const [path, text] of Object.entries({ ...files, ...more })) {
    mkdirSync(dirname(join(app, path)), { recursive: true });
    writeFileSync(join(app, path), text);
  }
  return app;
};
const pkgOf = (app: string) => join(app, "node_modules/@aurora/svelte");
/** A printer that leaves the mark of an optional parameter in the JavaScript. */
const leaky = {
  ...tools,
  compile: (code: string, options: object) =>
    code.includes("unbuildable")
      ? { js: { code: "const row = (label?) => {};" } }
      : tools.compile(code, options),
};

describe("the tools of an app", () => {
  it("are its Svelte and the printer Svelte itself loads", () => {
    expect(tools.version).toMatch(/^5\./);
    expect(tools.printer).toMatch(/^\d+\./);
  });

  it("are not the bundle `require` gets, which has a printer of its own", () => {
    const bundle = createRequire(join(HERE, "package.json"))("svelte/compiler");
    expect(tools.compile).not.toBe(bundle.compile);
  });

  it("are none where Svelte is not installed", async () => {
    const none = await toolsOf(mkdtempSync(join(TMP, "none-")));
    expect((none as { missing: string }).missing).toContain("svelte");
  });
});

describe("what cannot be built", () => {
  it("is nothing where compiler and printer agree", () => {
    expect(unbuildable(pkgOf(appWith()), tools)).toEqual([]);
  });

  it("is named where the printed text is no JavaScript", () => {
    const [bad, ...more] = unbuildable(pkgOf(appWith()), leaky);
    expect(more).toEqual([]);
    expect(bad?.file).toBe("other/Other.svelte");
    expect(bad?.why).toContain("Unexpected token");
  });

  it("is named where the compiler refuses a component or a module", () => {
    const dist = "node_modules/@aurora/svelte/dist";
    const app = appWith({
      [`${dist}/good/Good.svelte`]: "{#if}",
      [`${dist}/good/state.svelte.js`]: "export const s = $state(;",
    });
    expect(unbuildable(pkgOf(app), tools).map((b) => b.file)).toEqual([
      "good/Good.svelte",
      "good/state.svelte.js",
    ]);
  });
});

describe("aurora-upgrade check", () => {
  const check = (app: string, own: Tools | { missing: string }) => {
    const out: string[] = [];
    const opts = {
      cwd: app,
      pkg: pkgOf(app),
      entries: [],
      version: "0.34.0",
      log: (l: string) => out.push(l),
      tools: own,
    };
    expect(main(["apply", "--from", "0.33.0"], opts)).toBe(0);
    out.length = 0;
    return { code: main(["check"], opts), said: out.join("\n") };
  };

  it("asks about the parts the app uses, and no others", () => {
    expect(check(appWith(), leaky).code).toBe(0);
  });

  it("says so where the app's Svelte does not load", () => {
    const { code, said } = check(appWith(), { missing: "no svelte here" });
    expect(code).toBe(0);
    expect(said).toContain("Did not try to build Aurora's parts");
    expect(said).toContain("no svelte here");
  });

  it("says so where the linked package was never built", () => {
    const app = appWith();
    renameSync(join(pkgOf(app), "dist"), join(app, "elsewhere"));
    const { code, said } = check(app, tools);
    expect(code).toBe(0);
    expect(said).toContain("the package has no dist");
  });

  it("is red, with the versions and the part", () => {
    const page = files["src/Page.svelte"]!.replaceAll("Good", "Other").replace(
      "/good",
      "/other",
    );
    const { code, said } = check(appWith({ "src/Page.svelte": page }), leaky);
    expect(code).toBe(1);
    expect(said).toContain(`Svelte ${tools.version} with esrap`);
    expect(said).toContain("other/Other.svelte: Unexpected token");
    expect(said).toContain("lock file");
  });
});
