// @vitest-environment node
/**
 * The tarball checks of scripts/aurora-pack.mjs: what a consumer of
 * the packed Aurora packages gets, and which attw findings a Svelte library
 * may leave.
 */
import { describe, expect, it } from "vitest";
import {
  NO_DEPENDENCY_TYPES,
  attwCounts,
  contentProblems,
  dependencyTypeLeaks,
  readTypeLeakAllow,
  stylesheetSubpaths,
  typeLeakProblems,
} from "../../scripts/aurora-pack.mjs";

const manifest = {
  exports: {
    "./button": {
      types: "./dist/components/ui/button/index.d.ts",
      svelte: "./dist/components/ui/button/index.js",
      default: "./dist/components/ui/button/index.js",
    },
    "./locales/*": {
      types: "./dist/locales/*/index.d.ts",
      svelte: "./dist/locales/*/index.js",
      default: "./dist/locales/*/index.js",
    },
    "./package.json": "./package.json",
  },
};

const good = [
  "package/package.json",
  "package/AGENTS.md",
  "package/dist/components/ui/button/index.d.ts",
  "package/dist/components/ui/button/index.js",
  "package/dist/components/ui/button/button.svelte",
  "package/dist/components/ui/button/button.svelte.d.ts",
  "package/dist/locales/de/index.d.ts",
  "package/dist/locales/de/index.js",
];

describe("contentProblems", () => {
  it("passes a tarball with every export, its types and the agent files", () => {
    expect(contentProblems(good, manifest, ["AGENTS.md"])).toEqual([]);
  });

  it("names what a consumer should not get, and what is missing", () => {
    const problems = contentProblems(
      [
        ...good.filter((f) => !f.endsWith("button.svelte.d.ts")),
        "package/dist/components/ui/button/button.stories.svelte",
        "package/dist/components/ui/button/button.test.js",
      ],
      manifest,
      ["AGENTS.md", "llms.txt"],
    );
    expect(problems).toEqual(
      expect.arrayContaining([
        expect.stringContaining("button.stories.svelte"),
        expect.stringContaining("button.test.js"),
        "ships dist/components/ui/button/button.svelte without types",
        "misses llms.txt",
      ]),
    );
  });

  it("notices exports that still name the sources", () => {
    const problems = contentProblems(
      [...good, "package/src/lib/components/ui/button/index.ts"],
      {
        exports: {
          "./button": { default: "./src/lib/components/ui/button/index.ts" },
        },
      },
      [],
    );
    expect(problems).toContain(
      "exports ./src/lib/components/ui/button/index.ts outside dist/: publishConfig.exports was not applied",
    );
  });
});

describe("stylesheet subpaths without a .css name", () => {
  it("`./css` names the CSS entry: attw cannot type it, so it is no problem", () => {
    const sheets = stylesheetSubpaths({
      "./css": "./dist/styles/index.css",
      "./button": { types: "./dist/components/ui/button/index.d.ts" },
      "./package.json": "./package.json",
    });
    expect([...sheets]).toEqual(["./css"]);
    const problem = {
      kind: "NoResolution",
      entrypoint: "./css",
      resolutionKind: "bundler",
    };
    expect(attwCounts(problem)).toBe(true);
    expect(attwCounts(problem, sheets)).toBe(false);
    // A module subpath that fails to resolve still counts.
    expect(attwCounts({ ...problem, entrypoint: "./button" }, sheets)).toBe(
      true,
    );
  });
});

