/**
 * The styles check, on modules made up for it: which entries are worth a
 * build, which apps it is built for, and which missing sheet is a loss. The
 * last tests build a small package that has the fault, and one that has not.
 * Aurora's own package is built in the `pack` job.
 */
import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  appsOf,
  appSource,
  atRisk,
  checkStyles,
  lostSheets,
  moduleGraph,
  readModule,
} from "./consumer-styles.mjs";

/** A package in memory: path to source. */
function graphOf(files: Record<string, string>, entry = "/p/index.js") {
  return moduleGraph(entry, (file) => files[file] ?? null);
}

const COMPONENT =
  '<script>\n  import { cn } from "./cn.js";\n</script>\n<div></div>';
const COMPONENT_WITH_SHEET =
  '<script>\n  import "./x.css";\n</script>\n<div></div>';

describe("readModule", () => {
  it("tells an effect, a value, a type and a lazy import apart", () => {
    const read = readModule(
      [
        'import "./x.css"; // the sheet',
        '  import "./styles.js";',
        "import {",
        "  a,",
        "  type B,",
        '} from "./values.js";',
        'import type { C } from "./types.js";',
        'import { type D } from "./types.js";',
        'export * from "./all.js";',
        'export { default as X } from "./X.svelte";',
        'const later = () => import("./later.js");',
        'import { svelte } from "elsewhere";',
        '/* import "./gone.css"; */',
        '// import "./gone.js";',
      ].join("\n"),
      "/p/index.js",
    );
    expect([...read.sheets]).toEqual(["/p/x.css"]);
    expect([...read.effects]).toEqual(["/p/styles.js"]);
    expect([...read.uses].sort()).toEqual([
      "/p/X.svelte",
      "/p/all.js",
      "/p/values.js",
    ]);
    expect([...read.lazy]).toEqual(["/p/later.js"]);
  });

  it("reads a component's scripts and not its markup or its comments", () => {
    const read = readModule(
      [
        '<!-- <script>import "./example.css";</script> -->',
        '<script module>\n  import "./x.css";\n</script>',
        '<script lang="ts" generics="T extends Row<string>">',
        '  import { cn } from "../cn.js";',
        "  let { rows }: { rows: T[] } = $props();",
        "</script>",
        '<pre>\nimport "./sample.css";\n</pre>',
      ].join("\n"),
      "/p/ui/X.svelte",
    );
    expect([...read.sheets]).toEqual(["/p/ui/x.css"]);
    expect([...read.uses]).toEqual(["/p/cn.js"]);
  });

  it("is not misled by a string that looks like a comment", () => {
    const read = readModule(
      'const images = "image/*";\nconst later = () => import("./later.js");\nconst all = "*/*";',
      "/p/index.js",
    );
    expect([...read.lazy]).toEqual(["/p/later.js"]);
  });
});

describe("the two apps of an entry", () => {
  const files = {
    "/p/index.js": [
      'import Root from "./Root.svelte";',
      'import { SIZES } from "./sizes.js";',
      "export { Root, Root as Dialog, SIZES, own as mine };",
      'export { default as Title, headingLevel } from "./Title.svelte";',
      'export * from "./more/index.js";',
      'export * as parts from "./parts.js";',
      'export { tv } from "elsewhere";',
      "export const GAP = 4;",
      "export function open() {}",
      "const own = 1;",
    ].join("\n"),
    "/p/Root.svelte": "<div></div>",
    "/p/Title.svelte": "<h2></h2>",
    "/p/sizes.js": 'export const SIZES = ["sm"];',
    "/p/more/index.js":
      'export { default as More } from "./More.svelte";\nexport const MANY = 9;\nexport default MANY;',
    "/p/more/More.svelte": "<p></p>",
    "/p/parts.js": "export const part = 1;",
  };

  it("takes the components apart from the rest, through every hand", () => {
    const [components, rest] = appsOf(graphOf(files), "/p/index.js");
    expect(components!.names).toEqual(["Root", "Title", "More"]);
    expect(rest!.names).toEqual([
      "SIZES",
      "mine",
      "headingLevel",
      "parts",
      "GAP",
      "open",
      "MANY",
    ]);
    // Another package's name is not this package's to check, and a constant
    // beside a component does not ask for the component.
    expect([...rest!.from].sort()).toEqual([
      "/p/index.js",
      "/p/more/index.js",
      "/p/parts.js",
      "/p/sizes.js",
    ]);
  });

  it("gives every component an app of its own where one could cover for another", () => {
    const pair = {
      "/p/index.js":
        'import "./x.css";\nexport { default as Line } from "./Line.svelte";\nexport { default as Group } from "./Group.svelte";\nexport const GAP = 4;',
      "/p/Line.svelte": COMPONENT,
      "/p/Group.svelte": COMPONENT,
    };
    const names = (files: Record<string, string>) =>
      appsOf(graphOf(files), "/p/index.js").map((app) => app.names);
    expect(names(pair)).toEqual([["Line", "Group"], ["GAP"]]);
    expect(names({ ...pair, "/p/Group.svelte": COMPONENT_WITH_SHEET })).toEqual(
      [["Line"], ["Group"], ["GAP"]],
    );
  });

  it("asks for names and never for the entry as one object", () => {
    expect(appSource("pkg/x", ["Root", "default"])).toBe(
      'import { Root as _0, default as _1 } from "pkg/x";\nglobalThis.used = [_0, _1];\n',
    );
  });
});

