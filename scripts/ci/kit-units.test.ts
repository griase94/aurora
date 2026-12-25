import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import {
  importGraph,
  importsOf,
  kitSelector,
  kitUnits,
  type KitUnits,
} from "./kit-units.mjs";

const UI = "packages/svelte/src/lib/components/ui";
const KIT = "apps/docs/src/lib/kit";
const SPECS = "apps/docs/tests/kit";

const stories = (title: string, imports: string[], count = 1) =>
  `<script module>\n${imports.map((i) => `\timport X from "${i}";`).join("\n")}\n` +
  `\tconst { Story } = defineMeta({ title: "${title}" });\n</script>\n` +
  '<Story name="A" />\n'.repeat(count);

/** A small library: Leaf stands alone, Box shows Leaf, Root is on every page. */
const TREE: Record<string, string> = {
  "packages/svelte/package.json": JSON.stringify({
    exports: {
      "./leaf": { svelte: `./src/lib/components/ui/leaf/index.ts` }, // aurora-workspace: keep
      "./locales/*": { svelte: "./src/lib/locales/*/index.ts" },
      "./css": "./src/lib/styles/all.css", // aurora-workspace: keep
    },
  }),
  [`${UI}/leaf/Leaf.svelte`]: `<script>\n\timport { words } from "./messages.js";\n\timport "./leaf.css";\n</script>`,
  [`${UI}/leaf/leaf.css`]: ".leaf {}",
  [`${UI}/leaf/messages.ts`]: `export const words = {};`,
  [`${UI}/leaf/types.ts`]: `export type Leaf = string;`,
  [`${UI}/leaf/index.ts`]: `import type { Leaf } from "./types.js";\nexport { default as Leaf } from "./Leaf.svelte";`,
  [`${UI}/leaf/leaf.test.ts`]: `import { Leaf } from "./index.js";`,
  [`${UI}/leaf/Leaf.showcase.svelte`]: `<script>import Leaf from "./Leaf.svelte";</script>`,
  [`${UI}/leaf/Leaf.stories.svelte`]: stories("Components/Leaf", [
    "./Leaf.svelte",
  ]),
  [`${UI}/leaf/Leaf.mdx`]: `import * as Stories from "./Leaf.stories.svelte";\nimport { KitHeader } from "$kit-blocks";\n\n<Meta of={Stories} />`,
  [`${UI}/box/Box.svelte`]: `<script>\n\timport { Leaf } from "../leaf/index.js";\n</script>`,
  [`${UI}/box/Box.stories.svelte`]: stories(
    "Components/Box",
    ["./Box.svelte"],
    3,
  ),
  [`${UI}/lone/Lone.svelte`]: "<p>nobody loads this</p>",
  [`${UI}/root/Root.svelte`]: `<script>\n\timport en from "../../../locales/en/index.js";\n</script>`,
  "packages/svelte/src/lib/locales/en/index.ts": `export { words } from "../../components/ui/leaf/messages.js";`,
  "packages/svelte/src/lib/locales/de/index.ts": `export const de = {};`,
  "packages/svelte/src/lib/styles/all.css": `@import "./rows.css";`,
  "packages/svelte/src/lib/styles/rows.css": "tr {}",
  "apps/docs/.storybook/preview.ts": `import "./preview.css";\nimport Root from "../../../packages/svelte/src/lib/components/ui/root/Root.svelte";`,
  "apps/docs/.storybook/preview.css": `@import "@aurora/svelte/css";`,
  "apps/docs/.storybook/blocks/index.ts": `export const KitHeader = 1;`,
  [`${KIT}/slug.ts`]: "export const kebab = 1;",
  [`${KIT}/handbuch/generated.ts`]: `export { status } from "./data/status";`,
  [`${KIT}/handbuch/data/status.ts`]: `export const status = [];`,
  [`${KIT}/workshop/Board.svelte`]: `<script>\n\timport { status } from "../handbuch/generated";\n</script>`,
  [`${KIT}/workshop/Board.stories.svelte`]: stories("Workshop/Board", [
    "./Board.svelte",
  ]),
  [`${KIT}/start/German.stories.svelte`]: stories("Start/German", [
    "@aurora/svelte/locales/de",
  ]),
  [`${SPECS}/axe-stories.spec.ts`]: `read("index.json");`,
  [`${SPECS}/box.spec.ts`]: `open("components-box--a");`,
  [`${SPECS}/leaf.spec.ts`]: `open("components-leaf--a");`,
  [`${SPECS}/fit/sweep.spec.ts`]: `import { x } from "./sweep";`,
  [`${SPECS}/fit/sweep.ts`]: "export const x = 1;",
  "apps/docs/examples/leaf.svelte": "<Leaf />",
};
const tree = (extra: Record<string, string> = {}) => {
  const all = { ...TREE, ...extra };
  return {
    files: Object.keys(all),
    read: (f: string) => all[f] ?? "",
  };
};
const units = (changed: string[], extra?: Record<string, string>) =>
  kitUnits({ ...tree(extra), changed });
