// @vitest-environment node
/**
 * The check that no rule has a `:has()` on the way to a target that names
 * nothing (apps/docs/scripts/check-has-targets.mjs). It reads the built Handbook
 * in `pnpm kit:handbook:check`; here it runs on small sheets and as a script.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { fileTempRoot } from "../_helpers/temp-root";
import { wideHasTargets } from "../../apps/docs/scripts/check-has-targets.mjs";

const SCRIPT = resolve("apps/docs/scripts/check-has-targets.mjs");
const TMP = fileTempRoot("has-targets");

const wide = (selector: string) => wideHasTargets(`${selector}{color:red}`);

describe("a target that names nothing behind a :has()", () => {
  it.each([
    ".list:has(.menu)>*",
    ".list:has(.menu) .trail>*",
    "[data-row]:has(>[data-body]) [data-title]>:first-child",
    "[data-row]:has(>[data-body]) [data-trail]>:last-child:not([data-slot=pill],[data-slot=badge])",
    ".row:has(.x)+*",
    ":root:has(.x) ::before",
    // A list of branches: one without a name is enough.
    ".row:has(.x) :is(.name,:first-child)",
    // The question or the target inside `:is()`, as Tailwind writes `*:`.
    ":is(.row:has(.x)>*)",
    ":where(.row:has(.x)) :hover",
  ])("is found: %s", (selector) => {
    expect(wide(selector)).toEqual([selector]);
  });

  it.each([
    ".list:has(.menu)",
    ".list:has(>*)",
    ".list:has(.menu) .trail",
    ".list:has(.menu) [data-slot=trail]>span",
    // A `:has()` on the target itself asks about that one element.
    ".list .trail>:has(.menu)",
    ".list>*",
    ".list:has(.menu) :is(.pill,.badge)",
    // Tailwind's `group-has-*`: the utility's own class is the target's name.
    ".group-has-\\[x\\]\\:pt-2:is(:where(.group):has(.x) *)",
    // A name with the word in it is no question.
    ".has-\\[\\>\\*\\]\\:min-h-0>*",
    '[title=":has(x) > *"]>*',
  ])("is not seen in: %s", (selector) => {
    expect(wide(selector)).toEqual([]);
  });

  it("is found in a list of selectors, in a query and after a comment, each once", () => {
    const css =
      "/* .a:has(.b)>* */@layer x{@container (width>=20rem){.ok,.a:has(.b)>*{margin:0}.a:has(.b)>*{top:0}}}@media print{.c:has(.d) *{top:0}}";
    expect(wideHasTargets(css)).toEqual([".a:has(.b)>*", ".c:has(.d) *"]);
  });
});

describe("the script", () => {
  const run = (sheets: Record<string, string>) => {
    const root = mkdtempSync(join(TMP, "case-"));
    mkdirSync(join(root, "assets"));
    for (const [name, css] of Object.entries(sheets))
      writeFileSync(join(root, "assets", name), css);
    const r = spawnSync("node", [SCRIPT, root], { encoding: "utf8" });
    return { code: r.status, out: `${r.stdout}${r.stderr}` };
  };

  it("passes a build whose targets have names", () => {
    const r = run({ "a.css": ".a:has(.b) .c{top:0}", "b.css": ".x>*{top:0}" });
    expect(r.out).toContain("2 CSS files");
    expect(r.code).toBe(0);
  });

  it("names the file and the selector", () => {
    const r = run({ "a.css": ".a:has(.b)>*{top:0}" });
    expect(r.out).toMatch(/✗ assets\/a\.css: \.a:has\(\.b\)>\*/);
    expect(r.code).toBe(1);
  });

  it("fails where it finds nothing to read", () => {
    const r = run({ "a.css": ".a{top:0}" });
    expect(r.out).toContain("no CSS with a :has()");
    expect(r.code).toBe(1);
  });
});
