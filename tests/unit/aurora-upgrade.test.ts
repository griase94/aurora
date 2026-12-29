// @vitest-environment node
/**
 * `aurora-upgrade` on a small app: an upgrade changes no look by itself, a
 * kept look that gets lost is noticed, and every improvement can be taken
 * and given back without a trace.
 */
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { parse } from "svelte/compiler";
import { beforeEach, describe, expect, it } from "vitest";
import { main } from "../../packages/svelte/upgrade/cli.mjs";
import {
  addImport,
  between,
  keepCss,
  looksOf,
  removeImport,
} from "../../packages/svelte/upgrade/looks.mjs";
import {
  belowTheTop,
  readAtTheTop,
} from "../../packages/svelte/upgrade/names.mjs";
import {
  createSites,
  plainValue,
} from "../../packages/svelte/upgrade/sites.mjs";
import { fileTempRoot } from "../_helpers/temp-root.js";

const ROOT = join(import.meta.dirname, "../..");
const TMP = fileTempRoot("aurora-upgrade");

const look = (keep: object, components = ["field"]) => ({
  components,
  look: "changed",
  was: "Old.",
  now: "New.",
  keep,
});
const box = { component: "Toggletip", name: "touchTarget", value: "box" };
const entries = [
  {
    slug: "edges",
    title: "Quieter edges",
    body: "- Do: look at a long form.",
    version: "0.32.0",
    changes: [
      look({ css: ":root { --au-edge: red; }" }),
      look({ root: { "data-aurora-edges": "strong" } }),
    ],
    codemods: ["field-edge-slots"],
  },
  {
    slug: "mark",
    title: "A smaller mark",
    version: "0.33.0",
    changes: [
      look({ prop: box }),
      look({ manual: "Write the label in capitals." }, ["field"]),
      look({ none: "defect", why: "It hid the text." }),
    ],
  },
  {
    slug: "clock",
    title: "A toast stays longer",
    body: "- A toast stays 8 s.",
    version: "0.33.0",
  },
  { slug: "later", title: "Later", version: "0.35.0", changes: [look({})] },
];

const CSS =
  '@layer a, b;\n@import "@aurora/svelte/css";\n@import "./brand.css";\n';
const HTML = '<!doctype html>\n<html lang="en" data-theme="x">\n</html>\n';
const PAGE =
  '<script>\n  import { Toggletip } from "@aurora/svelte/toggletip";\n</script>\n\n<Toggletip label="a" />\n<Toggletip\n  touchTarget="mark"\n/>\n<!-- <Toggletip /> -->\n';

let app: string;
let out: string[];
const file = (p: string) => readFileSync(join(app, p), "utf8");
const put = (p: string, text: string) => {
  mkdirSync(dirname(join(app, p)), { recursive: true });
  writeFileSync(join(app, p), text);
};
/** A component file. */
const page = (imports: string, tag: string) =>
  `<script lang="ts">\n${imports}\n</script>\n${tag}\n`;
const record = () => JSON.parse(file(".aurora/looks.json"));
const runWith = (notes: object[], ...argv: string[]) => {
  out = [];
  return main(argv, {
    cwd: app,
    entries: notes as never,
    version: "0.34.0",
    log: (l: string) => out.push(l),
    parse,
  });
};
const run = (...argv: string[]) => runWith(entries, ...argv);
const said = () => out.join("\n");
/** An upgrade whose one manual part is done. */
const upgraded = () => {
  run("apply", "--from", "0.31.0");
  expect(run("done", "mark.2")).toBe(0);
  expect(run("check")).toBe(0);
};

beforeEach(() => {
  app = mkdtempSync(join(TMP, "app-"));
  put("src/app.css", CSS);
  put("src/app.html", HTML);
  put("src/Page.svelte", PAGE);
});

describe("aurora-upgrade", () => {
  it("asks for the version the app comes from, once", () => {
    expect(run("plan")).toBe(2);
    expect(said()).toMatch(/--from/);
    expect(run("apply", "--from", "^0.31.0")).toBe(1);
    expect(run("plan")).toBe(0);
  });

  it("plans what cannot stay, what a person does, the codemods and the prose", () => {
    expect(run("plan", "--from", "0.31.0")).toBe(0);
    expect(said()).toMatch(/cannot be kept:\n {2}mark\.3/);
    expect(said()).toMatch(/Only a person can keep:\n {2}mark\.2/);
    expect(said()).toContain("--rule field-edge-slots --write src");
    expect(said()).toContain("clock: A toast stays longer");
    expect(said()).not.toContain("later");
    expect(existsSync(join(app, ".aurora"))).toBe(false);
  });

  it("keeps every look that has a recipe, and names the rest", () => {
    expect(run("apply", "--from", "0.31.0")).toBe(1);
    expect(file("src/app.css")).toBe(
      CSS.replace('/css";\n', '/css";\n@import "./aurora-keep.css";\n'),
    );
    expect(file("src/aurora-keep.css")).toContain("--au-edge: red;");
    expect(file("src/app.html")).toContain('<html data-aurora-edges="strong"');
    expect(file("src/Page.svelte")).toBe(
      PAGE.replace(
        '<Toggletip label="a"',
        '<Toggletip touchTarget="box" label="a"',
      ),
    );
    expect(said()).toContain("mark.2: Write the label in capitals");
    expect(said()).toContain("No file here imports field itself");
    expect(said()).toContain("mark.3 (defect)");
    expect(record().looks).toEqual({
      "edges.1": { state: "kept" },
      "edges.2": { state: "kept" },
      "mark.1": { state: "kept" },
      "mark.2": { state: "open" },
      "mark.3": { state: "taken" },
    });
    expect(record().props).toEqual([
      { ...box, files: { "src/Page.svelte": 1 } },
    ]);
  });

  it("gives the app back as it was once every look is taken", () => {
    upgraded();
    expect(run("take", "edges", "mark.1")).toBe(0);
    expect(said()).toContain("Do: look at a long form.");
    expect(file("src/app.css")).toBe(CSS);
    expect(file("src/app.html")).toBe(HTML);
    expect(file("src/Page.svelte")).toBe(PAGE);
    expect(existsSync(join(app, "src/aurora-keep.css"))).toBe(false);
    expect(run("check")).toBe(0);
    run("offers");
    expect(out).toEqual(["The app uses every new look."]);
  });

  it("applies twice without a change, and leaves a taken look taken", () => {
    upgraded();
    run("take", "edges.1");
    const state = () =>
      ["src/Page.svelte", "src/app.html", "src/app.css", ".aurora/looks.json"]
        .map(file)
        .join();
    const before = state();
    expect(run("apply")).toBe(0);
    expect(state()).toBe(before);
  });

  it("shows a note by its name, and one look by its id", () => {
    expect(run("show", "clock")).toBe(0);
    expect(said()).toContain("A toast stays 8 s.");
    expect(run("show", "edges.1")).toBe(0);
    expect(said()).toContain("Do: look at a long form.");
    expect(run("show", "nothing")).toBe(2);
  });
});

describe("check is red, and apply puts it right, when a kept look is lost", () => {
  const lost: [string, () => void, RegExp][] = [
    [
      "the import",
      () => put("src/app.css", CSS),
      /app\.css does not import \.\/aurora-keep\.css/,
    ],
    [
      "the order of the import",
      () => put("src/app.css", `@import "./aurora-keep.css";\n${CSS}`),
      /right after/,
    ],
    [
      "a rule",
      () =>
        put(
          "src/aurora-keep.css",
          file("src/aurora-keep.css").replace("red", "blue"),
        ),
      /aurora-keep\.css is not what/,
    ],
    ["the root attribute", () => put("src/app.html", HTML), /app\.html lacks/],
    [
      "a prop",
      () => put("src/Page.svelte", PAGE),
      /Page\.svelte:5 <Toggletip>/,
    ],
    [
      "a prop on a new page",
      () => put("src/New.svelte", PAGE),
      /New\.svelte:5 <Toggletip>/,
    ],
  ];
  it.each(lost)("%s", (_, lose, message) => {
    upgraded();
    lose();
    expect(run("check")).toBe(1);
    expect(said()).toMatch(message);
    expect(run("apply")).toBe(0);
    expect(said()).toMatch(message);
    expect(run("check")).toBe(0);
  });

  it("is green after a formatter", () => {
    upgraded();
    put(
      "src/aurora-keep.css",
      file("src/aurora-keep.css").replace("red;", "RED").replace(/ {2}/g, "\t"),
    );
    put(
      "src/Page.svelte",
      file("src/Page.svelte").replace(
        '<Toggletip touchTarget="box" label="a" />',
        "<Toggletip\n  touchTarget='box'\n  label=\"a\"\n/>",
      ),
    );
    expect(run("check")).toBe(0);
    expect(run("take", "mark.1")).toBe(0);
    expect(file("src/Page.svelte")).toContain('<Toggletip\n  label="a"\n/>');
  });

  it("is red without a record, behind the version, and with an open look", () => {
    expect(run("check")).toBe(1);
    run("apply", "--from", "0.31.0");
    expect(run("check")).toBe(1);
    expect(said()).toContain("mark.2");
    run("done", "mark.2");
    put(
      ".aurora/looks.json",
      file(".aurora/looks.json").replace("0.34.0", "0.33.0"),
    );
    expect(run("check")).toBe(1);
    expect(said()).toContain("the record is at 0.33.0");
  });
});