describe("the styles check", () => {
  it("builds only an entry where a plain module imports a sheet", () => {
    expect(
      atRisk(
        graphOf({
          "/p/index.js": 'export { default as X } from "./X.svelte";',
          "/p/X.svelte": COMPONENT_WITH_SHEET,
        }),
      ),
    ).toBe(false);
    expect(
      atRisk(
        graphOf({
          "/p/index.js":
            'import "./x.css";\nexport { default as X } from "./X.svelte";',
          "/p/X.svelte": COMPONENT,
        }),
      ),
    ).toBe(true);
  });

  /** What a build loses that kept these modules, each with its code there. */
  const loses = (
    files: Record<string, string>,
    kept: string[],
    code: Record<string, string> = {},
  ) =>
    lostSheets(
      graphOf(files),
      new Map(kept.map((file) => [file, code[file] ?? ""])),
      new Set(),
    ).map(({ sheet, needs }) => [sheet, needs]);

  it.each([
    [
      "an entry that hands the component on",
      'import "./x.css";\nexport { default as X } from "./X.svelte";',
    ],
    [
      "an entry that imports it, exports it and has a constant of its own",
      'import "./x.css";\nimport X from "./X.svelte";\nexport { X };\nexport const SIZES = ["sm"];',
    ],
    [
      "an entry that brings the sheet through a helper",
      'import "./styles.js";\nexport { default as X } from "./X.svelte";',
    ],
  ])("finds the loss in %s", (_name, index) => {
    expect(
      loses(
        {
          "/p/index.js": index,
          "/p/styles.js": 'import "./x.css";',
          "/p/X.svelte": COMPONENT,
        },
        ["/p/X.svelte"],
      ),
    ).toContainEqual(["/p/x.css", "/p/X.svelte"]);
  });

  it("finds a class name that was inlined without its sheet", () => {
    expect(
      loses(
        {
          "/p/index.js": 'export { default as X } from "./X.svelte";',
          "/p/X.svelte":
            '<script>\n  import { FADE } from "./motion.js";\n</script>\n<div class={FADE}></div>',
          "/p/motion.js": 'import "./motion.css";\nexport const FADE = "fade";',
        },
        ["/p/X.svelte"],
        { "/p/X.svelte": '$.template(`<div class="fade"></div>`)' },
      ),
    ).toEqual([["/p/motion.css", "/p/X.svelte"]]);
  });

  it("finds the loss behind a second barrel", () => {
    expect(
      loses(
        {
          "/p/index.js": 'import "./x.css";\nexport * from "./parts.js";',
          "/p/parts.js": 'export { default as X } from "./X.svelte";',
          "/p/X.svelte": COMPONENT,
        },
        ["/p/X.svelte"],
      ),
    ).toEqual([["/p/x.css", "/p/X.svelte"]]);
  });

  it("asks for no sheet of a function that a kept module no longer calls", () => {
    expect(
      loses(
        {
          "/p/index.js": 'export { default as X } from "./X.svelte";',
          "/p/X.svelte":
            '<script>\n  import { a } from "./util.js";\n</script>\n<div>{a()}</div>',
          "/p/util.js":
            'import { flash } from "./flash.js";\nexport const a = () => 1;\nexport const b = () => flash();',
          "/p/flash.js": 'import "./flash.css";\nexport function flash() {}',
        },
        ["/p/X.svelte", "/p/util.js"],
        { "/p/util.js": "const a = () => 1;" },
      ),
    ).toEqual([]);
  });

  it("follows a module imported on demand", () => {
    const graph = graphOf({
      "/p/index.js": 'export const load = () => import("./later.js");',
      "/p/later.js": 'import "./x.css";\nexport const later = 1;',
    });
    expect([...graph.keys()]).toEqual(["/p/index.js", "/p/later.js"]);
    expect(atRisk(graph)).toBe(true);
  });

  it("lets a sheet go with the part nobody uses", () => {
    expect(
      loses(
        {
          "/p/index.js":
            'export { default as X } from "./X.svelte";\nexport { Y } from "./y/index.js";',
          "/p/X.svelte": COMPONENT,
          "/p/y/index.js":
            'import "./y.css";\nexport { default as Y } from "./Y.svelte";',
          "/p/y/Y.svelte": COMPONENT,
        },
        ["/p/X.svelte"],
      ),
    ).toEqual([]);
  });

  it("is content when the sheet is there", () => {
    const graph = graphOf({
      "/p/index.js":
        'import "./x.css";\nexport { default as X } from "./X.svelte";',
      "/p/X.svelte": COMPONENT,
    });
    expect(
      lostSheets(graph, new Map([["/p/X.svelte", ""]]), new Set(["/p/x.css"])),
    ).toEqual([]);
  });
});

