// @vitest-environment node
/**
 * Aurora's core imports no `$app/*` (the extraction's minimum
 * extraction gate: "0 `$app`"). The URL, shallow history state and
 * navigation reach a component through the AuroraContext router; the one
 * file that talks to SvelteKit is the adapter, `packages/svelte/src/lib/sveltekit.ts`
 * (`@aurora/svelte/sveltekit`), and core may not import that
 * either, or it would pull `$app` back in through the side door.
 *
 * Core is what the plan's section 0 names as kit sources, minus what goes to
 * the docs site rather than the package: tests and their harnesses, stories,
 * MDX, and the Atlas specimens (`*.showcase.svelte`, which import the
 * kit site under `$lib/kit` already).
 *
 * Imports are read with TypeScript's own pre-processor, not a regex: a code
 * sample in a string (a specimen shows `import { page } from "$app/state"`
 * as app code) is not an import.
 */
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { importsOf, offendersOf, scriptsOf } from "./helpers/no-app-paths";

const REPO = resolve(__dirname, "..", "..");

/**
 * The kit sources the packages are built from (they moved to
 * packages/). The adapter is the one file allowed to talk to SvelteKit.
 */
const CORE_ROOTS = ["packages/svelte/src/lib", "packages/tokens/src/lib"];
const ADAPTER = "packages/svelte/src/lib/sveltekit.ts";

/** Files that ship with the docs site, not with core. */
const NOT_CORE = /\.(test|stories|showcase)\.|\.test\.svelte$|\.mdx$/;

/** A specifier core may not import. */
function banned(specifier: string): boolean {
  return (
    specifier === "$app" ||
    specifier.startsWith("$app/") ||
    specifier === "@aurora/svelte/sveltekit" ||
    /(^|\/)sveltekit(\.js|\.ts)?$/.test(specifier)
  );
}

/** Every file under a folder, without what is installed or built there. */
function walk(path: string): string[] {
  return readdirSync(join(REPO, path), { withFileTypes: true }).flatMap(
    (entry) => {
      if (entry.name === "node_modules" || entry.name === "dist") return [];
      const child = join(path, entry.name);
      return entry.isDirectory() ? walk(child) : [child];
    },
  );
}

const CORE_FILES = CORE_ROOTS.flatMap(walk)
  .filter((f) => /\.(ts|js|svelte)$/.test(f) && !NOT_CORE.test(f))
  .filter((f) => f !== ADAPTER)
  .map((f) => relative(REPO, join(REPO, f)));

describe("Aurora core: 0 $app imports", () => {
  it("the scan reads the core it claims to read", () => {
    // A renamed root would otherwise make the guard pass on nothing.
    for (const must of [
      "packages/svelte/src/lib/components/ui/FilterChips.svelte",
      "packages/svelte/src/lib/components/ui/bottom-sheet/BottomSheet.svelte",
      "packages/svelte/src/lib/components/ui/date-field/DatePicker.svelte",
      "packages/svelte/src/lib/components/ui/list-toolbar/ListHead.svelte",
      "packages/svelte/src/lib/components/ui/list-toolbar/SortButton.svelte",
      "packages/svelte/src/lib/components/ui/list-toolbar/ToolbarOverflow.svelte",
      "packages/svelte/src/lib/engines/query/codec.ts",
      "packages/tokens/src/lib/index.ts",
    ]) {
      expect(CORE_FILES, must).toContain(must);
    }
    expect(CORE_FILES).not.toContain(ADAPTER);
  });

  it("the reader finds real imports and skips code inside strings", () => {
    const sample = [
      `import { page } from '$app/state';`,
      `export { goto } from "$app/navigation";`,
      `const lazy = () => import("$app/forms");`,
      'const shown = `import { page } from "$app/environment";`;',
      `const quoted = "import { x } from '$app/paths'";`,
    ].join("\n");
    expect(importsOf(sample).filter(banned)).toEqual([
      "$app/state",
      "$app/navigation",
      "$app/forms",
    ]);
    expect(banned("../../sveltekit.js")).toBe(true);
    expect(banned("@aurora/svelte/sveltekit")).toBe(true);
    expect(banned("./_shared/aurora-context.js")).toBe(false);
  });

  it("no core file imports $app/* or the SvelteKit adapter", () => {
    const offenders = CORE_FILES.flatMap((file) => {
      const source = readFileSync(join(REPO, file), "utf8");
      // A banned specifier holds one of these words; most files need no parsing.
      if (!/\$app|sveltekit/.test(source)) return [];
      return scriptsOf(file, source)
        .flatMap(importsOf)
        .filter(banned)
        .map((specifier) => `${file} -> ${specifier}`);
    });
    expect(
      offenders,
      "read the URL and navigate through useAurora().router (aurora-context.ts)",
    ).toEqual([]);
  });
});

/*
 * The same discipline for what is NOT core: every test file, test helper,
 * harness and script inside `packages/**` stands without the application.
 * After the split a package is a repository of its own; a test that reaches
 * `$lib`, a relative path out of `packages/`, or an application folder by
 * name would find nothing there. (`apps/docs` is the kit's own docs site and
 * stays reachable: it moves with the packages.)
 */

