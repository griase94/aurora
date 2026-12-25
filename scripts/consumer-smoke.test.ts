import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  consumerManifest,
  expandEntry,
  exportEntries,
  importSpecifiers,
  nodeGraph,
  topLevel,
} from "./consumer-smoke.mjs";

// Built from parts, so the scope check does not read these fixtures as real names.
const scoped = (scope: string, name: string) => `@${scope}/aurora-${name}`;

/** A temporary directory, removed after `fn`. */
function withDir<T>(fn: (dir: string) => T): T {
  const dir = mkdtempSync(join(tmpdir(), "aurora-smoke-unit-"));
  try {
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function write(root: string, files: Record<string, string>) {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
}

describe("exportEntries", () => {
  it("lists every subpath but package.json, with its plain target", () => {
    expect(
      exportEntries({
        ".": { types: "./dist/index.d.ts", default: "./dist/index.js" },
        "./button": {
          types: "./dist/b/index.d.ts",
          svelte: "./dist/b/index.js",
          default: "./dist/b/index.js",
        },
        "./css": "./dist/aurora.css",
        "./tokens.json": "./dist/tokens.json",
        "./*": "./dist/*.js",
        "./package.json": "./package.json",
      }),
    ).toEqual([
      { key: ".", target: "./dist/index.js" },
      { key: "./button", target: "./dist/b/index.js" },
      { key: "./css", target: "./dist/aurora.css" },
      { key: "./tokens.json", target: "./dist/tokens.json" },
      { key: "./*", target: "./dist/*.js" },
    ]);
  });

  it("reads a string or a conditions-only map as the entry `.`", () => {
    expect(exportEntries("./index.js")).toEqual([
      { key: ".", target: "./index.js" },
    ]);
    expect(exportEntries({ import: "./i.js", default: "./d.js" })).toEqual([
      { key: ".", target: "./i.js" },
    ]);
  });

  it("finds no entry in a map that exports only package.json, or none", () => {
    expect(exportEntries({ "./package.json": "./package.json" })).toEqual([]);
    expect(exportEntries(undefined)).toEqual([]);
  });
});

describe("expandEntry", () => {
  it("turns a wildcard into one subpath per matching file", () =>
    withDir((dir) => {
      write(dir, {
        "dist/locales/de.js": "",
        "dist/locales/en.js": "",
        "dist/locales/en.d.ts": "",
      });
      expect(expandEntry("./locales/*", "./dist/locales/*.js", dir)).toEqual([
        "./locales/de",
        "./locales/en",
      ]);
      expect(expandEntry("./x/*", "./dist/x/*.js", dir)).toEqual([]);
      expect(expandEntry("./button", "./dist/b.js", dir)).toEqual(["./button"]);
    }));
});

describe("nodeGraph", () => {
  it("follows relative imports and refuses Svelte, CSS and $app modules", () =>
    withDir((dir) => {
      write(dir, {
        "plain.js": 'import { x } from "./lib/x.js";\nexport * from "clsx";\n',
        "lib/x.js": "/* import C from './C.svelte' */\nexport const x = 1;\n",
        "comp.js": 'export { default as C } from "./lib/C.svelte";\n',
        "deep.js": 'export * from "./lib/styled.js";\n',
        "lib/styled.js": 'import "./s.css";\nexport const y = 1;\n',
        "kit.js": 'import { goto } from "$app/navigation";\nexport { goto };\n',
        "lazy.js": 'export const load = () => import("./lib/C.svelte");\n',
        "lib/C.svelte": "<p>c</p>",
        "lib/s.css": "p{}",
      });
      expect(nodeGraph(join(dir, "plain.js"))).toEqual({
        loadable: true,
        missing: [],
      });
      expect(nodeGraph(join(dir, "comp.js"))).toEqual({
        loadable: false,
        missing: [],
      });
      expect(nodeGraph(join(dir, "deep.js"))).toEqual({
        loadable: false,
        missing: [],
      });
      expect(nodeGraph(join(dir, "kit.js"))).toEqual({
        loadable: false,
        missing: [],
      });
      expect(nodeGraph(join(dir, "lazy.js"))).toEqual({
        loadable: false,
        missing: [],
      });
    }));

  it("names an import that no file answers, as Node reads it, at any depth", () =>
    withDir((dir) => {
      write(dir, {
        "noext.js": 'export { x } from "./lib/x";\n',
        "folder.js": 'export { x } from "./lib";\n',
        "gone.js": 'export { x } from "./lib/gone.js";\n',
        "deep.js": 'export * from "./lib/two.js";\n',
        "lib/two.js": 'export { x } from "./x";\n',
        "lib/x.js": "export const x = 1;\n",
        "first.js": 'import "./C.svelte";\nexport * from "./lib/gone.js";\n',
        "last.js": 'export * from "./lib/gone.js";\nimport "./s.css";\n',
        "nosvelte.js": 'import "./None.svelte";\n',
        "C.svelte": "<p>c</p>",
        "s.css": "p{}",
      });
      const missing = (entry: string) => {
        const graph = nodeGraph(join(dir, entry));
        expect(graph.loadable).toBe(false);
        return graph.missing.map((m) => [relative(dir, m.from), m.spec]);
      };
      expect(missing("noext.js")).toEqual([["noext.js", "./lib/x"]]);
      expect(missing("folder.js")).toEqual([["folder.js", "./lib"]]);
      expect(missing("gone.js")).toEqual([["gone.js", "./lib/gone.js"]]);
      expect(missing("deep.js")).toEqual([["lib/two.js", "./x"]]);
      expect(missing("first.js")).toEqual([["first.js", "./lib/gone.js"]]);
      expect(missing("last.js")).toEqual([["last.js", "./lib/gone.js"]]);
      expect(missing("nosvelte.js")).toEqual([
        ["nosvelte.js", "./None.svelte"],
      ]);
    }));

  it("takes an import in a comment, a string or a template for text", () => {
    expect(
      importSpecifiers(
        'const a = 1; // import "./gone.js"\nconst b = \'import("./gone.js")\';\nconst c = `${a}\nimport x from "./gone.js";\n`;\nimport "./real.js?v=1";\n',
      ),
    ).toEqual(["./real.js?v=1"]);
  });

  it("reads static, re-export and dynamic specifiers", () => {
    expect(
      importSpecifiers(
        'import a from "a";\nimport { b } from \'./b.js\';\nexport * from "./c.js";\nimport "./d.css";\nconst e = await import("./e.js");\n',
      ),
    ).toEqual(["a", "./b.js", "./c.js", "./d.css", "./e.js"]);
  });
});

describe("consumerManifest", () => {
  const tgz = (name: string) =>
    `file:./${["example", "aurora", name, "0.1.0.tgz"].join("-")}`;

  it("lists only the top-level package and overrides every sibling", () => {
    const widgets = {
      name: scoped("example", "widgets"),
      version: "0.1.0",
      dependencies: { [scoped("example", "core")]: "0.1.0" },
    };
    const core = { name: scoped("example", "core"), version: "0.1.0" };
    expect(consumerManifest([widgets, core])).toEqual({
      name: "aurora-consumer-smoke",
      private: true,
      type: "module",
      // Outside the checkout nothing else says which pnpm runs.
      packageManager: JSON.parse(readFileSync("package.json", "utf8"))
        .packageManager,
      dependencies: { "@aurora/widgets": tgz("widgets") },
      pnpm: {
        overrides: {
          [scoped("example", "core")]: tgz("core"),
          [scoped("example", "widgets")]: tgz("widgets"),
        },
      },
    });
  });

  it("installs a lone package under its @aurora key", () => {
    expect(
      consumerManifest([
        { name: scoped("example", "widgets"), version: "0.1.0" },
      ]).dependencies,
    ).toEqual({ "@aurora/widgets": tgz("widgets") });
  });

  it("refuses a name outside the aurora pattern or mixed versions", () => {
    expect(() =>
      consumerManifest([{ name: "left-pad", version: "1.0.0" }]),
    ).toThrow();
    expect(() =>
      consumerManifest([
        { name: scoped("example", "a"), version: "0.1.0" },
        { name: scoped("example", "b"), version: "0.2.0" },
      ]),
    ).toThrow(/disagree/);
  });
});

describe("topLevel", () => {
  it("falls back to every package when all depend on each other", () => {
    const a = {
      name: scoped("x", "a"),
      version: "1.0.0",
      peerDependencies: { [scoped("x", "b")]: "1.0.0" },
    };
    const b = {
      name: scoped("x", "b"),
      version: "1.0.0",
      dependencies: { [scoped("x", "a")]: "1.0.0" },
    };
    expect(topLevel([a, b])).toEqual([a, b]);
  });
});

describe("consumer-smoke on packed tarballs", () => {
  const script = join(
    dirname(fileURLToPath(import.meta.url)),
    "consumer-smoke.mjs",
  );

  /**
   * Packs each fixture package into `<work>/example-aurora-<name>-0.1.0.tgz`
   * and runs the smoke on that directory.
   */
  function smoke(
    packages: Record<
      string,
      { manifest: object; files: Record<string, string> }
    >,
  ) {
    const work = mkdtempSync(join(tmpdir(), "aurora-smoke-fixture-"));
    try {
      for (const [name, { manifest, files }] of Object.entries(packages)) {
        const root = join(work, "src", name, "package");
        write(root, {
          ...files,
          "package.json": JSON.stringify({
            name: scoped("example", name),
            version: "0.1.0",
            type: "module",
            ...manifest,
          }),
        });
        execFileSync("tar", [
          "-czf",
          join(work, `${["example", "aurora", name, "0.1.0.tgz"].join("-")}`),
          "-C",
          join(work, "src", name),
          "package",
        ]);
      }
      rmSync(join(work, "src"), { recursive: true });
      try {
        const out = execFileSync("node", [script, work], {
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"],
        });
        return { status: 0, out };
      } catch (e) {
        const err = e as { status: number; stdout: string; stderr: string };
        return { status: err.status, out: `${err.stdout}${err.stderr}` };
      }
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  }

  // widgets imports core under its scoped name: the install works only when
  // the override sends that name to the core tarball, not to the npm registry.
  it("installs a package and its sibling, resolves and imports them", () => {
    const r = smoke({
      core: {
        manifest: { exports: "./index.js" },
        files: { "index.js": 'export const core = "core";\n' },
      },
      widgets: {
        manifest: {
          dependencies: { [scoped("example", "core")]: "0.1.0" },
          exports: "./index.js",
        },
        files: {
          "index.js": `export { core } from "${scoped("example", "core")}";\nexport const widgets = 1;\n`,
        },
      },
    });
    expect(r.out).toContain("@aurora/widgets: core, widgets");
    expect(r.out).toContain(`${scoped("example", "core")}: core`);
    expect(r.status).toBe(0);
  }, 60_000);

  // The shape of a Svelte component library: nothing Node can import, every
  // entry still resolved under types, svelte and default.
  const svelteLike = (button: string) => ({
    ui: {
      manifest: {
        exports: {
          "./button": {
            types: "./dist/button.d.ts",
            svelte: button,
            default: button,
          },
          "./css": "./dist/ui.css",
          "./package.json": "./package.json",
        },
      },
      files: {
        "dist/button.js":
          'export { default as Button } from "./Button.svelte";\n',
        "dist/Button.svelte": "<button>ok</button>\n",
        "dist/button.d.ts": "export declare const Button: unknown;\n",
        "dist/ui.css": ".ui {}\n",
      },
    },
  });

  it("passes a package Node cannot execute when every entry resolves", () => {
    const r = smoke(svelteLike("./dist/button.js"));
    expect(r.out).toContain(
      "6 resolution(s) to existing files, 0 entries imported",
    );
    expect(r.status).toBe(0);
  }, 60_000);

  it("fails when an exports entry points at a missing file", () => {
    const r = smoke(svelteLike("./dist/gone.js"));
    expect(r.out).toMatch(
      /@aurora\/ui\/button \(svelte\): (does not resolve|resolves to .*missing)/,
    );
    expect(r.status).toBe(1);
  }, 60_000);

  it("fails a package with no entry besides package.json", () => {
    const r = smoke({
      empty: {
        manifest: { exports: { "./package.json": "./package.json" } },
        files: { "index.js": "export const x = 1;\n" },
      },
    });
    expect(r.out).toContain("has no entry besides ./package.json");
    expect(r.status).toBe(1);
  }, 60_000);

  it("fails an entry Node can load whose import throws", () => {
    const r = smoke({
      broken: {
        manifest: { exports: "./index.js" },
        files: { "index.js": 'throw new Error("broken");\n' },
      },
    });
    expect(r.out).toContain("@aurora/broken: node --input-type=module failed");
    expect(r.status).toBe(1);
  }, 60_000);
});
