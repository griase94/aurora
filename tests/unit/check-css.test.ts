// @vitest-environment node
/**
 * `aurora-check-css`: no rule of the built CSS makes the browser restyle a whole
 * page or list (packages/svelte/upgrade/check-css.mjs). An app runs it on its
 * build, `pnpm kit:handbook:check` on the Handbook's; here it reads small sheets.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { fileTempRoot } from "../_helpers/temp-root";
import {
  besideSlotTargets,
  sharedHasTargets,
  wideHasTargets,
} from "../../packages/svelte/upgrade/check-css.mjs";

const SCRIPT = resolve("packages/svelte/upgrade/check-css.mjs");
const TMP = fileTempRoot("check-css");

const wide = (selector: string) => wideHasTargets(`${selector}{color:red}`);

describe("a target that names nothing behind a :has()", () => {
  it.each([
    ".list:has(.menu)>*",
    ".list:has(.menu) .trail>*",
    "[data-row]:has(>[data-body]) [data-title]>:first-child",
    "[data-row]:has(>[data-body]) [data-trail]>:last-child:not([data-slot=pill],[data-slot=badge])",
    ":root:has(.x) ::before",
    ".row:not(:has(.x))>*",
    // The target's own question names nothing either.
    ".list:has(.menu)>:has(.x)",
    ".list:has(.menu) :not(.pill)",
    // A list of branches: one without a name is enough.
    ".row:has(.x) :is(.name,:first-child)",
    // The question and the target inside `:is()`.
    ":is(.row:has(.x)>*)",
    ":is(.page>.column,.row:has(.x)>*)",
    ":where(.row:has(.x)) :hover",
    // Tailwind's `group-has-*`: the utility's own class does not help.
    ".group-has-\\[x\\]\\:pt-2:is(:where(.group):has(.x) *)",
    ".not-group-has-\\[x\\]\\:pt-2:not(:is(:where(.group):has(.x) *))",
    // A sibling on the way, but not right after the question.
    ".row:has(.x)>.next+*",
    ".row:has(.x) .next~:not(.y)",
    // The same with the spaces of a source file.
    ".list:has(.menu) .trail > *",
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
    ".list>:not(:has(.x))",
    ":not(.list:has(.x) .trail)",
    ".list>*",
    ".list:has(.menu) :is(.pill,.badge)",
    ":is(.page>.column,.row:has(.x)>:where(.bar,.main))",
    // Right after the question a sibling combinator keeps it to the siblings.
    ".row:has(.x)+*",
    ".row:has(.x) + *",
    ".row:has(.x)~*",
    ".row:has(.x)+.next>*",
    ".form>:is(.box,.row:not(:has(.x)))+:not(.box,.line)",
    // A name with the word in it is no question.
    ".has-\\[\\>\\*\\]\\:min-h-0>*",
    '[title=":has(x) > *"]>*',
  ])("is not seen in: %s", (selector) => {
    expect(wide(selector)).toEqual([]);
  });

  it("is found in a list of selectors, in a query and after a comment, each once", () => {
    const css =
      "/* .a:has(.b)>* */@layer x{@container (width>=20rem){.ok,.a:has(.b)>*{margin:0}.a:has(.b)>*{top:0}}}@media (width>1px){.c:has(.d) *{top:0}}";
    expect(wideHasTargets(css)).toEqual([".a:has(.b)>*", ".c:has(.d) *"]);
  });
});

describe("a target behind a :has() without a name of its own", () => {
  const shared = (selector: string) => sharedHasTargets(`${selector}{top:0}`);

  it.each([
    ".row:has(.x) [data-slot=title]",
    '.list:has(.x) [data-slot="title"]:first-child',
    ".row:has(.x) span",
    ".row:has(.x)>:is(th,td)",
    ":is(.page>.column,.shell:has(.x)>:where([data-slot=bar],[data-slot=main]))",
    ".row:has(.x)>[data-slot=body]::before",
    ".row:has(.x) :is(.title,span)",
    // Chromium goes by the first attribute, and by the compound before its lists.
    ".row:has(.x) [data-slot=title][data-own]",
    ".row:has(.x) b[data-slot=title][data-own]",
    ".row:has(.x) [data-slot=title]:where(.own,.name)",
    // Behind a sibling: in a list the siblings are the list.
    ".row:has(.x)+*",
    ".row:has(.x)~*",
    ".row:has(.x)+:first-child",
    ".row:has(.x)+[data-slot=title]",
    ".row:has(.x)+.row [data-slot=title]",
    ".row:has(.x)>.title+span",
  ])("is reported: %s", (selector) => {
    expect(shared(selector)).toEqual([selector]);
  });

  it.each([
    ".row:has(.x) .title",
    ".row:has(.x) [data-title]",
    ".row:has(.x) [data-slot-title]",
    ".row:has(.x) :is(.title,.body)",
    ".row:has(.x) [data-slot=title].title",
    ".row:has(.x)",
    ".row:has(.x) [data-own][data-slot=title]",
    ".row:has(.x) b[data-own]",
    ".row:has(.x) :is([data-slot=title]).own",
    ".row:has(.x) #title",
    ".row:has(.x)+.row",
    ".row:has(.x)+.row .title",
    "[data-slot=row]:has(.x)",
    "[data-slot=row]:not(:has(.x))",
    ".row [data-slot=title]",
    // That one fails already, in the list above.
    ".row:has(.x)>*",
  ])("is not seen in: %s", (selector) => {
    expect(shared(selector)).toEqual([]);
  });
});