describe("what a command cannot reach", () => {
  it("stays open until a person has seen to it", () => {
    upgraded();
    put(
      "src/Spread.svelte",
      page(
        'import { Toggletip } from "@aurora/svelte";',
        "<Toggletip {...rest} />",
      ),
    );
    expect(run("check")).toBe(1);
    expect(said()).toMatch(
      /mark\.1: src\/Spread\.svelte: 1 <Toggletip>.*\{\.\.\.props\}/,
    );
    expect(run("apply")).toBe(1);
    expect(run("apply")).toBe(1);
    expect(run("done", "mark.1")).toBe(0);
    expect(run("check")).toBe(0);
    expect(run("done", "mark.1")).toBe(2);
    put(
      "src/Spread.svelte",
      file("src/Spread.svelte") + "<Toggletip {...other} />\n",
    );
    expect(run("check")).toBe(1);
  });

  const reached: [string, string, string, string][] = [
    [
      "another name",
      'import { Toggletip as Tip } from "@aurora/svelte";',
      "<Tip />",
      '<Tip touchTarget="box" />',
    ],
    [
      "a namespace",
      'import * as Au from "@aurora/svelte";',
      "<Au.Toggletip />",
      '<Au.Toggletip touchTarget="box" />',
    ],
    [
      "a file of the app that hands it on",
      'import { Tip } from "$lib/ui";',
      "<Tip />",
      '<Tip touchTarget="box" />',
    ],
    [
      "a comment with an apostrophe in a handler",
      'import { Toggletip } from "@aurora/svelte";',
      "<Toggletip onclick={() => {\n  // don't >\n}} />",
      '<Toggletip touchTarget="box" onclick={() => {\n  // don\'t >\n}} />',
    ],
  ];
  it.each(reached)("does not include %s", (_, imports, before, after) => {
    put(
      "src/lib/ui/index.ts",
      'export * from "./tips.js";\nexport { default as Card } from "./Card.svelte";\n',
    );
    put(
      "src/lib/ui/tips.ts",
      'export { Toggletip as Tip } from "@aurora/svelte/toggletip";\n',
    );
    put("src/A.svelte", page(imports, before));
    run("apply", "--from", "0.31.0");
    expect(file("src/A.svelte")).toBe(page(imports, after));
    run("take", "mark.1");
    expect(file("src/A.svelte")).toBe(page(imports, before));
  });

  it("leaves a component of the same name from somewhere else alone", () => {
    const text = page(
      'import { Toggletip } from "other";\nimport { Button } from "@aurora/svelte";',
      "<Toggletip /><Button />",
    );
    put("src/A.svelte", text);
    run("apply", "--from", "0.31.0");
    expect(file("src/A.svelte")).toBe(text);
  });

  const unfollowed: [string, string, string, string?][] = [
    [
      "a namespace of a folder with an alias",
      'import * as Ui from "~ui";',
      "<Ui.Toggletip />",
    ],
    [
      "a barrel that leads to an alias",
      'import { Toggletip } from "$lib/kit";',
      "<Toggletip />",
      'export { Toggletip } from "~ui";',
    ],
    [
      "a value beside a tag",
      'import { Toggletip } from "@aurora/svelte";',
      '<Toggletip touchTarget="mark" /><svelte:component this={Toggletip} />',
    ],
    [
      "a value in an attribute",
      'import { Toggletip } from "@aurora/svelte";',
      "<Row icon={Toggletip} />",
    ],
  ];
  it.each(unfollowed)("names %s", (_, imports, tag, barrel) => {
    if (barrel) put("src/lib/kit.ts", barrel);
    put("src/A.svelte", page(imports, tag));
    run("apply", "--from", "0.31.0");
    expect(said()).toMatch(/mark\.1: src\/A\.svelte/);
  });

  it("names a part that is used under another name", () => {
    const notes = [
      {
        slug: "pop",
        title: "Pop",
        version: "0.32.0",
        changes: [
          look({
            prop: { component: "Popover.Content", name: "look", value: "old" },
          }),
        ],
      },
    ];
    put(
      "src/A.svelte",
      page(
        'import * as Popover from "@aurora/svelte/popover";\nconst C = Popover.Content;\ntype P = typeof Popover.Content;',
        "<C />",
      ),
    );
    expect(runWith(notes, "apply", "--from", "0.31.0")).toBe(1);
    expect(said()).toContain("src/A.svelte uses Popover.Content as a value");
  });

  it("asks for nothing where the app shows no such part, not even inside another", () => {
    const pkg = join(app, "pkg");
    const parts = {
      "package.json": JSON.stringify({
        name: "@acme/kit",
        exports: {
          "./list": { svelte: "./dist/ui/list/index.js" },
          "./kbd": { svelte: "./dist/ui/kbd/index.js" },
          "./studio-looks": "./dist/studio-looks.js",
          "./locales/*": "./dist/locales/*/index.js",
        },
      }),
      "dist/ui/list/index.js":
        'export { default as List } from "./List.svelte";',
      "dist/ui/list/List.svelte":
        '<script>\nimport { Checkbox } from "../checkbox/index.js";\n</script>',
      "dist/ui/checkbox/index.js": "export const Checkbox = 1;",
      "dist/ui/kbd/index.js": "export const Kbd = 1;",
      "dist/studio-looks.js": 'export * from "./ui/kbd/index.js";',
      "dist/locales/de/index.js":
        'export * from "./kbd.js";\nexport * from "../../ui/kbd/index.js";',
      "dist/locales/de/kbd.js": "export const kbd = {};",
    };
    for (const [file, text] of Object.entries(parts)) put(`pkg/${file}`, text);
    put("package.json", "{}");
    put("src/Page.svelte", "<p>Hello</p>");
    put(
      "src/A.svelte",
      page(
        'import { List } from "@aurora/svelte/list";\nimport * as de from "@aurora/svelte/locales/de";',
        "<List />",
      ),
    );
    const manual = (part: string) =>
      look({ manual: `Set it on ${part}.` }, [part]);
    const notes = [
      {
        slug: "n",
        title: "Parts",
        version: "0.33.0",
        changes: [
          ...["checkbox", "kbd", "list", "no-such-part"].map(manual),
          look({ none: "defect", why: "It was wrong." }, ["kbd"]),
        ],
      },
    ];
    const go = (...argv: string[]) => {
      out = [];
      return main(argv, {
        cwd: app,
        pkg,
        entries: notes as never,
        version: "0.34.0",
        log: (l: string) => out.push(l),
        parse,
      });
    };
    expect(go("plan", "--from", "0.31.0")).toBe(0);
    expect(said()).toMatch(
      /Nothing in this app to change for:\n {2}n\.2, n\.5$/,
    );
    expect(said()).not.toContain("Set it on kbd.");
    expect(go("apply", "--from", "0.31.0")).toBe(1);
    expect(said()).toContain("Nothing in this app to change for: n.2, n.5\n");
    const left = said();
    for (const id of ["n.1", "n.3", "n.4"]) {
      expect(left).toContain(`  ${id}: Set it on`);
      expect(go("done", id)).toBe(0);
    }
    expect(go("check")).toBe(0);
    const asksForKbd = () => {
      go("plan", "--from", "0.31.0");
      return said().includes("Set it on kbd.");
    };
    expect(asksForKbd()).toBe(false);
    // Named in any form, in a comment as well: a question too many is fine.
    for (const [text, asks] of [
      ['// not "@aurora/svelte/kbd"', true],
      ['import(/* @vite-ignore */ "@aurora/svelte/kbd");', true],
      ['export * from /* x */ "@aurora/svelte/kbd";', true],
      ["import {\r\n  Kbd\r\n} from '@aurora/svelte/kbd';\r\n", true],
      ['import.meta.glob("/node_modules/@aurora/svelte/dist/**");', true],
      ['import "@aurora/svelte/unheard-of";', true],
      [
        '/** @type {string} */ const a = "@aurora/svelte"; import(a + b);',
        true,
      ],
      ["import(`@aurora/svelte/${part}`);", true],
      ['import "../node_modules/@aurora/svelte/dist/ui/kbd/index.js";', true],
      ["// A list as Aurora draws it, from @aurora/svelte.", false],
      ['import { List } from "@aurora/svelte/list";', false],
      ['import "@aurora/svelte/package.json";', false],
      ['import * as looks from "@aurora/svelte/studio-looks";', false],
      ['import "node:fs";\nimport "$app/state";\nimport "./A.svelte";', false],
    ] as const) {
      put("src/B.ts", text);
      expect([text, asksForKbd()]).toEqual([text, asks]);
    }
    put("src/B.ts", "");
    // Wherever the code lies: no import has to be followed to it.
    const kbd = 'import { Kbd } from "@aurora/svelte/kbd";';
    for (const [path, asks] of [
      ["src/routes/build/+page.svelte", true],
      ["src/routes/dist/x.mjs", true],
      ["shared/my row/row.svelte", true],
      ["../beside/packages/ui/row.svelte", false],
      ["build/server/index.js", false],
      ["node_modules/@acme/x/index.js", false],
      [".claude/worktrees/x/src/A.svelte", false],
      [".aurora/gaps/kbd/presentation/page.svelte", false],
      ["docs/page.md", false],
      ["src/A.stories.svelte", false],
    ] as const) {
      put(path, kbd);
      expect([path, asksForKbd()]).toEqual([path, asks]);
      rmSync(join(app, path));
    }
    // A script beside the pages may list the package; what it names counts.
    const lists = 'import "node:fs";\nconst all = ["@aurora/svelte"];';
    for (const [path, text, asks] of [
      ["scripts/x.mjs", lists, false],
      ["scripts/x.mjs", `${lists}\n${kbd}`, true],
      ["vite.config.ts", 'export default ["@aurora/svelte"];', false],
      ["shared/x.ts", 'export default ["@aurora/svelte"];', true],
      ["src/x.server.ts", lists, true],
    ] as const) {
      put(path, text);
      expect([path, text, asksForKbd()]).toEqual([path, text, asks]);
      rmSync(join(app, path));
    }
    // A folder beside the app that its code reaches into, or that is linked.
    put("../beside/ui/row.svelte", kbd);
    put(
      "src/B.ts",
      'import.meta.glob(["./*.svelte", "../../beside/ui/*.svelte"]);',
    );
    expect(asksForKbd()).toBe(true);
    put("src/B.ts", "");
    symlinkSync(join(app, "../beside/ui"), join(app, "src/ui"));
    expect(asksForKbd()).toBe(true);
    rmSync(join(app, "src/ui"));
    expect(asksForKbd()).toBe(false);
    // Markdown draws components through a preprocessor only.
    put("src/page.md", kbd);
    put("node_modules/mdsvex/package.json", "{}");
    put("package.json", '{ "devDependencies": { "mdsvex": "1" } }');
    expect(asksForKbd()).toBe(true);
    rmSync(join(app, "src/page.md"));
    expect(asksForKbd()).toBe(false);
    put("src/B.ts", "");
    put("src/B.test.ts", 'import { Kbd } from "@aurora/svelte/kbd";');
    expect(asksForKbd()).toBe(false);
    // A package that draws Aurora, one that does not, and a linked one.
    put("package.json", '{ "dependencies": { "@acme/ui": "1" } }');
    const acme = "node_modules/@acme/ui/package.json";
    put(acme, '{ "optionalDependencies": { "@aurora/svelte": "*" } }');
    expect(asksForKbd()).toBe(true);
    put(acme, "{}");
    expect(asksForKbd()).toBe(false);
    rmSync(join(app, "node_modules/@acme/ui"), { recursive: true });
    expect(asksForKbd()).toBe(true);
    put("../beside/ui/package.json", "{}");
    symlinkSync(join(app, "../beside/ui"), join(app, "node_modules/@acme/ui"));
    expect(asksForKbd()).toBe(true);
    rmSync(join(app, "../beside/ui/row.svelte"));
    expect(asksForKbd()).toBe(false);
    // An install with a file missing says nothing for sure.
    rmSync(join(app, "pkg/dist/ui/checkbox/index.js"));
    expect(asksForKbd()).toBe(true);
    put("pkg/dist/ui/checkbox/index.js", "export const Checkbox = 1;");
    expect(asksForKbd()).toBe(false);
    // A name of the app's own for the library, wherever it is given.
    for (const [path, text, asks] of [
      [
        "x.config.js",
        'export default { a: { "$ui": "@aurora/svelte" } };',
        true,
      ],
      [
        "x.config.js",
        'export default { a: { ui: resolve("node_modules/@aurora/svelte/dist/ui") } };',
        true,
      ],
      [
        "x.config.js",
        'export default { a: { "@aurora/svelte": f("node_modules/@aurora/svelte/dist") } };',
        false,
      ],
      [
        "x.config.js",
        'export default { noExternal: "@aurora/svelte" };',
        false,
      ],
      [
        "x.config.js",
        'export default { a: { ui: f(root, "node_modules", "@aurora/svelte/dist") } };',
        true,
      ],
      [
        "x.config.js",
        'const ui = "@aurora/svelte";\nexport default { a: { ui } };',
        true,
      ],
      [
        "tsconfig.json",
        '{ "compilerOptions": { "paths": { "$ui/*": ["./src/ui/*", "./node_modules/@aurora/svelte/dist/ui/*"] } } }',
        true,
      ],
      [
        "tsconfig.json",
        '{ "compilerOptions": { "paths": { "$ui/*": ["./node_modules/@aurora/svelte/dist/ui/*"] } } }',
        true,
      ],
      ["tsconfig.json", '{ "include": ["@aurora/svelte"] }', false],
      ["package.json", '{ "imports": { "#ui/*": "@aurora/svelte/*" } }', true],
      ["src/routes/x.astro", `---\n${kbd}\n---`, true],
      ["src/www.test.org/x.svelte", kbd, true],
      // A template and an empty file are no manifests of the app.
      ["templates/a/package.json", '{ "name": "{{name}}", }', false],
      ["templates/b/package.json", "", false],
    ] as const) {
      put(path, text);
      expect([path, text, asksForKbd()]).toEqual([path, text, asks]);
      rmSync(join(app, path));
    }
    // The library under a second name.
    put("node_modules/ui/package.json", '{ "name": "@acme/kit" }');
    put("package.json", '{ "dependencies": { "ui": "npm:@acme/kit@1" } }');
    put("src/B.ts", 'import { Kbd } from "ui/kbd";');
    expect(asksForKbd()).toBe(true);
    put("src/B.ts", "");
    expect(asksForKbd()).toBe(false);
    // Another repository inside is not the app's until its code reaches in.
    put("vendor/ui/.git/HEAD", "");
    put("vendor/ui/Row.svelte", kbd);
    expect(asksForKbd()).toBe(false);
    put("src/B.ts", 'import "../vendor/ui/Row.svelte";');
    expect(asksForKbd()).toBe(true);
    put("src/B.ts", "");
    // A submodule is part of the app.
    rmSync(join(app, "vendor/ui/.git"), { recursive: true });
    put("vendor/ui/.git", "gitdir: ../../.git/modules/ui\n");
    expect(asksForKbd()).toBe(true);
    rmSync(join(app, "vendor"), { recursive: true });
    // A linked package that is there only as it was built.
    put(
      "package.json",
      '{ "dependencies": { "@acme/ui": "link:packages/ui" } }',
    );
    put("packages/ui/package.json", "{}");
    put("packages/ui/dist/Row.svelte", kbd);
    // The old link still leads to the other folder, and that is what runs.
    expect(asksForKbd()).toBe(false);
    rmSync(join(app, "node_modules/@acme/ui"));
    expect(asksForKbd()).toBe(true);
    symlinkSync(join(app, "packages/ui"), join(app, "node_modules/@acme/ui"));
    expect(asksForKbd()).toBe(true);
    rmSync(join(app, "packages/ui/dist"), { recursive: true });
    expect(asksForKbd()).toBe(false);
    put("package.json", "{}");
    // Nothing found at all: the folder may be the wrong one.
    put("src/A.svelte", "<p>Hello</p>");
    expect(asksForKbd()).toBe(true);
  });

  it("leaves out a hook the app sets itself, and says where", () => {
    const css = [
      ".bar { --au-bar: grey; --au-bar-ink: black; }",
      "@container (width < 40rem) { .dock { --au-bar: grey; } }",
      ".bar { --au-edge: red; }",
    ];
    const notes = [
      {
        slug: "bar",
        title: "Bars",
        version: "0.33.0",
        changes: [look({ css, hooks: ["--au-bar", "--au-bar-ink"] })],
      },
    ];
    put(
      "src/app.css",
      `${CSS}/* --au-bar-ink: x */\n:root { --au-bar: navy; --au-edge: blue; }\n`,
    );
    expect(runWith(notes, "apply", "--from", "0.31.0")).toBe(1);
    expect(said()).toContain("bar.1: src/app.css sets --au-bar itself");
    const kept = file("src/aurora-keep.css");
    expect(kept).toContain("--au-bar-ink: black");
    expect(kept).toContain("--au-edge: red");
    expect(kept).not.toContain("--au-bar:");
    expect(kept).not.toContain("@container");
    expect(runWith(notes, "done", "bar.1")).toBe(0);
    expect(runWith(notes, "check")).toBe(0);
    // Without the app's own value the recipe is due again; a class counts too.
    put("src/app.css", file("src/app.css").replace("--au-bar: navy;", ""));
    put("src/bar.ts", 'export const bar = "[--au-bar:navy]";');
    expect(runWith(notes, "apply")).toBe(1);
    expect(said()).toContain("src/bar.ts sets --au-bar itself");
    for (const script of [
      'el.style.setProperty("--au-bar", "navy");',
      "el.style.setProperty(`--au-bar`, navy);",
      "export const bar = { [`--au-bar`]: navy };",
    ]) {
      put("src/bar.ts", script);
      expect(runWith(notes, "apply")).toBe(1);
      expect(said()).toContain("src/bar.ts sets --au-bar itself");
    }
    // Read, or only spoken of: not set.
    put(
      "src/bar.ts",
      '// --au-bar: red\nel.style.getPropertyValue("--au-bar");\nexport const c = "var(--au-bar, red)";',
    );
    put("src/note.html", "<!-- --au-bar: red -->");
    runWith(notes, "apply");
    expect(file("src/aurora-keep.css")).toContain("--au-bar: grey");
    put("src/bar.ts", 'export const bar = "[--au-bar:navy]";');
    runWith(notes, "apply");
    put("src/bar.ts", "");
    // A brand in a package beside the app counts, a test file does not.
    put("packages/brand/brand.css", ":root { --au-bar: navy; }");
    expect(runWith(notes, "apply")).toBe(1);
    expect(said()).toContain("packages/brand/brand.css sets --au-bar itself");
    rmSync(join(app, "packages"), { recursive: true });
    // Another app beside this one has its own values, until this one needs it.
    put("package.json", "{}");
    put("apps/b/package.json", '{ "name": "b" }');
    put("apps/b/src/app.html", HTML);
    put("apps/b/src/aurora-keep.css", ":root { --au-bar: navy; }");
    put("apps/b/brand.css", ":root { --au-bar: navy; }");
    expect(runWith(notes, "apply")).toBe(0);
    // Whatever name it is needed by.
    mkdirSync(join(app, "node_modules"), { recursive: true });
    symlinkSync(join(app, "apps/b"), join(app, "node_modules/brand"));
    put("package.json", '{ "dependencies": { "brand": "link:apps/b" } }');
    expect(runWith(notes, "apply")).toBe(1);
    expect(said()).toContain("apps/b/brand.css sets --au-bar itself");
    rmSync(join(app, "node_modules/brand"));
    put("package.json", "{}");
    expect(runWith(notes, "apply")).toBe(0);
    // Or without being named in a package.json at all.
    const beside = "apps/b/brand.css sets --au-bar itself";
    for (const [path, text, asks] of [
      ["src/x.css", '@import "../apps/b/brand.css";', true],
      ["src/x.css", "@import url(../apps/b/brand.css);", true],
      ["src/x.ts", 'import "b/brand.css";', true],
      ["x.config.js", 'export default { a: { $b: "./apps/b" } };', true],
      ["x.config.js", 'export default { a: { $b: f("apps", "b") } };', true],
      ["src/x.css", '@import url("b/brand.css");', true],
      [
        "package.json",
        '{ "scripts": { "x": "cp ./apps/b/brand.css ." } }',
        true,
      ],
      ["src/x.ts", 'export const b = "b";', false],
      ["x.config.js", 'export default { webServer: "b.html" };', false],
      ["README.md", "[b](./apps/b/brand.css)", false],
    ] as const) {
      put(path, text);
      const code = runWith(notes, "apply");
      expect([text, code, said().includes(beside)]).toEqual([
        text,
        asks ? 1 : 0,
        asks,
      ]);
      rmSync(join(app, path));
    }
    // A package inside the other app, needed by this one.
    rmSync(join(app, "apps/b/brand.css"));
    put("apps/b/theme/package.json", "{}");
    put("apps/b/theme/theme.css", ":root { --au-bar: navy; }");
    expect(runWith(notes, "apply")).toBe(0);
    symlinkSync(join(app, "apps/b/theme"), join(app, "node_modules/theme"));
    put("package.json", '{ "dependencies": { "theme": "link:x" } }');
    expect(runWith(notes, "apply")).toBe(1);
    expect(said()).toContain("apps/b/theme/theme.css sets --au-bar itself");
    rmSync(join(app, "node_modules/theme"));
    put("package.json", "{}");
    rmSync(join(app, "apps"), { recursive: true });
    // What is no app counts, declared or not: a folder of styles with a
    // package.json, a library with an entry.
    for (const [manifest, text] of [
      ["src/theme/package.json", '{ "type": "module" }'],
      ["packages/ui/package.json", '{ "exports": "./index.js" }'],
    ] as const) {
      const home = dirname(manifest);
      put(manifest, text);
      put(`${home}/svelte.config.js`, "");
      if (home === "src/theme") rmSync(join(app, home, "svelte.config.js"));
      put(`${home}/theme.css`, ":root { --au-bar: navy; }");
      expect(runWith(notes, "apply")).toBe(1);
      expect(said()).toContain(`${home}/theme.css sets --au-bar itself`);
      rmSync(join(app, home), { recursive: true });
    }
    put("package.json", "{}");
    put("src/bar.test.ts", 'export const bar = "[--au-bar:navy]";');
    expect(runWith(notes, "check")).toBe(1);
    expect(runWith(notes, "apply")).toBe(0);
    expect(file("src/aurora-keep.css")).toContain("@container");
  });

  it("follows an app's own files to a folder beside it, and no list of all apps", () => {
    const hooks = ["--au-bar"];
    const notes = [
      {
        slug: "bar",
        title: "Bars",
        version: "0.33.0",
        changes: [look({ css: [".bar { --au-bar: grey; }"], hooks })],
      },
    ];
    put("pnpm-workspace.yaml", "");
    put("apps/web/src/app.html", HTML);
    put("apps/web/src/app.css", CSS);
    put("apps/shop/package.json", '{ "name": "web" }');
    put("apps/shop/src/app.html", HTML);
    put("apps/shop/src/theme.css", ":root { --au-bar: navy; }");
    const asks = () => {
      out = [];
      main(["apply", "--from", "0.31.0"], {
        cwd: join(app, "apps/web"),
        pkg: join(app, "none"),
        entries: notes as never,
        version: "0.34.0",
        log: (l: string) => out.push(l),
        parse,
      });
      return said().includes("shop/src/theme.css sets --au-bar itself");
    };
    const all = 'export default ["./apps/shop", "./apps/web"];';
    const cases: [Record<string, string>, boolean][] = [
      [{}, false],
      [{ "README.md": "[Shop](./apps/shop)" }, false],
      [{ "vitest.config.ts": all, "eslint.config.js": all }, false],
      [{ "vitest.workspace.ts": all }, false],
      [{ "scripts/x.mjs": 'const all = ["../apps/shop"];' }, false],
      [{ "apps/web/x.config.ts": "export default { webServer: 1 };" }, false],
      [{ "apps/web/README.md": "See ../shop." }, false],
      [{ "apps/web/x.config.js": 'export default ["./**/*.svelte"];' }, false],
      [
        { "apps/web/src/x.css": "@import url(../../shop/src/theme.css);" },
        true,
      ],
      [
        {
          "apps/web/x.config.js": 'export * from "../../shared.config.js";',
          "shared.config.js": 'export const a = { $ui: "./apps/shop/src" };',
        },
        true,
      ],
      [
        {
          "apps/web/tsconfig.json": '{ "extends": "../../tsconfig.base.json" }',
          "tsconfig.base.json": '{ "paths": { "$ui/*": ["apps/shop/src/*"] } }',
        },
        true,
      ],
      [{ "apps/web/src/x.ts": 'import.meta.glob("../../*/src/*.css");' }, true],
    ];
    for (const [files, is] of cases) {
      put("apps/web/package.json", "{}");
      for (const [path, text] of Object.entries(files)) put(path, text);
      expect([files, asks()]).toEqual([files, is]);
      for (const path of Object.keys(files)) rmSync(join(app, path));
      rmSync(join(app, "apps/web/.aurora"), { recursive: true, force: true });
    }
  });

  it("the search for an app's own row stays quick in a large file", () => {
    const text = readFileSync(
      join(ROOT, "packages/svelte/upgrade-notes/phone-row-status-line.md"),
      "utf8",
    );
    const block = /```json aurora-entry\n([\s\S]*?)\n```/.exec(text)?.[1] ?? "";
    const find = new RegExp(JSON.parse(block).changes[2].keep.find);
    const start = performance.now();
    expect(find.test("a + b + c + d\n".repeat(20_000))).toBe(false);
    expect(performance.now() - start).toBeLessThan(2000);
  });

  it("does not count a type, and names a use in a script file", () => {
    put(
      "src/A.svelte",
      page(
        'import { Toggletip } from "@aurora/svelte";\ntype P = ComponentProps<typeof Toggletip>;',
        '<Toggletip touchTarget="mark" />',
      ),
    );
    put(
      "src/open.ts",
      'import { Toggletip } from "@aurora/svelte";\nmount(Toggletip, {});\nexport { a };\n',
    );
    run("apply", "--from", "0.31.0");
    expect(said()).not.toContain("src/A.svelte");
    expect(said()).toContain("src/open.ts uses Toggletip in a script");
    for (const use of ['A["Toggletip"]', "[...A.Toggletip]"]) {
      put("src/open.ts", `import * as A from "@aurora/svelte";\nf(${use});\n`);
      run("apply", "--from", "0.31.0");
      expect(said()).toContain("src/open.ts uses Toggletip in a script");
    }
  });

  it("is quiet about script files that use something else", () => {
    put("package.json", '{ "dependencies": { "@sentry/sveltekit": "1.0.0" } }');
    put(
      "src/hooks.ts",
      'import * as Sentry from "@sentry/sveltekit";\nimport * as env from "$env/static/private";\nimport { Popover } from "@aurora/svelte";\nSentry.init({ a: env.X });\nexport const R = Popover.Root;\n',
    );
    run("apply", "--from", "0.31.0");
    expect(said()).not.toContain("hooks.ts");
    const sites = (component: string) =>
      createSites(
        new Map([["src/hooks.ts", file("src/hooks.ts")]]),
        parse as never,
        new Set(["@sentry/sveltekit"]),
      )("src/hooks.ts", component).unclear;
    expect(sites("Popover.Content")).toEqual([]);
    expect(sites("Popover.Root")).toHaveLength(1);
  });

  it("writes to the right place in a file with a byte-order mark", () => {
    put("src/Page.svelte", `\uFEFF${PAGE}`);
    run("apply", "--from", "0.31.0");
    expect(file("src/Page.svelte")).toContain(
      '<Toggletip touchTarget="box" label="a" />',
    );
    run("take", "mark.1");
    expect(file("src/Page.svelte")).toBe(`\uFEFF${PAGE}`);
  });

  it("names a file it cannot read, an alias it cannot follow and a use without a tag", () => {
    put("src/Bad.svelte", "<Toggletip {#if}");
    put(
      "src/Alias.svelte",
      page('import { Toggletip } from "~ui";', "<Toggletip />"),
    );
    put(
      "src/Map.svelte",
      page(
        'import { Toggletip } from "@aurora/svelte";\nconst map = { a: Toggletip };',
        "<map.a />",
      ),
    );
    run("apply", "--from", "0.31.0");
    for (const f of ["Bad", "Alias", "Map"])
      expect(said()).toContain(`mark.1: src/${f}.svelte`);
  });
});

