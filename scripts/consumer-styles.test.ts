/**
 * The rule of the styles check, on modules made up for it: which entries are
 * worth a build, and which missing sheet is a loss. The builds themselves run
 * in the `pack` job, on the packed package.
 */
import { describe, expect, it } from "vitest";
import {
  atRisk,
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

  it("reads a component's scripts and not its markup", () => {
    const read = readModule(
      `<script module>\n  import "./x.css";\n</script>\n<script lang="ts">\n  import { cn } from "../cn.js";\n</script>\n<pre>\nimport "./sample.css";\n</pre>`,
      "/p/ui/X.svelte",
    );
    expect([...read.sheets]).toEqual(["/p/ui/x.css"]);
    expect([...read.uses]).toEqual(["/p/cn.js"]);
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

  const loses = (files: Record<string, string>, kept: string[]) =>
    lostSheets(graphOf(files), new Set(kept), new Set()).map(
      ({ sheet, needs }) => [sheet, needs],
    );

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
      ),
    ).toEqual([["/p/motion.css", "/p/X.svelte"]]);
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
      lostSheets(graph, new Set(["/p/X.svelte"]), new Set(["/p/x.css"])),
    ).toEqual([]);
  });
});