describe("a + or a ~ behind a data-slot", () => {
  // Each found by halving, in Chromium, on a list and a table of 200 rows.
  it.each([
    ".a>*+*",
    ":not(.a)+*",
    "[data-slot=a]+*",
    "[data-slot=a]~* *",
    "[data-slot=a]+[data-slot=b]",
    "[data-slot=a]:focus-visible~[data-slot=b][data-shown]",
    ":is([data-slot=a],[data-slot=b])~[data-slot=c]",
    ".grid>[data-slot=a]+.contents>:first-child",
    ".a[data-slot=a]+[data-slot=b]",
    "[data-slot=a]:not([data-slot=a]~*) [data-slot=b]",
    ":where([data-slot=a]~*):where(a,button)",
    ":is([data-slot=f],.rows)>:is([data-slot=a],.b)+:not([data-slot=a])",
    "[data-slot=a].svelte-1x+[data-slot=b]:where(.svelte-1x)",
  ])("is found: %s", (selector) => {
    expect(besideSlotTargets(`${selector}{top:0}`)).toEqual([selector]);
  });

  it.each([
    ".a+*",
    ".a~* *",
    ".a:focus-visible+[data-slot=b]",
    ":is(.a,.b)~[data-slot=c]",
    "[data-slot=a]+.b",
    "[data-slot=a]~[data-own]",
    "[data-slot=a]~:is(.b,.c)",
    "[data-slot=f][data-look]>.a+[data-slot=b]",
    "[data-slot=a] [data-slot=b]",
    "[data-slot=a]:not(.a~*)",
    "li+li",
    ":checked+*",
    "[data-slots]+*",
    ".a>*+.b",
    ".a>:where(:not(:first-child))",
  ])("is no fault: %s", (selector) => {
    expect(besideSlotTargets(`${selector}{top:0}`)).toEqual([]);
  });
});

describe("a sheet as a build may write it", () => {
  it.each([
    ["the target nested in the question", ".a:has(.b){color:red;>*{top:0}}"],
    ["the same with an &", ".a:has(.b){& > *{top:0}}"],
    [
      "a query between the two",
      ".a:has(.b){@media (width>1px){.c{>*{top:0}}}}",
    ],
    ["the question nested in a list", ".x,.a{&:has(.b)>*{top:0}}"],
    ["a brace in a quoted value", '.a:has([title="{;"])>*{top:0}'],
    [
      "comment signs in quoted values",
      '.x::before{content:"/*"}.a:has(.b)>*{top:0}.y::before{content:"*/"}',
    ],
    [
      "a sheet for screen and print",
      "@media print,screen{.a:has(.b)>*{top:0}}",
    ],
    ["an apostrophe in a comment", "/* don't */.a:has(.b)>*{top:0}/* it's */"],
    [
      "a class with escaped quotes",
      String.raw`.before\:content-\[\"\"\]:before{content:""}.z{content:"q"}.a:has(.b)>*{top:0}`,
    ],
  ])("is read: %s", (_, css) => {
    expect(wideHasTargets(css)).toHaveLength(1);
  });

  it.each([
    "@media print{.a:has(.b)>*{top:0}}",
    "@media only print{@layer x{.a:has(.b){>*{top:0}}}}",
    "@media PRINT and (color){.a:has(.b)>*{top:0}}",
    ".a:has(.b){@media print{>*{top:0}}}",
  ])("a sheet for print alone costs nothing on the screen: %s", (css) => {
    expect(wideHasTargets(css)).toEqual([]);
  });

  it.each([
    "@media print{.x{top:0}}.a:has(.b)>*{top:0}",
    ".a:has(.b){@media print{.c{top:0}}>*{top:0}}",
    "@media print and (color),screen{.a:has(.b)>*{top:0}}",
  ])("print ends where its block ends: %s", (css) => {
    expect(wideHasTargets(css)).toHaveLength(1);
  });

  it("takes no name from a rule beside the nested one", () => {
    expect(
      wideHasTargets(".a:has(.b){color:red;.c{top:0}}.d{>*{top:0}}"),
    ).toEqual([]);
  });
});