describe("what holds a new look back", () => {
  // The library as an app has it: a large field asks for its own colour
  // first, then for what it stands on, then for the ground of every field.
  const installed = () => {
    const pkg = join(app, "node_modules/@aurora/svelte");
    put(
      "node_modules/@aurora/svelte/dist/field.css",
      ".hero { background: var(--au-hero-own, var(--au-hero-on, var(--au-ground))); }\n.plain { background: var(--au-ground); }\n/* var(--au-word, var(--au-ground)) */\n",
    );
    put(
      "node_modules/@aurora/svelte/package.json",
      '{"name":"@aurora/svelte","exports":{}}',
    );
    return pkg;
  };
  const top = (rule: string) => ({
    css: `[data-aurora-brand], [data-theme] { ${rule} }`,
  });
  const notes = [
    {
      slug: "large",
      title: "A large field",
      version: "0.32.0",
      changes: [look(top("--au-hero-own: var(--old-ground, var(--au-well));"))],
    },
    {
      slug: "ground",
      title: "One ground",
      version: "0.33.0",
      changes: [look(top("--au-ground: var(--au-raised);"))],
    },
  ];
  const go = (...argv: string[]) => {
    out = [];
    return main(argv, {
      cwd: app,
      pkg: installed(),
      entries: notes as never,
      version: "0.34.0",
      log: (l: string) => out.push(l),
      parse,
    });
  };

  it("names an older look the app keeps, and is quiet once both are taken", () => {
    expect(go("apply", "--from", "0.31.0")).toBe(0);
    expect(go("take", "ground.1")).toBe(1);
    expect(said()).toMatch(
      /May hold the new look back:\n {2}ground\.1: the app keeps large\.1, which sets --au-hero-own/,
    );
    // It is a word, not work: the record is in order.
    expect(go("check")).toBe(0);
    expect(go("take", "large.1")).toBe(0);
    expect(said()).not.toContain("hold the new look back");
  });

  it("names the app's own values, its pages first and no tool's copies", () => {
    put(
      "src/Form.svelte",
      page("", '<div class="[--au-hero-on:var(--mine)]"></div>'),
    );
    put("other/look.css", ".a { --au-hero-on: red; }\n");
    put("tools/.refs/abc/Form.svelte", '<p style="--au-hero-on: red"></p>\n');
    put("src/Word.svelte", '<p style="--au-word: red"></p>\n');
    go("apply", "--from", "0.31.0");
    go("take", "large", "ground");
    expect(said()).toContain(
      "ground.1: src/Form.svelte, other/look.css set --au-hero-on itself",
    );
    expect(said()).not.toContain(".refs");
    expect(said()).not.toContain("--au-word");
  });

  it("asks about a value the kept look reads too far out, until it is named anew", () => {
    put(
      "src/Form.svelte",
      page("", '<div class="[--old-ground:var(--card)]"></div>'),
    );
    put("src/brand.css", ":root { --old-ground: white; }\n");
    expect(go("apply", "--from", "0.31.0")).toBe(1);
    expect(said()).toContain(
      "large.1: src/Form.svelte sets --old-ground, which the kept look reads at the top of the page only. Where the part shows there, repeat beside it: --au-hero-own: var(--old-ground, var(--au-well));",
    );
    expect(go("check")).toBe(1);
    put(
      "src/Form.svelte",
      page("", '<div class="[--au-hero-own:var(--card)]"></div>'),
    );
    expect(go("check")).toBe(0);
  });

  it("knows the top of the page in a component and a panel in a stylesheet", () => {
    put(
      "src/Form.svelte",
      page(
        "",
        '<style>\n:global(:root) { --old-ground: #222; }\n:global(.dark), :global(html[data-x="1"]) { --old-ground: #111; }\n</style>',
      ),
    );
    put(
      "src/brand.css",
      '@theme { --old-ground: white; }\n:root:not([data-x]) { --old-ground: white; }\n@media (width > 1px) { [data-aurora-brand="a"]:where(.dark, [data-aurora-mode="dark"]) { --old-ground: black; } }\n',
    );
    expect(go("apply", "--from", "0.31.0")).toBe(0);
    put("src/panel.css", ".panel { --old-ground: red; }\n");
    expect(go("check")).toBe(1);
    expect(said()).toContain("large.1: src/panel.css sets --old-ground,");
    put("src/panel.css", "html .panel { --old-ground: red; }\n");
    expect(go("check")).toBe(1);
  });

  it.each([
    [":root, :host { --z: 1 }", ""],
    ["* { --z: 1 }", ""],
    ["html:has(.a .b) { --z: 1 }", ""],
    ['[data-aurora-brand="a b"], .dark { --z: 1 }', ""],
    [":root { --y: 1; @variant dark { --z: 1 } &.dark { --x: 1; } }", ""],
    ["@layer a { :root { @media (width > 1px) { --z: 1 } } }", ""],
    ["@theme { --z: 1; @keyframes a { from { --y: 1 } } }", ""],
    ['.a::after { content: "}"; --z: 1 }', 'content: "}";--z: 1'],
    ["*, ::before, ::after { --z: 1 }", ""],
    ["@utility panel { --z: 1; }", "--z: 1"],
    ["@mixin p { --z: 1; }", "--z: 1"],
    [".p-#{$i} { --z: #{$ink}; }", "--z: #{$ink}"],
    [".p { --z: 1", "--z: 1"],
    [
      '.a { content: "x;\n --y: 1; } .p { --z: 1 }',
      'content: "x;\n --y: 1;--z: 1',
    ],
    ["html>.panel { --z: 1 }", "--z: 1"],
    [":root>body, html { --z: 1 }", "--z: 1"],
    [":root .panel { --z: 1; &.dark { --y: 1 } }", "--z: 1;--y: 1"],
    [".panel { .dark & { --z: 1 } [data-theme] { --y: 1 } }", "--z: 1;--y: 1"],
    [':where([data-theme="a"] .b) { --z: 1 }', "--z: 1"],
  ])("tells the top of the page from a part of it: %s", (css, below) => {
    expect(belowTheTop(css, "a.css")).toBe(below);
  });

  it("leaves the markup of a component alone", () => {
    const markup = '<p style="--z: 1">it\'s</p>\n';
    expect(
      belowTheTop(
        `${markup}<style>\n:global(:root) { --z: 2 }\n.a { --y: 1 }\n</style>\n`,
        "A.svelte",
      ),
    ).toBe(`${markup}<style>--y: 1</style>\n`);
  });

  it("gives a declaration with its rule where the modes differ", () => {
    const modes = [
      {
        slug: "scrim",
        title: "Scrim",
        version: "0.32.0",
        changes: [
          look({
            css: ":root { --scrim: var(--ink); --line: var(--ink); } .dark { --scrim: none var(--ink); }",
          }),
        ],
      },
    ];
    put("src/panel.css", ".panel { --ink: red; }\n");
    expect(runWith(modes, "apply", "--from", "0.31.0")).toBe(1);
    expect(said()).toContain(
      "repeat beside it: --scrim: var(--ink); (as in :root) --line: var(--ink); --scrim: none var(--ink); (as in .dark)",
    );
  });

  it("tells the modes apart where each reads a name of its own", () => {
    const [read] = readAtTheTop(
      ":root { --scrim: var(--ink-1); } .dark { --scrim: var(--ink-3); }",
    ).get("--ink-3")!;
    expect(read).toEqual({
      into: "--scrim",
      value: "var(--ink-3)",
      rule: ".dark",
      modes: true,
    });
  });

  it("names the app's value for a name the library never gives one", () => {
    const pkg = installed();
    put(
      "node_modules/@aurora/svelte/dist/nav.css",
      ":root { --own: 1px; }\n.nav { a: var(--slot, 2px); b: var(--own, 3px); c: var(--core, 1); }\n",
    );
    put(
      "node_modules/@aurora/tokens/dist/core.css",
      "@theme { --core: 4px; }\n",
    );
    put("src/brand.css", ":root { --slot: 7px; --own: 7px; --core: 7px; }\n");
    const entries = [
      {
        slug: "nav",
        title: "Nav",
        version: "0.32.0",
        changes: [look({ css: ".nav { --slot: 1; --own: 1; --core: 1; }" })],
      },
    ];
    const run = (...argv: string[]) => {
      out = [];
      return main(argv, {
        cwd: app,
        pkg,
        entries: entries as never,
        version: "0.34.0",
        log: (l: string) => out.push(l),
        parse,
      });
    };
    run("apply", "--from", "0.31.0");
    expect(run("take", "nav.1")).toBe(1);
    expect(said()).toContain("src/brand.css sets --slot itself");
    expect(said()).not.toMatch(/sets --(own|core)/);
  });

  it("names a kept look of another part where the new one is for the page", () => {
    const entries = [
      {
        slug: "days",
        title: "Days",
        version: "0.32.0",
        changes: [
          {
            ...look({ css: ".day { --edge: 1; }" }),
            components: ["tabs"],
          },
        ],
      },
      {
        slug: "edge",
        title: "Edge",
        version: "0.33.0",
        changes: [look({ css: ":root { --edge: 2; }" })],
      },
    ];
    runWith(entries, "apply", "--from", "0.31.0");
    runWith(entries, "keep", "days", "edge");
    expect(runWith(entries, "take", "edge.1")).toBe(1);
    expect(said()).toContain("the app keeps days.1, which sets --edge");
  });

  it("leaves out a kept look whose rule is for another part alone", () => {
    const part = (name: string, css: string) => ({
      ...look({ css }),
      components: [name],
    });
    const take = (other: string) => {
      const entries = [
        {
          slug: "tabs",
          title: "Tabs",
          version: "0.32.0",
          changes: [part(other, '[data-slot="tabs"] { --press: 1; }')],
        },
        {
          slug: "days",
          title: "Days",
          version: "0.33.0",
          changes: [part("button", '[data-slot="day"] { --press: 0.9; }')],
        },
      ];
      const run = (...argv: string[]) => {
        out = [];
        return main(argv, {
          cwd: app,
          pkg: installed(),
          entries: entries as never,
          version: "0.34.0",
          log: (l: string) => out.push(l),
          parse,
        });
      };
      run("apply", "--from", "0.31.0");
      run("keep", "tabs", "days");
      return run("take", "days.1");
    };
    put("src/brand.css", ":root { --press: 0.5; }\n");
    expect(take("tabs")).toBe(0);
    put("src/panel.css", ".panel { --press: 0.5; }\n");
    expect(take("tabs")).toBe(1);
    expect(said()).toContain("src/panel.css sets --press itself");
    expect(take("button")).toBe(1);
    expect(said()).toContain("the app keeps tabs.1, which sets --press");
  });
});

