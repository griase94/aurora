/**
 * A component imports its own stylesheet; a module that only hands it on does
 * not. The package marks its modules free of side effects (package.json,
 * "sideEffects"), so a build that takes `Toggletip` from an entry follows the
 * re-export to the component and leaves the entry out, and with it whatever
 * the entry imported for its effect. The page then shows a bare component.
 * Read over every module of the package, not only the entries.
 */
import { globSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const LIB = join(resolve(__dirname, "..", ".."), "packages/svelte/src/lib");

/** Code of its own: a build that uses it keeps the module, and its stylesheet. */
const OWN_EXPORT = /^export (?:const|let|function|async function|class) /m;
const STYLESHEET = /^import ["'][^"']+\.css["'];?$/m;
/** A component handed on: an app that takes only this one drops the entry, whatever else is in it. */
const HANDED_ON = /^export \{[^}]*\} from ["'][^"']+\.svelte["']/m;

/** The modules whose stylesheet a build can leave out. */
function losesItsSheet(files: { file: string; source: string }[]): string[] {
  return files
    .filter(
      ({ source }) =>
        STYLESHEET.test(source) &&
        (HANDED_ON.test(source) || !OWN_EXPORT.test(source)),
    )
    .map(({ file }) => file);
}

describe("component stylesheets", () => {
  const modules = globSync("**/*.ts", { cwd: LIB })
    .filter((file) => !/\.(?:test|stories|d)\.ts$/.test(file))
    .map((file) => ({
      file: relative(LIB, join(LIB, file)),
      source: readFileSync(join(LIB, file), "utf8"),
    }));

  it("finds the modules, and some that import a stylesheet for their own code", () => {
    expect(modules.length).toBeGreaterThan(200);
    expect(modules.some(({ source }) => STYLESHEET.test(source))).toBe(true);
  });

  it("no module that only hands a component on imports a stylesheet", () => {
    expect(losesItsSheet(modules)).toEqual([]);
  });

  it("tells the two kinds apart", () => {
    const css = 'import "./x.css";\n';
    expect(
      losesItsSheet([
        {
          file: "a",
          source: `${css}export { default as X } from "./X.svelte";`,
        },
        { file: "b", source: `${css}export const X = "x";` },
        { file: "c", source: 'export { default as X } from "./X.svelte";' },
        {
          file: "d",
          source: `${css}export { default as X } from "./X.svelte";\nexport const SIZES = ["sm"];`,
        },
      ]),
    ).toEqual(["a", "d"]);
  });

  it.each(["toggletip/Toggletip.svelte", "tooltip/Tooltip.svelte"])(
    "%s brings its own sheet and the overlay foundation's",
    (file) => {
      const source = readFileSync(join(LIB, "components/ui", file), "utf8");
      const own = file.split("/")[0];
      const foundation = source.indexOf('import "../overlay/overlay.css";');
      expect(foundation).toBeGreaterThan(-1);
      expect(source.indexOf(`import "./${own}.css";`)).toBeGreaterThan(
        foundation,
      );
    },
  );

  it("OverlayScope brings the overlay foundation's sheet", () => {
    const source = readFileSync(
      join(LIB, "components/ui/overlay/OverlayScope.svelte"),
      "utf8",
    );
    expect(source).toContain('import "./overlay.css";');
  });
});