const picked = (u: KitUnits) => (u.mode === "units" ? u.titles : u.reason);

describe("importsOf", () => {
  it("tells loading from type-only, and reads neither comments nor text", () => {
    const src = [
      `import a from "./a.js";`,
      `import type { B } from "./b.js";`,
      `import "./c.css";`,
      `export * from "./d.js";`,
      `import {\n  e,\n  f,\n} from "./e.js";`,
      `const g = () => import("./g.js");`,
      `// import no from "./no.js";`,
      `/** import no from "./no.js"; */`,
      "const text = `Write import x from './no.js' in your app`;",
    ].join("\n");
    expect(importsOf("x.ts", src)).toEqual({
      loads: ["./a.js", "./c.css", "./d.js", "./e.js", "./g.js"],
      // `export *` passes types on.
      types: ["./b.js", "./d.js"],
    });
  });

  it("reads an import with a comment in it, beside another one or after a glob", () => {
    const src = [
      `<script lang="ts">import a from "./a.js"; import b from "./b.js";`,
      `import {\n  c, // the reason\n  type D,\n} from "./c.js";`,
      `const glob = "src/*";`,
      `import e from "./e.js"; /* why */`,
      `</script>`,
    ].join("\n");
    expect(importsOf("X.svelte", src)).toEqual({
      loads: ["./a.js", "./b.js", "./c.js", "./e.js"],
      types: ["./c.js"],
    });
  });

  it("reads CSS imports", () => {
    expect(
      importsOf("x.css", `/* @import "./no.css"; */\n@import url("./a.css");`),
    ).toEqual({ loads: ["./a.css"], types: [] });
  });
});