/** Files under packages/** that are code, tests and harnesses included. */
const PACKAGE_CODE = walk("packages").filter((f) =>
  /\.(ts|js|mjs|cjs|svelte)$/.test(f),
);

/**
 * Tools the package ships to run inside a consuming app read that app's own
 * layout (its routes, its page template). Such a path leads into whichever app
 * runs the tool and never into this repository, so it is no way out of the
 * kit. Each tool is listed with the paths it may name: a further one is a
 * decision, not something a scan lets through.
 */
const READS_THE_APP_IT_RUNS_IN: Record<string, string[]> = {
  "packages/svelte/skills/aurora-reporting-gaps/scripts/gap.mjs": [
    "src/routes (assembled)",
    "src/app.html (assembled)",
  ],
  "packages/svelte/upgrade/cli.mjs": ["src/app.css", "src/app.html"],
  "packages/svelte/upgrade/context.mjs": [
    "src/lib",
    "src/lib/index.ts",
    "src/app.html",
    "src/app.css",
  ],
  "packages/svelte/upgrade/reach.mjs": ["src/app.html"],
  "packages/svelte/upgrade/sites.mjs": ["src/lib"],
};

/** The line `offendersOf` writes for a path a file names. */
const named = (file: string) => (path: string) =>
  `${file} names an application path: ${path}`;