describe("the command", () => {
  const build = (sheets: Record<string, string>, folder = ".") => {
    const root = mkdtempSync(join(TMP, "case-"));
    mkdirSync(join(root, folder, "assets"), { recursive: true });
    for (const [name, css] of Object.entries(sheets))
      writeFileSync(join(root, folder, "assets", name), css);
    return root;
  };
  const start = (args: string[], cwd?: string, script = SCRIPT) => {
    const r = spawnSync("node", [script, ...args], { encoding: "utf8", cwd });
    return { code: r.status, out: `${r.stdout}${r.stderr}` };
  };
  const run = (sheets: Record<string, string>, ...args: string[]) =>
    start([build(sheets), ...args]);

  it("passes a build whose targets have names", () => {
    const r = run({ "a.css": ".a:has(.b) .c{top:0}", "b.css": ".x>*{top:0}" });
    expect(r.out).toContain("2 CSS files");
    expect(r.code).toBe(0);
  });

  it("fails for a target with a shared name", () => {
    const r = run({ "a.css": ".a:has(.b) [data-slot=c]{top:0}" });
    expect(r.out).toContain("✗ assets/a.css: .a:has(.b) [data-slot=c]\n");
    expect(r.code).toBe(1);
  });

  it("lets a rule stay that --allow names, and says how many", () => {
    const sheet = {
      "a.css": ".book .a:has(.b)>div{top:0}.x:has(.y) .z{top:0}",
    };
    expect(run(sheet).code).toBe(1);
    const r = run(sheet, "--allow", ".none", "--allow", ".book ");
    expect(r.out).toContain("1 allowed");
    expect(r.code).toBe(0);
    expect(run(sheet, "--allow=.book ").code).toBe(0);
    expect(run(sheet, "--allow").code).toBe(2);
    expect(run(sheet, "--allow", "--allow").code).toBe(2);
    expect(run(sheet).out).toContain("--allow '<start of its selector>'");
  });

  it("runs through a link, as a package manager may start it", () => {
    const root = build({ "a.css": ".a:has(.b)>*{top:0}" });
    const link = join(root, "aurora-check-css");
    symlinkSync(SCRIPT, link);
    expect(start([root], undefined, link).code).toBe(1);
  });

  it("explains itself, and refuses an argument it does not know", () => {
    const help = start(["--help"]);
    expect(help.out).toContain("--allow <text>");
    expect(help.code).toBe(0);
    expect(start(["-h"]).code).toBe(0);
    expect(start(["--alow", ".x"]).code).toBe(2);
  });

  it("reads one file as well", () => {
    const root = build({ "a.css": ".a:has(.b)>*{top:0}", "b.txt": "" });
    const r = start([join(root, "assets/a.css")]);
    expect(r.out).toContain("✗ a.css: .a:has(.b)>*\n");
    expect(r.code).toBe(1);
    expect(start([join(root, "assets/b.txt")]).code).toBe(2);
  });

  it("passes by a folder without CSS, and names all it looked in", () => {
    const app = build({ "a.css": ".a:has(.b)>*{top:0}" }, "dist");
    mkdirSync(join(app, "build"));
    expect(start([], app).code).toBe(1);
    const none = start([], build({}));
    expect(none.out).toContain(".svelte-kit/output/client, build, dist");
    expect(none.code).toBe(2);
  });

  it("finds the build of a SvelteKit app by itself", () => {
    const app = build(
      { "a.css": ".a:has(.b)>*{top:0}" },
      ".svelte-kit/output/client/_app/immutable",
    );
    const r = start([], app);
    expect(r.out).toContain("✗ _app/immutable/assets/a.css: .a:has(.b)>*\n");
    expect(r.code).toBe(1);
  });

  it("says what to search the sources for, without the classes Svelte adds", () => {
    const r = run({
      "a.css":
        "[data-testid=list-head]:has(.month.svelte-1x2y[data-stuck]) [data-slot=bar]{top:0}",
    });
    expect(r.out).toContain("search for: list-head, month\n");
  });

  it("fails for a neighbour of a data-slot, and says what to write", () => {
    const r = run({ "a.css": ".a:has(.b) .c{top:0}[data-slot=d]+*{top:0}" });
    expect(r.out).toContain("✗ assets/a.css: [data-slot=d]+*\n");
    expect(r.out).toContain(".my-part + …");
    expect(r.code).toBe(1);
  });

  it("names the file and the selector", () => {
    const r = run({ "a.css": ".a:has(.b)>*{top:0}" });
    expect(r.out).toMatch(/✗ assets\/a\.css: \.a:has\(\.b\)>\*/);
    expect(r.code).toBe(1);
  });

  it("fails where it finds nothing to read", () => {
    const r = run({ "a.css": ".a{top:0}" });
    expect(r.out).toContain("no CSS with a :has()");
    expect(r.code).toBe(2);
  });
});