describe("what is asked of a person", () => {
  /** `apply` from 0.31.0, beside a library that says what each part draws. */
  const installed = (notes: object[], more: Record<string, string> = {}) => {
    const at = "node_modules/@aurora/svelte";
    const parts = ["tabs", "toggletip", "field"];
    const file = (part: string) => `./dist/${part}/index.js`;
    put(
      `${at}/package.json`,
      JSON.stringify({
        exports: Object.fromEntries(parts.map((p) => [`./${p}`, file(p)])),
      }),
    );
    for (const part of parts) put(`${at}/${file(part)}`, "");
    for (const [f, text] of Object.entries(more)) put(`${at}/dist/${f}`, text);
    put("src/F.svelte", page('import "@aurora/svelte/field";', ""));
    if (!existsSync(join(app, "package.json"))) put("package.json", "{}");
    rmSync(join(app, ".aurora"), { recursive: true, force: true });
    out = [];
    return main(["apply", "--from", "0.31.0"], {
      cwd: app,
      pkg: join(app, at),
      entries: notes as never,
      version: "0.34.0",
      log: (l: string) => out.push(l),
      parse,
    });
  };

  it("is only what the app has a place for", () => {
    const notes = [
      {
        slug: "box",
        title: "Boxes",
        version: "0.33.0",
        changes: [
          look({ manual: "Centre each row.", find: "\\bCheckboxRow\\b" }),
          look({ manual: "Set the padding.", find: "\\bToggletip\\b" }),
        ],
      },
    ];
    expect(installed(notes)).toBe(1);
    expect(said()).toContain("Nothing in this app to change for: box.1\n");
    expect(said()).toContain(
      "box.2: Set the padding.\n    Look at: src/Page.svelte",
    );
    expect(said()).not.toContain("Centre each row.");
  });

  /** One look with a manual way, asked for where `Tabs` is named. */
  const tabs = (keep = {}) => [
    {
      slug: "tabs",
      title: "Tabs",
      version: "0.33.0",
      changes: [look({ manual: "Set it.", find: "\\bTabs\\b", ...keep })],
    },
  ];

  it("is asked where some code cannot be searched", () => {
    const use = page('import { Tabs } from "@aurora/svelte/tabs";', "<Tabs />");
    const runIn = (files: Record<string, string>) => {
      for (const [f, text] of Object.entries(files)) put(f, text);
      const code = installed(tabs());
      for (const f of Object.keys(files)) rmSync(join(app, f));
      put("package.json", "{}");
      return code;
    };
    expect(runIn({})).toBe(0);
    // A page of Markdown, a package that is not there, one that was not read,
    // and another repository the code reaches into.
    expect(
      runIn({
        "package.json": '{ "devDependencies": { "mdsvex": "1" } }',
        "node_modules/mdsvex/package.json": "{}",
        "src/page.md": use,
      }),
    ).toBe(1);
    expect(said()).toContain("Look at: src/page.md");
    const acme = '{ "dependencies": { "@acme/ui": "1" } }';
    expect(runIn({ "package.json": acme })).toBe(1);
    expect(
      runIn({
        "package.json": acme,
        "node_modules/@acme/ui/package.json":
          '{ "peerDependencies": { "@aurora/svelte": "*" } }',
      }),
    ).toBe(1);
    expect(
      runIn({
        "vendor/.git/HEAD": "",
        "vendor/Row.svelte": use,
        "src/B.ts": 'import "../vendor/Row.svelte";',
      }),
    ).toBe(1);
    expect(runIn({})).toBe(0);
  });

  it("comes with every file that can be read", () => {
    put("src/B.svelte", page('import { Tabs } from "@aurora/svelte";', ""));
    for (const f of ["data/x.ts", "data/x.css"]) {
      put(f, "x");
      chmodSync(join(app, f), 0);
    }
    const hook = {
      css: ":root { --au-gap: 2rem; }",
      hooks: ["--au-gap"],
    };
    const notes = [
      ...tabs(),
      { slug: "gap", title: "G", version: "0.33.0", changes: [look(hook)] },
    ];
    expect(runWith(notes, "apply", "--from", "0.31.0")).toBe(1);
    expect(said()).toContain("Look at: src/B.svelte");
    expect(file("src/aurora-keep.css")).toContain("--au-gap");
  });

  it("starts with what names a file and a value", () => {
    put(
      "src/B.svelte",
      page(
        'import { Toggletip } from "@aurora/svelte";',
        "<Toggletip {...x} />",
      ),
    );
    run("apply", "--from", "0.31.0");
    expect(said().indexOf("mark.1: src/B.svelte")).toBeGreaterThan(-1);
    expect(said().indexOf("mark.1: src/B.svelte")).toBeLessThan(
      said().indexOf("mark.2: "),
    );
  });

  it("is nothing that a kept look answers", () => {
    const rows = {
      slug: "rows",
      title: "Rows",
      version: "0.32.0",
      changes: [look({ css: ":root { --au-row: 2rem; }" })],
    };
    const notes = [rows, ...tabs({ settledBy: "rows.1", find: undefined })];
    expect(runWith(notes, "apply", "--from", "0.31.0")).toBe(0);
    expect(said()).toContain(
      "a look the app keeps answers it: tabs.1 (rows.1)",
    );
    expect(record().looks["tabs.1"]).toEqual({ state: "settled" });
    // One place goes its own way.
    const but = [
      rows,
      ...tabs({ settledBy: "rows.1", settledUnless: "tight", find: undefined }),
    ];
    expect(installed(but)).toBe(0);
    put("src/B.svelte", '<p class="tight"></p>');
    expect(installed(but)).toBe(1);
    expect(said()).toContain("tabs.1: Set it.");
    // An app that already had the new rows is asked.
    rmSync(join(app, ".aurora"), { recursive: true });
    expect(runWith(notes, "apply", "--from", "0.32.0")).toBe(1);
    expect(said()).toContain("tabs.1: Set it.");
  });

  it("puts no prop on a part that only lends a class or a text", () => {
    const notes = (keep: object, components = ["toggletip"]) => [
      {
        slug: "rows",
        title: "Rows",
        version: "0.33.0",
        changes: [look(keep, components)],
      },
    ];
    const prop = { prop: box };
    // Toggletip is there as a module, and its component is drawn nowhere.
    const lends = { "toggletip/Toggletip.svelte": "" };
    expect(installed(notes(prop), lends)).toBe(0);
    expect(said()).toContain("Nothing in this app to change for: rows.1");
    // What a person does may stand around the part that wears the class.
    expect(installed(notes({ manual: "Set it." }), lends)).toBe(1);
    const draws = {
      ...lends,
      "toggletip/index.js": 'export * from "./Toggletip.svelte";',
    };
    installed(notes(prop), draws);
    expect(said()).not.toContain("Nothing in this app to change for");
  });

  it("lists the notes to read with the command that prints them", () => {
    const text = (slug: string, more: object) => ({
      slug,
      title: `T ${slug}`,
      body: "- x.",
      version: "0.33.0",
      ...more,
    });
    const same = (components: string[]) => ({
      changes: [{ components, look: "same", why: "x" }],
    });
    const why = { none: "defect", why: "It was wrong." };
    installed([
      text("a", same(["field", "styles"])),
      text("b", {}),
      text("far", same(["tabs", "styles"])),
      // A changed look the app is told of is not about parts it does not show.
      text("bar", { changes: [look(why, ["tabs", "styles"])] }),
      text("skill", { skills: true }),
    ]);
    expect(said()).toContain(
      [
        "  a: T a",
        "  b: T b",
        "  bar: T bar",
        "  About the installed skills: skill",
        "Read all of these; the file is long, and nothing to commit:",
        "  pnpm exec aurora-upgrade show a b bar skill > aurora-changes.md",
        "About parts this app does not show, not in that file. Read one when you use its part:",
        "  pnpm exec aurora-upgrade show far",
      ].join("\n"),
    );
    installed([text("skill", { skills: true })]);
    expect(said()).toContain("upgrade show skill > aurora-changes.md");
  });

  it("needs a copy that was packed", () => {
    out = [];
    const log = (l: string) => out.push(l);
    expect(main(["plan", "--from", "0.31.0"], { cwd: app, log })).toBe(2);
    expect(said()).toContain("this copy holds no upgrade entries");
  });

  it("leaves a file alone that a comment speaks of a style in", () => {
    put(
      "src/A.svelte",
      `<!-- the <style> below -->\n${PAGE}<style lang="x">\n  $a: 1;\n</style>\n`,
    );
    run("apply", "--from", "0.31.0");
    expect(said()).not.toContain("cannot be read");
    expect(file("src/A.svelte")).toContain('<Toggletip touchTarget="box"');
  });

  it("gives a new prop a line of its own where the others have one", () => {
    const before = PAGE.replace('touchTarget="mark"', 'size="lg"');
    put("src/A.svelte", before);
    run("apply", "--from", "0.31.0");
    expect(file("src/A.svelte")).toContain(
      '<Toggletip\n  touchTarget="box"\n  size="lg"\n/>',
    );
    run("take", "mark.1");
    expect(file("src/A.svelte")).toBe(before);
  });

  it("is no component that a file nobody can read does not name", () => {
    put("src/A.svelte", "<p>{#if}</p>\n<Toggletip />");
    put("src/B.svelte", "<p>{#if}</p>");
    run("apply", "--from", "0.31.0");
    expect(said()).toContain("src/A.svelte cannot be read");
    expect(said()).not.toContain("src/B.svelte");
    // Nor under a name the app gave it.
    put("src/ui.ts", 'export { Toggletip as Hint } from "@aurora/svelte";');
    put("src/B.svelte", "<p>{#if}</p>\n<Hint />");
    run("apply");
    expect(said()).toContain("src/B.svelte cannot be read");
  });
});