describe("packages/**: tests, harnesses and scripts import nothing from the app", () => {
  it("the scan reads the files it claims to read", () => {
    for (const must of [
      "packages/svelte/src/lib/components/ui/button/button.test.ts",
      "packages/svelte/src/lib/components/ui/list-toolbar/ListHead.test.svelte",
      "packages/svelte/src/lib/styles/feedback-tokens.test.ts",
    ])
      expect(PACKAGE_CODE, must).toContain(must);
  });

  it("proves itself by inversion: each way out of the kit is caught", () => {
    const f = "packages/svelte/src/lib/components/ui/x/x.test.ts";
    const bad = (src: string) => offendersOf(f, src).length;
    // The quotes come from `q` so the selection graph, which reads this file's
    // text, does not take the samples for imports of its own.
    const q = '"';
    const imp = (spec: string, tail = "") =>
      `import a from ${q}${spec}${q};${tail}`;
    // application paths are assembled, so this file names none itself
    const app = (rest: string) => ["src", rest].join("/");
    const up = "../../../../../../../";
    expect(bad(imp("$lib/domain/year.js"))).toBe(1);
    // a bare `..` leaves the kit from a package's own top folder
    expect(offendersOf("packages/svelte/x.test.ts", imp(".."))).toHaveLength(1);
    expect(bad(imp(`${up}tests/unit/helpers/color`))).toBe(1);
    expect(bad(imp(`${up}${app("lib/x")}`))).toBe(1);
    expect(
      bad(`const p = "${app("lib/components/admin/inbox/Band.svelte")}";`),
    ).toBe(1);
    expect(bad("globSync(`" + app("routes/**/*.svelte") + "`)")).toBe(1);
    expect(bad(`readFileSync(join(ROOT, "${app("app.css")}"))`)).toBe(1);
    // the forms a literal-only check misses
    expect(
      bad(
        `const u = new URL("${up}${app("lib/components/charts/saldo-verlauf/SaldoVerlauf.svelte")}", import.meta.url);`,
      ),
    ).toBe(1);
    expect(bad(`const p = join("/r", "src", "lib", "domain");`)).toBe(1);
    expect(bad(`const p = path.resolve(root, "src", "routes");`)).toBe(1);
    // the commonest scan forms (each was invisible to the first version)
    expect(bad(`globSync(["${app("**/*.{svelte,ts,js}")}"]);`)).toBe(1);
    // The call name is assembled: tests/unit/kit-gate-paths.test.ts reads the
    // first string after a literal `import.meta.glob(` in every test file as a
    // glob, and a half-written one in a sample would hang its glob parser.
    const glob = ["import", "meta", "glob"].join(".");
    expect(bad(`const m = ${glob}("/${app("**/*.svelte")}");`)).toBe(1);
    expect(bad(`const m = ${glob}("/${app("lib/**/*.svelte")}");`)).toBe(1);
    expect(bad(`const p = join(REPO, "${app("lib/components")}");`)).toBe(1);
    expect(bad("const p = `${REPO}/" + app("lib/domain/year.ts") + "`;")).toBe(
      1,
    );
    expect(
      bad("const p = `${ROOT}/" + app("routes/+layout.svelte") + "`;"),
    ).toBe(1);
    // a folder of the application that is not on the folder list, after a
    // variable root: flagged like the same path in a plain string
    expect(bad("const p = `${REPO}/" + app("lib/stores/x.ts") + "`;")).toBe(1);
    expect(bad(`const p = "${app("lib/stores/x.ts")}";`)).toBe(1);
    // a root whose NAME says package is still judged by what it is: only the
    // kit's own package roots keep a src/ path inside the package
    expect(
      bad("const p = `${appPackageRoot}/" + app("routes/x.ts") + "`;"),
    ).toBe(1);
    expect(
      bad("const p = `${myPkgHome}/" + app("lib/stores/x.ts") + "`;"),
    ).toBe(1);
    expect(bad(`const p = join(ROOT, "tools", "x", "y.ts");`)).toBe(1);
    expect(bad(`const p = "tools/x/y.ts";`)).toBe(1);
    expect(bad(`const p = join(ROOT, "static", "mail", "x.png");`)).toBe(1);
    expect(bad(`const p = join(ROOT, "tests", "helpers", "x.ts");`)).toBe(1);
    expect(bad(`const p = "tests/e2e/x.spec.ts";`)).toBe(1);
    expect(bad("const p = `${ROOT}/tools/x.ts`;")).toBe(1);
    // a module handed to vi.mock is as much an import as an import line
    expect(bad(`vi.mock("$lib/domain/${"year"}.js");`)).toBe(1);
    expect(bad(`vi.doMock("${up}${app("lib/x.js")}", () => ({}));`)).toBe(1);
    expect(bad(`vi.mock("./local.js");`)).toBe(0);
    // what the same shapes allow: a package's own folders, and a plain word
    expect(bad(`const p = "static";`)).toBe(0);
    // a package folder's own src, under a variable root
    expect(bad("const p = `${PKG}/src/lib/styles/motion.css`;")).toBe(0); // aurora-workspace: keep
    expect(bad("const p = `${REPO}/packages/svelte/src/lib/x.css`;")).toBe(0);
    // a path the hygiene list rejects, given the list (the stay-side guard)
    const priv = (p: string) => p === "docs/design/private-sheet.css";
    const neverBad = (src: string) => offendersOf(f, src, priv).length;
    expect(neverBad(`const p = "docs/design/private-sheet.css";`)).toBe(1);
    expect(
      neverBad(`const p = join(ROOT, "docs", "design", "private-sheet.css");`),
    ).toBe(1);
    expect(neverBad(`const p = "docs/design/kit/README.md";`)).toBe(0);
    // a story, a specimen and a demo may show application text, but not import it
    const bad2 = (name: string, src: string) =>
      offendersOf(`packages/svelte/src/lib/components/ui/x/${name}`, src)
        .length;
    const svelte = (body: string) => `<script lang="ts">\n${body}\n</script>`;
    expect(
      bad2(
        "X.stories.svelte",
        svelte(imp("$lib/components/product/LockChip.svelte")),
      ),
    ).toBe(1);
    expect(
      bad2(
        "X.showcase.svelte",
        svelte(imp(`${up}${app("lib/components/product/LockChip.svelte")}`)),
      ),
    ).toBe(1);
    expect(bad2("X.demo.svelte", svelte(imp("$lib/domain/year.js")))).toBe(1);
    expect(
      bad2(
        "X.stories.svelte",
        svelte(
          `const note = "${app("lib/components/product/LockChip.svelte")}";`,
        ),
      ),
    ).toBe(0);
    // the application's whole source tree as a scan root
    expect(bad(`const r = join(REPO, "${app("lib")}");`)).toBe(1);
    expect(bad(`const r = join(REPO, "src");`)).toBe(1);
    expect(bad(`const roots = ["src", "packages/svelte/src"];`)).toBe(1);
    expect(
      bad(
        `const r = join(REPO, "packages", "svelte", "src", "lib", "components", "charts");`,
      ),
    ).toBe(0);
    expect(bad(`const r = resolve(__dirname, "${up}");`)).toBe(0); // the repository root, to reach packages/
    // what stays allowed: siblings, the docs site, packages, a comment, a package's own src/
    expect(bad(imp(`${up}apps/docs/src/lib/kit/fixtures/verein.js`))).toBe(0);
    expect(bad(imp("../../../../../tokens/src/lib/index.js"))).toBe(0);
    expect(bad(imp("./x.svelte", ` // ${app("lib/domain/year")}`))).toBe(0);
    expect(bad(`const p = "packages/svelte/src/lib/styles/motion.css";`)).toBe(
      0,
    );
    expect(bad(`const s = "src/lib/components/ui/**";`)).toBe(0); // aurora-workspace: keep
  });

  it("no file under packages/** reaches the application", () => {
    const offenders = PACKAGE_CODE.flatMap((file) => {
      const allowed = (READS_THE_APP_IT_RUNS_IN[file] ?? []).map(named(file));
      return offendersOf(file, readFileSync(join(REPO, file), "utf8")).filter(
        (line) => !allowed.includes(line),
      );
    });
    expect(
      offenders,
      "copy the helper into the package's test-support, or move the application half to a root *.app.test.ts",
    ).toEqual([]);
  });

  it("a listed tool still names every path its entry allows", () => {
    // An entry that outlives its code would allow the path to whoever writes it next.
    for (const [file, paths] of Object.entries(READS_THE_APP_IT_RUNS_IN)) {
      const found = offendersOf(file, readFileSync(join(REPO, file), "utf8"));
      for (const line of paths.map(named(file)))
        expect(found, line).toContain(line);
    }
  });
});