describe("kitUnits", () => {
  it("selects the pages that load a changed file, however far away", () => {
    for (const file of ["Leaf.svelte", "leaf.css", "index.ts"])
      expect(picked(units([`${UI}/leaf/${file}`])), file).toEqual([
        "Components/Box",
        ...(file === "index.ts" ? [] : ["Components/Leaf"]),
        "Workshop/Board",
      ]);
    expect(picked(units([`${UI}/box/Box.svelte`]))).toEqual([
      "Components/Box",
      "Workshop/Board",
    ]);
  });

  it("measures the share in stories, not in pages", () => {
    const u = units([`${UI}/box/Box.svelte`]);
    // Box has three of the six stories, the board one.
    expect(u.mode === "units" && u.share).toBeCloseTo(4 / 6);
  });

  it("takes a component's words to its own pages, not through the catalogue", () => {
    expect(picked(units([`${UI}/leaf/messages.ts`]))).toEqual([
      "Components/Box",
      "Components/Leaf",
      "Workshop/Board",
    ]);
  });

  it("selects the pages of a language whose catalogue changed", () => {
    expect(
      picked(units(["packages/svelte/src/lib/locales/de/index.ts"])),
    ).toEqual(["Start/German", "Workshop/Board"]);
  });

  it("selects an MDX page's title from the stories it documents", () => {
    expect(picked(units([`${UI}/leaf/Leaf.mdx`]))).toEqual([
      "Components/Leaf",
      "Workshop/Board",
    ]);
  });

  it("selects the page an example is named after", () => {
    expect(picked(units(["apps/docs/examples/leaf.svelte"]))).toEqual([
      "Components/Leaf",
      "Workshop/Board",
    ]);
    expect(
      units(["apps/docs/examples/gone.svelte"], {
        "apps/docs/examples/gone.svelte": "",
      }),
    ).toEqual({ mode: "full", reason: "no page shows the example gone" });
  });

  it("runs a spec that changed, names a selected story or names none", () => {
    const u = units([`${UI}/box/Box.svelte`]);
    // axe-stories makes a test per story: the titles narrow it, not this list.
    expect(u.mode === "units" && u.specs).toEqual([
      `${SPECS}/box.spec.ts`,
      `${SPECS}/fit/sweep.spec.ts`,
    ]);
    const changed = units([
      `${SPECS}/leaf.spec.ts`,
      `${UI}/box/Box.stories.svelte`,
    ]);
    expect(changed.mode === "units" && changed.specs).toContain(
      `${SPECS}/leaf.spec.ts`,
    );
  });

  it("selects nothing for files the Handbook does not read", () => {
    const files = [
      `${UI}/leaf/leaf.test.ts`,
      `${UI}/leaf/Leaf.showcase.svelte`,
      "packages/svelte/upgrade-notes/leaf.md",
      "packages/svelte/skills/README.md",
      "apps/docs/kit-entry-budgets/leaf.json",
      "apps/docs/tests/kit/geometry-lint.known/components-leaf.json",
      "apps/docs/tests/kit/citations/packages--svelte--src--lib--leaf.mdx.json",
    ];
    const u = units(
      files,
      Object.fromEntries(files.map((f) => [f, TREE[f] ?? ""])),
    );
    expect(u).toMatchObject({ mode: "units", titles: [], specs: [] });
  });

  it("takes a screen template to the page that shows it, and to none when only the Atlas does", () => {
    const at = "packages/svelte/templates";
    const screens = {
      [`${at}/shown/Shown.svelte`]: `<script>\n\timport { Leaf } from "@aurora/svelte/leaf";\n\timport { rows } from "./fixtures.js";\n</script>`,
      [`${at}/shown/fixtures.ts`]: "export const rows = [];",
      [`${at}/shown/template.json`]: "{}",
      [`${at}/other/Other.svelte`]: "<p>the Atlas shows this</p>",
      [`${KIT}/patterns/Shown.stories.svelte`]: stories("Patterns/Shown", [
        "../../../../../../packages/svelte/templates/shown/Shown.svelte",
      ]),
    };
    for (const part of ["Shown.svelte", "fixtures.ts"])
      expect(picked(units([`${at}/shown/${part}`], screens)), part).toContain(
        "Patterns/Shown",
      );
    // The screen's parts reach the page too, as they reach any other.
    expect(picked(units([`${UI}/leaf/Leaf.svelte`], screens))).toContain(
      "Patterns/Shown",
    );
    expect(
      units([`${at}/shown/template.json`, `${at}/other/Other.svelte`], screens),
    ).toMatchObject({ mode: "units", titles: [], specs: [] });
  });

  it("takes a type to the page of the component that takes it, and no further", () => {
    expect(picked(units([`${UI}/leaf/types.ts`]))).toEqual([
      "Components/Leaf",
      "Workshop/Board",
    ]);
    // Box takes the type through Leaf's entry; what only loads Box does not.
    const box = {
      [`${UI}/leaf/index.ts`]: `export type { Leaf } from "./types.js";\nexport { default as Leaf } from "./Leaf.svelte";`,
      [`${UI}/box/Box.svelte`]: `<script>\n\timport type { Leaf } from "../leaf/index.js";\n</script>`,
      [`${UI}/shelf/Shelf.svelte`]: `<script>\n\timport Box from "../box/Box.svelte";\n</script>`,
      [`${UI}/shelf/Shelf.stories.svelte`]: stories("Components/Shelf", [
        "./Shelf.svelte",
      ]),
      // Crate builds its props on Box's.
      [`${UI}/crate/Crate.svelte`]: `<script>\n\timport type { BoxProps } from "../box/Box.svelte";\n</script>`,
      [`${UI}/crate/Crate.stories.svelte`]: stories("Components/Crate", [
        "./Crate.svelte",
      ]),
    };
    expect(picked(units([`${UI}/leaf/types.ts`], box))).toEqual([
      "Components/Box",
      "Components/Crate",
      "Components/Leaf",
      "Workshop/Board",
    ]);
  });

  it("selects a page that links a story of a changed page, not of a changed component", () => {
    const guide = {
      [`${KIT}/start/Guide.mdx`]: `<Meta title="Start/Guide" />\n\nSee [the box](?path=/story/components-box--a).`,
    };
    expect(picked(units([`${UI}/box/Box.stories.svelte`], guide))).toEqual([
      "Components/Box",
      "Start/Guide",
      "Workshop/Board",
    ]);
    expect(picked(units([`${UI}/box/Box.svelte`], guide))).not.toContain(
      "Start/Guide",
    );
    // Renamed in this change: the link names a title nobody declares now.
    expect(
      picked(
        units([`${UI}/box/Box.stories.svelte`], {
          ...guide,
          [`${UI}/box/Box.stories.svelte`]: stories("Components/Crate", [
            "./Box.svelte",
          ]),
        }),
      ),
    ).toEqual(["Components/Crate", "Start/Guide", "Workshop/Board"]);
  });

  it("always runs a spec whose ids it cannot find among the titles", () => {
    const u = units([`${UI}/leaf/Leaf.stories.svelte`], {
      [`${SPECS}/prefix.spec.ts`]: `open("x".concat("box--a"))`,
    });
    expect(u.mode === "units" && u.specs).toContain(`${SPECS}/prefix.spec.ts`);
  });

  it("takes only the library's own pages for generated input", () => {
    for (const file of [
      "packages/svelte/CHARTER.md",
      "apps/docs/kit-api.exceptions.json",
    ])
      expect(
        picked(units([file], { [file]: TREE[file] ?? "{}" })),
        file,
      ).toEqual(["Workshop/Board"]);
  });

  describe("is a full run when it cannot tell", () => {
    const token = "packages/tokens/src/lib/theme.css";
    it.each([
      [
        "a file on every page",
        `${UI}/root/Root.svelte`,
        "is loaded on every page",
      ],
      [
        "a global style",
        "packages/svelte/src/lib/styles/rows.css",
        "is loaded on every page",
      ],
      ["a token", token, "is outside the import graph"],
      [
        "a deleted or moved file",
        `${UI}/leaf/Old.svelte`,
        "was deleted or moved",
      ],
      [
        "a component no page loads",
        `${UI}/lone/Lone.svelte`,
        "reaches no page and no spec",
      ],
    ])("%s", (_, file, reason) => {
      const extra = file === token ? { [token]: "" } : undefined;
      expect(units([`${UI}/box/Box.svelte`, file], extra)).toEqual({
        mode: "full",
        reason: `${file} ${reason}`,
      });
    });

    it("a module something loads and no page reaches, types or not", () => {
      const file = "packages/svelte/src/lib/engines/sum.ts";
      const extra = {
        [file]: "export const sum = 1;",
        "packages/svelte/src/lib/engines/all.ts": `export * from "./sum.js";`,
      };
      expect(units([file], extra)).toEqual({
        mode: "full",
        reason: `${file} reaches no page and no spec`,
      });
    });

    it("an import that does not resolve, wherever it is", () => {
      const u = units([`${UI}/box/Box.svelte`], {
        [`${UI}/lone/Lone.svelte`]: `<script>\n\timport "./missing.js";\n</script>`,
      });
      expect(u).toEqual({
        mode: "full",
        reason: `an import does not resolve: ${UI}/lone/Lone.svelte imports ./missing.js`,
      });
    });

    it("a page whose title it cannot read", () => {
      const file = `${UI}/lone/Lone.stories.svelte`;
      expect(
        units([`${UI}/box/Box.svelte`], { [file]: "<Story />" }),
      ).toMatchObject({
        mode: "full",
        reason: `${file} declares no title the selection can read`,
      });
    });
  });
});