describe("something to change in the app's own code", () => {
  const notes = [
    {
      slug: "money",
      title: "An amount is never guessed",
      body: "- Do: show the error.",
      version: "0.33.0",
      changes: [{ components: ["money-field"], look: "same", why: "Reading." }],
      do: [{ find: "\\bparseMoney\\b", what: "Show the field's error." }],
    },
  ];
  const ACTION = "src/routes/+page.server.ts";
  const calls =
    '// parseMoney\nimport { parseMoney } from "x";\n\nparseMoney(a);\n';

  beforeEach(() => put("package.json", "{}"));

  it("is asked with every file and line, until it is done", () => {
    put(ACTION, calls);
    put("src/lib/b.ts", 'export { parseMoney } from "x";\n');
    expect(runWith(notes, "plan", "--from", "0.32.0")).toBe(0);
    expect(said()).toContain("Has to change in this app's own code:");
    expect(said()).toContain("Show the field's error.");
    expect(runWith(notes, "apply", "--from", "0.32.0")).toBe(1);
    expect(said()).toContain("money.do1: Show the field's error.");
    expect(said()).toContain(`\n    ${ACTION}:2, 4`);
    expect(said()).toContain("\n    src/lib/b.ts:1");
    // The part is not in the app, the function is: its note is one to read.
    expect(said()).not.toContain("About parts this app does not show");
    expect(runWith(notes, "check")).toBe(1);
    expect(said()).toContain(`${ACTION}:2, 4`);
    put(ACTION, "/*\n parseMoney\n*/\nlet a;\n");
    put("src/lib/b.ts", "");
    expect(runWith(notes, "check")).toBe(1);
    expect(said()).toContain("Nothing holds it any more.");
    expect(runWith(notes, "done", "money.do1")).toBe(0);
    expect(runWith(notes, "check")).toBe(0);
  });

  it("names the line of a place, not of a comment before it", () => {
    put(ACTION, "/*\n parseMoney\n*/\n<!-- parseMoney\n-->\nparseMoney(a);\n");
    runWith(notes, "apply", "--from", "0.32.0");
    expect(said()).toContain(`${ACTION}:6`);
    expect(said()).not.toContain(`${ACTION}:2`);
  });

  it("does not ask for a change in another app of the repository", () => {
    const repo = app;
    put("pnpm-workspace.yaml", "packages:\n  - apps/*\n");
    app = join(repo, "apps/one");
    for (const [p, text] of Object.entries({
      "package.json": '{ "name": "one" }',
      "../two/package.json": '{ "name": "two", "scripts": { "dev": "vite" } }',
      "../two/svelte.config.js": "export default {};\n",
      "../two/src/app.html": HTML,
      "../two/src/routes/+page.server.ts": calls,
      "src/app.css": CSS,
      "src/app.html": HTML,
      "src/Page.svelte": PAGE,
    }))
      put(p, text);
    expect(runWith(notes, "apply", "--from", "0.32.0")).toBe(0);
    expect(said()).toContain("Nothing in this app to change for: money.do1");
  });

  it("asks nothing where the app has no such place", () => {
    put("src/lib/a.test.ts", calls);
    put("src/lib/b.ts", "// parseMoney\n");
    expect(runWith(notes, "apply", "--from", "0.32.0")).toBe(0);
    expect(said()).toContain("Nothing in this app to change for: money.do1");
    expect(runWith(notes, "check")).toBe(0);
  });

  it("asks where some of the app's own code is not there to be read", () => {
    put("package.json", '{ "dependencies": { "@app/ui": "workspace:*" } }');
    expect(runWith(notes, "apply", "--from", "0.32.0")).toBe(1);
    expect(said()).toContain("not here to be read");
  });

  it("is no look to take or to keep, and the note's name means both", () => {
    put(ACTION, calls);
    const both = [{ ...notes[0], changes: [look({ manual: "Write it." })] }];
    put(
      "src/a.svelte",
      page('  import { Field } from "@aurora/svelte/field";', "<Field.Root />"),
    );
    expect(runWith(both, "apply", "--from", "0.32.0")).toBe(1);
    for (const word of ["take", "keep"]) {
      expect(runWith(both, word, "money.do1")).toBe(2);
      expect(said()).toContain("something to do, not a look");
    }
    expect(runWith(both, "take", "money")).toBe(0);
    expect(record().looks["money.do1"].state).toBe("open");
    runWith(both, "show", "money.do1");
    expect(said()).toContain("An amount is never guessed");
    expect(runWith(both, "done", "money")).toBe(0);
    expect(record().looks["money.1"].state).toBe("taken");
    expect(runWith(both, "check")).toBe(0);
  });
});