describe("attwCounts", () => {
  it("leaves CommonJS, stylesheets and node16's .svelte lookups aside", () => {
    for (const p of [
      {
        kind: "NoResolution",
        entrypoint: "./button",
        resolutionKind: "node10",
      },
      {
        kind: "CJSResolvesToESM",
        entrypoint: "./button",
        resolutionKind: "node16-cjs",
      },
      {
        kind: "NoResolution",
        entrypoint: "./button/button.css",
        resolutionKind: "bundler",
      },
      {
        kind: "InternalResolutionError",
        resolutionOption: "bundler",
        moduleSpecifier: "./button.css",
      },
      {
        kind: "InternalResolutionError",
        resolutionOption: "node16",
        moduleSpecifier: "./button.svelte",
      },
    ])
      expect(attwCounts(p), JSON.stringify(p)).toBe(false);
  });

  it("counts a missing extension and a .svelte file the bundler cannot find", () => {
    for (const p of [
      {
        kind: "InternalResolutionError",
        resolutionOption: "node16",
        moduleSpecifier: "./spring",
      },
      {
        kind: "InternalResolutionError",
        resolutionOption: "bundler",
        moduleSpecifier: "./InfoMark.svelte",
      },
      {
        kind: "NoResolution",
        entrypoint: "./button",
        resolutionKind: "bundler",
      },
    ])
      expect(attwCounts(p), JSON.stringify(p)).toBe(true);
  });
});

describe("dependencyTypeLeaks", () => {
  it("finds a type taken from a dependency, in every import form", () => {
    const dts = [
      `import type { Dialog } from "bits-ui";`,
      `import { type Cell,\n  type Row } from '@tanstack/table-core';`,
      `export type { ToasterProps } from "svelte-sonner";`,
      `declare const i: typeof import("@lucide/svelte/icons/circle").default;`,
      `import "./button.css";`,
      `import Dialog = require("bits-ui");`,
      `/// <reference types="@tanstack/query-core" />`,
      `import type { Snippet } from "svelte";`,
      `import type { X } from "./bits-ui-like.js";`,
    ].join("\n");
    expect(dependencyTypeLeaks(dts)).toEqual([
      "@lucide/svelte/icons/circle",
      "@tanstack/query-core",
      "@tanstack/table-core",
      "bits-ui",
      "svelte-sonner",
    ]);
  });

  it("leaves a package that only starts with a listed name alone", () => {
    expect(
      dependencyTypeLeaks(`import type { A } from "bits-ui-extras";`),
    ).toEqual([]);
  });

  it("names the four dependencies the guard covers", () => {
    expect(NO_DEPENDENCY_TYPES).toEqual([
      "bits-ui",
      "@tanstack/",
      "svelte-sonner",
      "@lucide/svelte",
    ]);
  });
});

describe("typeLeakProblems", () => {
  const leaky = `import type { Root } from "bits-ui";`;

  it("fails a leak that is not on the allow list", () => {
    expect(typeLeakProblems({ "a.d.ts": leaky }, {})).toEqual([
      expect.stringContaining("a.d.ts takes a type from bits-ui"),
    ]);
  });

  it("passes a listed leak", () => {
    expect(
      typeLeakProblems({ "a.d.ts": leaky }, { "a.d.ts": ["bits-ui"] }),
    ).toEqual([]);
  });

  it("fails a listed row that no longer leaks, so the list only shrinks", () => {
    expect(
      typeLeakProblems({ "a.d.ts": "export {};" }, { "a.d.ts": ["bits-ui"] }),
    ).toEqual([expect.stringContaining("delete its row")]);
    expect(typeLeakProblems({}, { "gone.d.ts": ["bits-ui"] })).toEqual([
      expect.stringContaining("gone.d.ts no longer takes a type"),
    ]);
  });
});

describe("the allow list of the pack guard", () => {
  // Lower this with the list (a fix deletes its row). Raising it to excuse a
  // new leak is the edit a reviewer refuses: a new component exports an Aurora type instead.
  const MOST_ROWS = 34;
  const rows = Object.values(readTypeLeakAllow()).flatMap((p) =>
    Object.values(p).flat(),
  );

  it("holds exactly the pinned number of rows, and each names a covered dependency", () => {
    expect(rows.length).toBe(MOST_ROWS);
    for (const spec of rows)
      expect(dependencyTypeLeaks(`import type { A } from "${spec}";`)).toEqual([
        spec,
      ]);
  });
});