// The rules above only hold on the real sources while the graph can read them.
describe("the graph of this repository", () => {
  const REPO = fileURLToPath(new URL("../..", import.meta.url));
  const files = execFileSync("git", ["ls-files", "-z"], {
    cwd: REPO,
    encoding: "utf8",
    maxBuffer: 1 << 26,
  })
    .split("\0")
    .filter(Boolean);
  const read = (f: string) => readFileSync(join(REPO, f), "utf8");
  const select = kitSelector({ files, read });

  it("resolves every import", () => {
    expect(importGraph({ files, read }).unresolved).toEqual([]);
  });

  it("reads every import TypeScript reads", () => {
    const missed = importGraph({ files, read })
      .nodes.filter((f) => /\.(svelte|tsx?|js)$/.test(f))
      .flatMap((f) => {
        const src = read(f);
        const code = f.endsWith(".svelte")
          ? [...src.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)]
              .map((m) => m[1])
              .join("\n")
          : src;
        const { loads, types } = importsOf(f, src);
        const seen = new Set([...loads, ...types]);
        return ts
          .preProcessFile(code, true, true)
          .importedFiles.map((i) => i.fileName)
          .filter((spec) => /^(\.|\$kit|\$atlas|@aurora\/svelte)/.test(spec))
          .filter((spec) => !seen.has(spec))
          .map((spec) => `${f} imports ${spec}`);
      });
    expect(missed).toEqual([]);
  });

  it("takes the charter to its page, a type to its component's and a story to the page that links it", () => {
    for (const [file, title] of [
      ["packages/svelte/CHARTER.md", "Start/API charter"],
      [`${UI}/popover/types.ts`, "Components/Overlays/Popover"],
      [`${UI}/table/types.ts`, "Components/Data display/Table"],
      [`${UI}/form-messages.ts`, "Components/Actions/Button"],
      [
        `${UI}/date-field/SmartDateField.stories.svelte`,
        "Components/Fields/DateField",
      ],
    ] as const)
      expect(picked(select([file])), file).toContain(title);
  });

  it("knows which pages read data about the whole library", () => {
    const u = select(["apps/docs/kit-api.exceptions.json"]);
    expect(picked(u)).toEqual(
      expect.arrayContaining(["Workshop/Status board", "Workshop/Changelog"]),
    );
  });

  it("finds the page of every example but the one no page shows", () => {
    const lost = files
      .filter((f) => /^apps\/docs\/examples\/[^/]+\.svelte$/.test(f))
      .filter((f) => select([f]).mode === "full");
    // CheckboxRow has no page of its own; its example is in the agent files.
    expect(lost).toEqual(["apps/docs/examples/checkbox-row.svelte"]);
  });

  it("narrows a leaf, keeps most pages for Button, and all for a token or the root", () => {
    const leaf = select([`${UI}/separator/Separator.svelte`]);
    const button = select([`${UI}/button/button.svelte`]);
    if (leaf.mode !== "units" || button.mode !== "units")
      throw new Error(`${leaf.reason}; ${button.reason}`);
    expect(leaf.titles).toContain("Components/Data display/Separator");
    expect(leaf.share).toBeLessThan(0.2);
    expect(button.share).toBeGreaterThan(0.4);
    for (const f of [
      `${UI}/aurora-root/AuroraRoot.svelte`,
      "packages/svelte/src/lib/styles/form-fields.css",
      files.find((f) => /^packages\/tokens\/src\/.+\.css$/.test(f))!,
    ])
      expect(select([f]).mode, f).toBe("full");
  });
});