describe("the searches of the real notes", () => {
  const searches = (slug: string, nth: number) => {
    const text = readFileSync(
      join(ROOT, "packages/svelte/upgrade-notes", `${slug}.md`),
      "utf8",
    );
    const block = /```json aurora-entry\n([\s\S]*?)\n```/.exec(text)?.[1] ?? "";
    return JSON.parse(block).changes[nth].keep;
  };

  it.each([
    [
      "toast-panel-dark",
      0,
      [
        "<Toaster />",
        '<Toaster face="panel" />',
        "<Toaster {face} />",
        '<Toaster face={quiet ? "quiet" : "panel"} />',
        '<Toaster face={tint ? "tint" : undefined} />',
        '<Toaster data-face="tint" />',
        "<svelte:component this={Toaster} />",
        "mount(Toaster, { target })",
      ],
      [
        '<Toaster\n  face="tint"\n/>',
        "<Toaster face={'quiet'} />",
        "toast()",
        'import { Toaster, toast } from "@aurora/svelte/toast"',
      ],
    ],
    [
      "toast-placement",
      4,
      ["<Toaster {...props} />", "import { Toaster as Toasts }"],
      ['<Toaster face="tint" />'],
    ],
    [
      "chosen-label-in-grey-brands",
      0,
      [
        '[data-aurora-brand="slate"] {',
        "createBrand({",
        '<AuroraRoot brand={{ id: "neutral" }}>',
        "<AuroraRoot {brand}>",
        "provideAurora(() => ({ locale, brand: mine }))",
        "root.dataset.auroraBrand = id",
        'import "@aurora/tokens/brands/neutral.css"',
      ],
      ['<html data-theme="light">', "--brand: red;", "<AuroraRoot>"],
    ],
    [
      "chosen-tint-source",
      0,
      ['[data-aurora-brand="slate"] {'],
      ['<html data-theme="light">'],
    ],
    [
      "chip-rows-and-switch",
      4,
      ["<FilterChips bleed />", "<FilterChips {bleed} />"],
      ["<FilterChips />"],
    ],
    [
      "smart-width",
      0,
      [
        '<EmailField width="md" />',
        "<Field.Root\n  width={narrow}\n>",
        "<Input {width} />",
        "<Input\n  oninput={(e) => go(e)}\n  width={w}\n/>",
        '<Input width="{w}" />',
        "<Input width={'md'} />",
        '<Input {...{ width: "md" }} />',
        "const props = { width: narrow };",
        "<Eingabe width={w} />",
        "<p>\n  <ui.Input width={w} />",
        "<svelte:component this={Input} width={w} />",
        "<Input width=md />",
        '<Input width={100 > n ? "sm" : "md"} />',
        'const a = { width: narrow ? "sm" : "md" };',
        "const a = { width: SIZES[k] };",
        "const a = { width: w as FieldWidth };",
        'const a = { "width": "md" };',
        "const a = { id, width };",
      ],
      [
        "<EmailField />",
        '<img width="40" />',
        "<svg width={size} />",
        ".a { width: auto }",
        ".a { width: 100%; max-width: 20rem; }",
        ".a { width: min(100%, 20rem); width: var(--w) }",
        '<Icon width={"16px"} />',
        "<Icon width={16} />",
      ],
    ],
    [
      "smart-width",
      3,
      ['style="--au-field-width: 12rem"'],
      ["<PostcodeCity />"],
    ],
  ] as const)("%s.%i asks where its look can show", (slug, nth, yes, no) => {
    const find = new RegExp(searches(slug, nth).find);
    for (const text of yes)
      expect([text, find.test(text)]).toEqual([text, true]);
    for (const text of no)
      expect([text, find.test(text)]).toEqual([text, false]);
  });

  it("find what an app has to change in its own code", () => {
    const finds = (slug: string, nth = 0) => {
      const text = readFileSync(
        join(ROOT, "packages/svelte/upgrade-notes", `${slug}.md`),
        "utf8",
      );
      const block = /```json aurora-entry\n([\s\S]*?)\n```/.exec(text)?.[1];
      return new RegExp(JSON.parse(block ?? "").do[nth].find);
    };
    for (const [find, text, is] of [
      [finds("field-refusal"), "<div onfieldrefuse={tell}>", true],
      [
        finds("field-refusal"),
        'el.addEventListener("fieldrefuse", tell)',
        true,
      ],
      [finds("field-refusal"), "<div on:fieldrefuse={tell}>", true],
      [finds("field-refusal"), "const fieldrefused = 1;", false],
      [finds("guard-sentence"), "<form onfieldproblem={tell}>", true],
      [finds("guard-sentence", 1), 'el.setCustomValidity("invalid")', true],
      [
        finds("guard-sentence", 1),
        'el.setCustomValidity(bad ? "invalid" : "")',
        true,
      ],
      [
        finds("guard-sentence", 1),
        "el.setCustomValidity(ok ? '' : 'invalid')",
        true,
      ],
      ...[
        'el.setCustomValidity(\n  "invalid",\n)',
        'el.setCustomValidity(\n  bad ? "invalid" : "",\n)',
        'el.setCustomValidity(" ")',
        'el.setCustomValidity(bad && "invalid" || "")',
        'el.setCustomValidity(isBad(of(x)) ? "invalid" : "")',
      ].map((text) => [finds("guard-sentence", 1), text, true] as const),
      ...[
        'el.setCustomValidity("")\nconst a = b ? "x" : "y"',
        'el.setCustomValidity(bad ? t("pickADay") : "")',
        'el.setCustomValidity(bad ? "Pick a day." : "")',
      ].map((text) => [finds("guard-sentence", 1), text, false] as const),
      [finds("guard-sentence", 1), 'el.setCustomValidity("")', false],
      [
        finds("guard-sentence", 1),
        'el.setCustomValidity("Pick a day.")',
        false,
      ],
      [
        finds("guard-sentence", 1),
        'el.setCustomValidity(t("pickADay"))',
        false,
      ],
      [
        finds("field-style-fields-only"),
        '<div data-field-style="crisp">',
        true,
      ],
      [
        finds("field-style-fields-only"),
        'el.dataset.fieldStyle = "crisp"',
        true,
      ],
    ] as const)
      expect([text, find.test(text)]).toEqual([text, is]);
  });

  it("find segmented tabs, and no other tabs", () => {
    const find = new RegExp(searches("tabs-look", 3).find);
    for (const [text, is] of [
      ['<Tabs {tabs} variant="segmented" />', true],
      ["<Tabs {variant} />", true],
      ["<Tabs {...props} />", true],
      ["<Tabs { ...props } />", true],
      ["<Tabs icon={a<b} {...props} />", true],
      ["<Tabs {tabs} variant={look} />", true],
      ["<Ui.Tabs variant={data.look} />", true],
      ['<Tabs onx={() => i < 3} variant="segmented" />', true],
      ['<A.Tabs variant="pill" />', true],
      ['import { Tabs as T } from "@aurora/svelte";', true],
      ['provideAurora(() => ({ tabsVariant: "segmented" }))', true],
      ['<Tabs {tabs} variant="underline" />', false],
      ['<Tabs {tabs} variant={"underline"} />', false],
      ["<Tabs {tabs} />\n<Button {...props} variant={look} />", false],
      ['import { S } from "@aurora/svelte/segmented-control";', false],
      ["const Tabs = 1;\nconst a = { ...b };", false],
    ] as const)
      expect([text, find.test(text)]).toEqual([text, is]);
  });

  it("find an app's own style that reaches into a row", () => {
    const { find } = searches("phone-row-status-line", 2);
    const reaches = `[data-slot="entity-row-grid"] > [data-slot="entity-row-trail"]`;
    for (const [text, is] of [
      [`${reaches} { margin: 0; }`, true],
      ['class="[&>[data-slot=entity-row-title]]:m-0"', true],
      ['class="[&_>_[data-slot=entity-row-meta]]:m-0"', true],
      [".a > :global([data-slot='entity-row-trail']) { gap: 0; }", true],
      ['.a > div[data-slot="entity-row-title"] { gap: 0; }', true],
      ['.a > :is(p, [data-slot="entity-row-meta"]) { gap: 0; }', true],
      ['.a + [data-slot="entity-row-title"] { gap: 0; }', true],
      ['[data-slot="entity-row-grid"] > * { gap: 0; }', true],
      [
        '[data-slot="entity-row-grid"]:not([data-x="1"]) > .b { gap: 0; }',
        true,
      ],
      ['[data-slot="entity-row-grid"] {\n  > div { gap: 0; }\n}', true],
      ['[data-slot="entity-row-grid"] { gap: 0; > div { gap: 0; } }', true],
      ['class="[&_[data-slot=entity-row-grid]>span]:gap-0"', true],
      ['<div data-slot="entity-row-grid"><p>', false],
      ['class="*:data-[slot=entity-row-title]:m-0"', true],
      ["<div data-phone-layout={layout()}>", true],
      ['.a [data-slot="entity-row-trail"] { margin: 0; }', false],
      ["const f = (g) => g.querySelector('.entity-row-title');", false],
    ] as const)
      expect([text, new RegExp(find).test(text)]).toEqual([text, is]);
    const notes = [
      {
        slug: "rows",
        title: "Rows",
        version: "0.33.0",
        changes: [look({ manual: "Drop the >.", find })],
      },
    ];
    expect(runWith(notes, "apply", "--from", "0.32.0")).toBe(1);
    expect(said()).toContain("No file here names it");
    put("src/rows.css", `${reaches} { margin: 0; }`);
    runWith(notes, "check");
    expect(said()).toContain("Drop the >.\n    Look at: src/rows.css");
  });

  it("find a list that is compact although the app keeps the tall row", () => {
    const { settledUnless } = searches("phone-row-status-line", 0);
    const find = new RegExp(settledUnless);
    for (const [text, is] of [
      ['<EntityList phoneLayout="compact">', true],
      ["<EntityList phoneLayout={layout}>", true],
      ["<EntityList {phoneLayout}>", true],
      ['provideAurora(() => ({ entityRowPhoneLayout: "compact" }))', true],
      ["provideAurora(() => ({ locale, entityRowPhoneLayout }))", true],
      ["let { phoneLayout, name } = $props();", true],
      ['<EntityList phoneLayout={"regular" === x ? a : b}>', true],
      ["const phoneLayout = useEntityRowPhoneLayout();", false],
      ['<EntityList phoneLayout="regular">', false],
      ["<EntityList phoneLayout={ 'regular' }>", false],
      ['provideAurora(() => ({ entityRowPhoneLayout: "regular" }))', false],
    ] as const)
      expect([text, find.test(text)]).toEqual([text, is]);
  });
});