describe("an app's build", () => {
  const made: string[] = [];
  afterEach(() => {
    for (const dir of made.splice(0))
      rmSync(dir, { recursive: true, force: true });
  });

  /** An app with one package installed in it, and Svelte beside it. */
  async function check(
    files: Record<string, string>,
    entries: Record<string, string> = { leaf: "index.js" },
  ) {
    const app = realpathSync(mkdtempSync(join(tmpdir(), "aurora-styles-")));
    made.push(app);
    const dir = join(app, "node_modules", "leaf");
    const all = {
      "package.json": JSON.stringify({
        name: "leaf",
        version: "1.0.0",
        type: "module",
        sideEffects: ["**/*.css"],
        exports: { ".": "./index.js", "./*": "./*.js" },
      }),
      "x.css": ".x { color: red; }",
      ...files,
    };
    for (const [file, source] of Object.entries(all)) {
      mkdirSync(dirname(join(dir, file)), { recursive: true });
      writeFileSync(join(dir, file), source);
    }
    symlinkSync(
      realpathSync(resolve(import.meta.dirname, "../node_modules/svelte")),
      join(app, "node_modules", "svelte"),
      "dir",
    );
    return checkStyles({
      app,
      dir,
      entries: new Map(
        Object.entries(entries).map(([spec, file]) => [spec, join(dir, file)]),
      ),
    });
  }

  it("loses the sheet only the entry imports, although the entry has a constant of its own", async () => {
    const { problems, built } = await check({
      "index.js":
        'import "./x.css";\nexport { default as X } from "./X.svelte";\nexport const SIZES = ["sm", "md"];',
      "X.svelte": '<div class="x"></div>',
    });
    expect(built).toBe(2);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^x\.css is missing .* X\.svelte.*leaf\)$/);
  }, 60_000);

  it("is not misled by a second component that brings the same sheet", async () => {
    const { problems, built } = await check({
      "index.js":
        'import "./x.css";\nexport { default as Line } from "./Line.svelte";\nexport { default as Group } from "./Group.svelte";',
      "Line.svelte": '<div class="x">line</div>',
      "Group.svelte":
        '<script>\n  import "./x.css";\n</script>\n<div class="x">group</div>',
    });
    expect(built).toBe(2);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^x\.css is missing .* Line\.svelte/);
  }, 60_000);

  it("keeps a sheet that comes with a function the component calls", async () => {
    const { problems, built } = await check({
      "index.js": 'export { default as X } from "./X.svelte";',
      "X.svelte":
        '<script>\n  import { flash } from "./flash.js";\n</script>\n<button class="x" onclick={(e) => flash(e.currentTarget)}>x</button>',
      "flash.js":
        'import "./x.css";\nexport function flash(node) {\n  node.dataset.flash = String(Date.now());\n}',
    });
    expect(built).toBe(1);
    expect(problems).toEqual([]);
  }, 60_000);

  it("asks for no sheet where an app takes only a constant from a component's file", async () => {
    const { problems, built } = await check({
      "index.js": 'export { default as X, SIZES } from "./X.svelte";',
      "X.svelte":
        '<script module>\n  export const SIZES = ["sm", "md"];\n</script>\n<script>\n  import { flash } from "./flash.js";\n</script>\n<button class="x" onclick={(e) => flash(e.currentTarget)}>x</button>',
      "flash.js":
        'import "./x.css";\nexport function flash(node) {\n  node.dataset.flash = String(Date.now());\n}',
    });
    expect(built).toBe(2);
    expect(problems).toEqual([]);
  }, 60_000);

  it("names the entry that does not build, and goes on", async () => {
    const { problems } = await check(
      {
        "bad.js":
          'import "./x.css";\nexport { default as Bad } from "./Bad.svelte";',
        "Bad.svelte": '<script>\n  import "not-there";\n</script>\n<div></div>',
        "index.js":
          'import "./x.css";\nexport { default as X } from "./X.svelte";',
        "X.svelte": '<div class="x"></div>',
      },
      { "leaf/bad": "bad.js", leaf: "index.js" },
    );
    expect(problems).toHaveLength(2);
    expect(problems[0]).toMatch(
      /^leaf\/bad: an app that imports Bad does not build/,
    );
    expect(problems[1]).toMatch(/^x\.css is missing .* X\.svelte/);
  }, 60_000);
});