describe("a setting of AuroraRoot", () => {
  const picks = [
    {
      slug: "picks",
      title: "Picks in the frame",
      version: "0.33.0",
      changes: [
        look({
          prop: { component: "AuroraRoot", name: "dateQuickAt", value: "line" },
        }),
      ],
    },
  ];
  const upgrade = () => runWith(picks, "apply", "--from", "0.32.0");
  const context = (settings: string) =>
    `<script>\n  import { provideAurora } from "@aurora/svelte/context";\n  provideAurora(() => ({ ${settings} }));\n</script>\n`;

  it("is written on the AuroraRoot of an app that has one", () => {
    put(
      "src/Root.svelte",
      '<script>\n  import { AuroraRoot } from "@aurora/svelte/aurora-root";\n</script>\n<AuroraRoot>x</AuroraRoot>\n',
    );
    expect(upgrade()).toBe(0);
    expect(file("src/Root.svelte")).toContain(
      '<AuroraRoot dateQuickAt="line">',
    );
    expect(runWith(picks, "check")).toBe(0);
  });

  it("stays open in an app that calls provideAurora, until it stands there", () => {
    put("src/Root.svelte", context('locale: "de"'));
    put("src/Other.svelte", "<!-- provideAurora(dateQuickAt) -->\n");
    upgrade();
    expect(said()).toContain(
      'picks.1: src/Root.svelte calls provideAurora: set `dateQuickAt: "line"` there',
    );
    expect(runWith(picks, "check")).toBe(1);
    put("src/Root.svelte", context('locale: "de", dateQuickAt: "line"'));
    expect(runWith(picks, "check")).toBe(0);
  });

  it("is asked for at every call that no other stands around", () => {
    const at = (path: string, settings: string) =>
      put(`src/routes/${path}`, context(settings));
    const asked = () => {
      upgrade();
      return /picks\.1: (.*) calls provideAurora/.exec(said())?.[1] ?? "";
    };
    at("+layout.svelte", 'locale: "de"');
    at("app/+layout.svelte", 'mode: "dark"');
    expect(asked()).toBe("src/routes/+layout.svelte");
    at("+layout.svelte", 'locale: "de", dateQuickAt: "line"');
    expect(asked()).toBe("");
    // A layout that starts afresh has nothing from above.
    rmSync(join(app, "src/routes/app/+layout.svelte"));
    put("src/routes/app/+layout@.svelte", "<p>x</p>");
    at("app/x/+layout.svelte", 'mode: "dark"');
    expect(asked()).toBe("src/routes/app/x/+layout.svelte");
    rmSync(join(app, "src/routes"), { recursive: true });
    at("(a)/+layout.svelte", "dateQuickAt");
    at("(b)/+layout.svelte", 'locale: "de"');
    expect(asked()).toBe("src/routes/(b)/+layout.svelte");
  });

  it("is not taken as set by a name that stands beside the call", () => {
    const open = () => {
      upgrade();
      return said().includes("picks.1: src/Root.svelte calls provideAurora");
    };
    put("src/Root.svelte", `${context("mode")}<Pick dateQuickAt="auto" />\n`);
    expect(open()).toBe(true);
    put("src/Root.test.ts", 'provideAurora(() => ({ dateQuickAt: "auto" }));');
    expect(open()).toBe(true);
    put(
      "src/Root.svelte",
      '<script>\n  import { provideAurora as give } from "@aurora/svelte/context";\n  give(() => ({ mode }));\n</script>\n',
    );
    expect(open()).toBe(true);
  });

  it("is named once its look is taken, until it is taken out", () => {
    const root = (attribute: string) =>
      `<script>\n  import { AuroraRoot } from "@aurora/svelte/aurora-root";\n</script>\n<AuroraRoot ${attribute}>x</AuroraRoot>\n`;
    const apart = (settings: string) =>
      `<script>\n  import { provideAurora } from "@aurora/svelte/context";\n  const st = { ${settings} };\n  provideAurora(() => st);\n</script>\n`;
    const still = "still sets";
    const may = "may still set";
    for (const [text, says] of [
      [context("dateQuickAt: 'line'"), still],
      [context("mode, dateQuickAt: ('line')"), may],
      [context("dateQuickAt"), may],
      [context("get dateQuickAt() { return 'line'; }"), may],
      [context("dateQuickAt: LINE, mode"), may],
      [context("dateQuickAt: x ? 'line' : 'auto'"), may],
      [apart("dateQuickAt: 'line'"), may],
      [root('dateQuickAt="line"'), still],
      [root("mode={a} dateQuickAt={'line'}"), still],
      [root("{dateQuickAt}"), may],
      [root('messages={{ a: { b: 1 } }} dateQuickAt="line"'), still],
      [
        context("...(x ? { dateQuickAt: 'auto' } : { dateQuickAt: 'line' })"),
        still,
      ],
      [context("mine: { dateQuickAt: 'auto' }, dateQuickAt: LINE"), may],
      [
        apart("dateQuickAt: 'line'").replace(
          "() => st",
          "() => { return st; }",
        ),
        may,
      ],
      [
        apart("dateQuickAt: 'line'").replace(
          "() => st",
          "() => merge(st, { mode })",
        ),
        may,
      ],
      [
        root("{...st}").replace(
          "</script>",
          "  const st = { dateQuickAt: 'line' };\n</script>",
        ),
        may,
      ],
      [
        root('dateQuickAt="line"')
          .replace("{ AuroraRoot }", "{ AuroraRoot as Root }")
          .replaceAll("<AuroraRoot", "<Root")
          .replace("</AuroraRoot", "</Root"),
        still,
      ],
      // Plainly another value is the app's own.
      [context("dateQuickAt: 'auto'"), null],
      [context("mode"), null],
      ['<Pick dateQuickAt="line" />\n', null],
      [apart("dateQuickAt: 'auto'"), null],
      [root('dateQuickAt="auto"'), null],
    ] as const) {
      put("src/Root.svelte", text);
      upgrade();
      // Written by hand: the record knows nothing of it.
      put("src/Root.svelte", text);
      const code = runWith(picks, "take", "picks.1");
      const line = `picks.1: src/Root.svelte ${says} \`dateQuickAt: "line"\`: take it out there`;
      expect([text, code, said().includes("still set")]).toEqual([
        text,
        says ? 1 : 0,
        says !== null,
      ]);
      if (says) expect(said()).toContain(line);
      rmSync(join(app, ".aurora"), { recursive: true });
    }
  });

  it("stays open in an app that has neither, or an AuroraRoot in a story", () => {
    put(
      "src/A.stories.svelte",
      '<script>\n  import { AuroraRoot } from "@aurora/svelte/aurora-root";\n</script>\n<AuroraRoot dateQuickAt="line">x</AuroraRoot>\n',
    );
    upgrade();
    expect(said()).toContain("no AuroraRoot and no provideAurora call");
    expect(runWith(picks, "check")).toBe(1);
  });
});

describe("a look only a person can keep", () => {
  it("comes with the files that use the component", () => {
    const notes = [
      {
        slug: "tip",
        title: "Tip",
        version: "0.32.0",
        changes: [look({ manual: "Pass a class." }, ["toggletip"])],
      },
    ];
    expect(runWith(notes, "apply", "--from", "0.31.0")).toBe(1);
    expect(said()).toContain("toggletip in: src/Page.svelte");
  });
});

describe("two versions that changed the same thing", () => {
  const at = (slug: string, version: string, keep: object) => ({
    slug,
    title: slug,
    version,
    changes: [look(keep)],
  });
  const notes = [
    at("one", "0.32.0", { prop: { ...box, value: "first" } }),
    at("two", "0.33.0", { prop: { ...box, value: "second" } }),
    at("three", "0.32.0", { root: { "data-aurora-edges": "first" } }),
    at("four", "0.33.0", { root: { "data-aurora-edges": "second" } }),
  ];

  it("give the app the look it had first, then the next, then the new one", () => {
    expect(runWith(notes, "apply", "--from", "0.31.0")).toBe(0);
    expect(file("src/Page.svelte")).toContain('<Toggletip touchTarget="first"');
    expect(file("src/app.html")).toContain('data-aurora-edges="first"');
    expect(runWith(notes, "take", "one", "three")).toBe(0);
    expect(file("src/Page.svelte")).toContain(
      '<Toggletip touchTarget="second"',
    );
    expect(file("src/app.html")).toContain('data-aurora-edges="second"');
    expect(runWith(notes, "check")).toBe(0);
    expect(runWith(notes, "take", "two", "four")).toBe(0);
    expect(file("src/Page.svelte")).toBe(PAGE);
    expect(file("src/app.html")).toBe(HTML);
  });
});

describe("a file that moved", () => {
  it.each([false, true])(
    "asks about its prop when the look is taken (after another apply: %s)",
    (again) => {
      upgraded();
      put("src/Moved.svelte", file("src/Page.svelte"));
      rmSync(join(app, "src/Page.svelte"));
      expect(run("check")).toBe(0);
      if (again) {
        put("src/New.svelte", PAGE);
        run("apply");
      }
      expect(run("take", "mark.1")).toBe(1);
      expect(said()).toContain("src/Moved.svelte may have");
      expect(run("check")).toBe(1);
      put("src/Moved.svelte", PAGE);
      expect(run("check")).toBe(0);
    },
  );
});

describe("a look this version no longer knows", () => {
  it("is named, and goes with done", () => {
    upgraded();
    const old = record();
    old.looks["gone.1"] = { state: "kept" };
    put(".aurora/looks.json", JSON.stringify(old));
    expect(run("check")).toBe(1);
    expect(said()).toContain("done gone.1");
    expect(run("done", "gone.1")).toBe(0);
    expect(run("check")).toBe(0);
  });
});

describe("what is the app's own", () => {
  it("a prop of the same value: a person says which one goes", () => {
    const own = PAGE.replace('touchTarget="mark"', 'touchTarget="box"');
    put("src/Page.svelte", own);
    upgraded();
    expect(run("take", "mark.1")).toBe(1);
    expect(said()).toMatch(/from an upgrade or from the app itself/);
    expect(run("check")).toBe(1);
    put("src/Page.svelte", own);
    expect(run("check")).toBe(1);
    expect(run("done", "mark.1")).toBe(0);
    expect(run("check")).toBe(0);
    expect(file("src/Page.svelte")).toBe(own);
  });

  it("a root attribute with another value", () => {
    const own = HTML.replace("lang", 'data-aurora-edges="quiet" lang');
    put("src/app.html", own);
    run("apply", "--from", "0.31.0");
    expect(said()).toMatch(/edges\.2: src\/app\.html sets/);
    run("take", "edges.2");
    expect(file("src/app.html")).toBe(own);
  });

  it("a stylesheet of the same name", () => {
    put("src/aurora-keep.css", ".mine { color: red; }");
    expect(run("apply", "--from", "0.31.0")).toBe(2);
    expect(said()).toMatch(/rename it/);
    expect(file("src/aurora-keep.css")).toBe(".mine { color: red; }");
  });
});

describe("a run that fails", () => {
  it.each([
    ["no import of Aurora", "src/app.css", "body {}", /--css/],
    ["no <html>", "src/app.html", "<p></p>", /no <html>/],
  ])("changes nothing: %s", (_, path, text, message) => {
    put(path, text);
    expect(run("apply", "--from", "0.31.0")).toBe(2);
    expect(said()).toMatch(message);
    expect(file("src/Page.svelte")).toBe(PAGE);
    expect(existsSync(join(app, ".aurora"))).toBe(false);
  });

  it("names a missing file and its option, and remembers the option", () => {
    put("src/styles/main.css", CSS);
    put("src/app.css", "");
    expect(run("apply", "--from", "0.31.0", "--css", "src/none.css")).toBe(2);
    expect(said()).toMatch(/no src\/none\.css.*--css/);
    run("apply", "--from", "0.31.0", "--css", "src/styles/main.css");
    run("done", "mark.2");
    expect(run("check")).toBe(0);
    expect(existsSync(join(app, "src/styles/aurora-keep.css"))).toBe(true);
  });

  it("says that the record is damaged", () => {
    put(".aurora/looks.json", "<<<<<<< HEAD");
    expect(run("check")).toBe(2);
    expect(said()).toMatch(/looks\.json is damaged/);
  });

  it("keeps what a recipe can keep of a mixed note", () => {
    upgraded();
    run("take", "mark");
    expect(run("keep", "mark.3")).toBe(2);
    expect(run("keep", "mark")).toBe(1);
    expect(said()).toContain("mark.3 cannot be kept (defect)");
    expect(record().looks["mark.1"]).toEqual({ state: "kept" });
    expect(record().looks["mark.2"]).toEqual({ state: "open" });
    expect(file("src/Page.svelte")).toContain('touchTarget="box"');
  });
});

describe("createSites", () => {
  const sites = (text: string, component = "A", ...more: [string, string][]) =>
    createSites(new Map([["src/x.svelte", text], ...more]), parse as never)(
      "src/x.svelte",
      component,
    );
  const from = (what: string, tag: string) =>
    `<script>import ${what};</script>${tag}`;

  it("knows a prop that is set, bound or in shorthand", () => {
    const { sites: s } = sites(
      from(
        '{ A } from "@aurora/svelte"',
        '<A size="m" /><A bind:size /><A {size} /><A size />',
      ),
    );
    expect(s.map((x) => x.props.get("size")?.value)).toEqual([
      "m",
      "{bind}",
      "{size}",
      "{true}",
    ]);
  });

  it("knows a part by its namespace, however it is imported", () => {
    for (const what of [
      '* as Popover from "@aurora/svelte/popover"',
      '* as P from "@aurora/svelte/popover"',
      '{ Popover as P } from "@aurora/svelte"',
    ])
      expect(
        sites(from(what, "<Popover.Content /><P.Content />"), "Popover.Content")
          .sites,
        what,
      ).toHaveLength(1);
  });

  it("reads a file with a style in another language", () => {
    const text = `${from('{ A } from "@aurora/svelte"', "<A />")}<style lang="scss">$x: 1; .a { .b & { c: $x } }</style>`;
    expect(sites(text).sites).toHaveLength(1);
  });
});

describe("plainValue", () => {
  it("has one spelling for one value", () => {
    expect(['"s"', "'s'", '{"s"}', "{ 's' }"].map(plainValue)).toEqual(
      Array(4).fill("s"),
    );
    expect(plainValue("{a > 1}")).toBe("{a>1}");
  });
});

describe("the recipe of a mark that moved with its slot", () => {
  it("undoes what the new look set on the slot, not only the size", () => {
    const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
    const slot =
      /\n {2}\.smart-status\[data-s="alert"\] \{([^}]*)\}/.exec(
        read(
          "packages/svelte/src/lib/components/ui/smart-field/smart-field.css",
        ),
      )?.[1] ?? "";
    const sets = [...slot.matchAll(/^\s*([a-z][a-z-]*):/gm)].map((m) => m[1]);
    const block = /```json aurora-entry\n([\s\S]*?)\n```/.exec(
      read("packages/svelte/upgrade-notes/heading-rank.md"),
    )?.[1];
    const recipe = JSON.parse(block ?? "{}")
      .changes[2].keep.css.filter((r: string) => r.includes(".smart-status"))
      .join(" ");
    expect(sets).not.toEqual([]);
    for (const name of sets) expect(recipe).toContain(`${name}:`);
  });
});

describe("the stylesheet of kept looks", () => {
  const at = (version: string, css: string | string[]) => ({
    slug: `v${version}`,
    title: "X",
    version,
    changes: [look({ css })],
  });

  it("stays under utilities and the state layer, where the app's classes are", () => {
    const css = keepCss(
      looksOf([
        at("0.32.0", [
          ":root { --a: 1px; }",
          "@media (width < 40rem) { .b { gap: 1px; } }",
        ]),
      ]),
    );
    expect(css).toMatch(/@layer aurora\.components \{\n {2}:root/);
    expect(css.match(/@layer [\w.-]+/g)).toEqual(["@layer aurora.components"]);
  });

  it("ends with the look the app had first", () => {
    const css = keepCss(
      looksOf([
        at("0.32.0", ":root { --a: first; }"),
        at("0.39.0", ":root { --a: second; }"),
      ]),
    );
    expect(css.lastIndexOf("first")).toBeGreaterThan(css.lastIndexOf("second"));
  });

  it("is imported once, in the file's own line ends and quotes, and leaves no trace", () => {
    const k = "./k.css";
    expect(addImport('@import "tailwindcss";', k)).toBeNull();
    for (const css of [
      CSS,
      CSS.replace(/\n/g, "\r\n"),
      "@import '@aurora/svelte/css';",
    ]) {
      const linked = addImport(css, k) ?? "";
      expect(addImport(linked, k)).toBe(linked);
      expect(removeImport(linked, k)).toBe(css);
      expect(removeImport(linked.replace(`"${k}"`, `'${k}'`), k)).toBe(css);
    }
  });
});

describe("the import, beside comments and on a shared line", () => {
  const k = "./k.css";
  it("never lands in a comment, and one in a comment does not count", () => {
    const css = '@import "@aurora/svelte/css"; /* the kit,\n then ours */\n';
    const linked = addImport(css, k) ?? "";
    expect(linked.indexOf("k.css")).toBeLessThan(linked.indexOf("/*"));
    expect(removeImport(linked, k)).toBe(css);
    const out = '@import "@aurora/svelte/css";\n/*\n@import "./k.css";\n*/\n';
    expect(addImport(out, k)).not.toBe(out);
  });
  it("leaves the import beside it", () => {
    expect(
      removeImport('@import "./k.css"; @import "./b.css";\n', k),
    ).toContain('@import "./b.css";');
  });
});

describe("between", () => {
  it("leaves out the version the app has and takes the one it goes to", () => {
    const slugs = (a: string, b: string) =>
      between(entries, a, b).map((e) => e.slug);
    expect(slugs("0.32.0", "0.33.0")).toEqual(["mark", "clock"]);
    expect(slugs("0.31.0", "0.35.0-rc.1")).toEqual([
      "edges",
      "mark",
      "clock",
      "later",
    ]);
  });
});
