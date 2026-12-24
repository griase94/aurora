import { describe, expect, it } from "vitest";
import {
  componentOf,
  cssFacts,
  isLookSource,
  lookChanges,
  lookFacts,
  markupFacts,
} from "./look-diff.mjs";

const UI = "packages/svelte/src/lib/components/ui";
const all = () => true;
const script = (code: string) => `<script lang="ts">${code}</script>`;
const changed = (path: string, before: string | null, after: string | null) =>
  lookChanges([{ path, before, after }], all).map((c) => c.component);

describe("componentOf", () => {
  it("names the folder, the loose file or the package", () => {
    expect(componentOf(`${UI}/button/button.svelte`)).toBe("button");
    expect(componentOf(`${UI}/ConfirmDialog.svelte`)).toBe("ConfirmDialog");
    expect(componentOf("packages/svelte/src/lib/styles/motion.css")).toBe(
      "styles",
    );
    expect(componentOf("packages/tokens/src/lib/aurora.css")).toBe("tokens");
  });
});

describe("isLookSource", () => {
  it("leaves out tests, stories, specimens and message packs", () => {
    for (const f of [
      `${UI}/button/button.test.ts`,
      `${UI}/button/button.stories.svelte`,
      `${UI}/button/Button.showcase.svelte`,
      "packages/svelte/src/lib/locales/german-allowlist.ts",
      "apps/docs/src/lib/x.css",
    ])
      expect(isLookSource(f), f).toBe(false);
    expect(isLookSource(`${UI}/button/button.css`)).toBe(true);
  });
});

describe("cssFacts", () => {
  it("keeps a declaration with its selectors and ignores comments", () => {
    expect(
      cssFacts("/* x */ @layer a { .b { color: red; gap: 1px } }"),
    ).toEqual(["@layer a { .b { color: red", "@layer a { .b { gap: 1px"]);
  });

  it("does not split a data URI at its semicolon", () => {
    expect(
      cssFacts(".a { background: url(data:image/png;base64,AA) }"),
    ).toEqual([".a { background: url(data:image/png;base64,AA)"]);
  });
});

describe("lookChanges sees", () => {
  const svelte = `${UI}/card/Card.svelte`;

  it("a default that lives in CSS, which no prop shows", () => {
    expect(
      changed(
        `${UI}/field/field.css`,
        ".f { --space: 1rem }",
        ".f { --space: 2rem }",
      ),
    ).toEqual(["field"]);
  });

  it("a declaration that moves to another selector", () => {
    expect(
      changed(
        `${UI}/field/field.css`,
        ".a { gap: 1px } .b { color: red }",
        ".a { color: red } .b { gap: 1px }",
      ),
    ).toEqual(["field"]);
  });

  it("a utility without a dash and a class that moves", () => {
    expect(
      changed(svelte, '<div class="flex"></div>', '<div class="grid"></div>'),
    ).toEqual(["card"]);
    expect(
      changed(
        svelte,
        '<i class="p-2"></i><i class="m-2"></i>',
        '<i class="m-2"></i><i class="p-2"></i>',
      ),
    ).toEqual(["card"]);
  });

  it("a changed element, a data-slot that goes, a changed prop default", () => {
    expect(changed(svelte, "<p>x</p>", "<h2>x</h2>")).toEqual(["card"]);
    expect(
      changed(svelte, '<div data-slot="card"></div>', "<div></div>"),
    ).toEqual(["card"]);
    const props = (d: string) =>
      `<script>let { size = "${d}", open = $bindable(false) }: Props = $props();</script>`;
    expect(changed(svelte, props("md"), props("sm"))).toEqual(["card"]);
  });

  it("classes in a TypeScript map, and a token's number", () => {
    expect(
      changed(
        `${UI}/segmented-control/segment-class.ts`,
        'export const SIZE = { md: "h-11 px-3" };',
        'export const SIZE = { md: "h-13 px-3" };',
      ),
    ).toEqual(["segmented-control"]);
    expect(
      changed(
        "packages/tokens/src/lib/tokens/scale.ts",
        "export const x = 0.48;",
        "export const x = 0.21;",
      ),
    ).toEqual(["tokens"]);
  });

  const cases: [string, string, string][] = [
    [
      "an arbitrary value with a function in it",
      '<i class="w-[min(100%,10rem)]"></i>',
      '<i class="w-[min(100%,20rem)]"></i>',
    ],
    [
      "a grid track",
      '<i class="grid-cols-[minmax(0,1fr)_auto]"></i>',
      '<i class="grid-cols-[minmax(0,2fr)_auto]"></i>',
    ],
    [
      "a class on an ARIA state",
      script("const c = cn(x && 'pe-11 aria-invalid:pe-17');"),
      script("const c = cn(x && 'pe-11 aria-invalid:pe-14');"),
    ],
    [
      "a class after a comment with an apostrophe",
      "<i class={cn(\n// the pill's edge\n'p-2')}></i><b class=\"m-2\"></b>",
      "<i class={cn(\n// the pill's edge\n'p-2')}></i><b class=\"m-3\"></b>",
    ],
    [
      "a string inside a template inside a class",
      '<i class={`gap-1 ${on ? `p-${"2"} m-1` : "m-2"}`}></i>',
      '<i class={`gap-1 ${on ? `p-${"2"} m-1` : "m-3"}`}></i>',
    ],
    [
      "a default behind a type with braces and commas",
      script(
        "let { a = 1, size = 'md' }: { a?: number; size?: 'md' | 'sm' } & Omit<P, 'x'> = $props();",
      ),
      script(
        "let { a = 1, size = 'sm' }: { a?: number; size?: 'md' | 'sm' } & Omit<P, 'x'> = $props();",
      ),
    ],
    [
      "a number in a constant map",
      script("const SIZE = { sm: 1, md: 2 };"),
      script("const SIZE = { sm: 9, md: 2 };"),
    ],
    [
      "a constant in the markup",
      '{@const pad = wide ? "a" : "b"}<i class={pad}></i>',
      '{@const pad = wide ? "a" : "c"}<i class={pad}></i>',
    ],
    [
      "a default of a variant table",
      script('export const v = tv({ defaultVariants: { size: "md" } });'),
      script('export const v = tv({ defaultVariants: { size: "sm" } });'),
    ],
    [
      "a fallback and a number in a lower-case map",
      script('const s = size ?? "md"; const px = { a: 16 };'),
      script('const s = size ?? "md"; const px = { a: 18 };'),
    ],
    [
      "a number in a style text beside var()",
      script("const w = `--_own: calc(var(--_steps, 0rem) * (2 * ${n}ch))`;"),
      script("const w = `--_own: calc(var(--_steps, 0rem) * (3 * ${n}ch))`;"),
    ],
    [
      "a number inside a template",
      script("const t = `translate(${dx * 0.55}px)`;"),
      script("const t = `translate(${dx * 0.65}px)`;"),
    ],
    [
      "a name inside a template",
      script("const t = `${gap}px`;"),
      script("const t = `${pad}px`;"),
    ],
    [
      "a number between two templates with apostrophes",
      script("const a = `don't`; const h = 4; const b = `isn't`;"),
      script("const a = `don't`; const h = 5; const b = `isn't`;"),
    ],
    [
      "a fallback that is no string",
      script("const s = sticky ?? true;"),
      script("const s = sticky ?? false;"),
    ],
    [
      "a condition that picks a class",
      '<i class={cn(sticky && "p-2")}></i>',
      '<i class={cn(!sticky && "p-2")}></i>',
    ],
    [
      "two classes that change places in a condition",
      '<i class={a ? "p-2" : "p-4"}></i>',
      '<i class={a ? "p-4" : "p-2"}></i>',
    ],
    [
      "a class in a script with generics",
      '<script lang="ts" generics="T extends Record<string, unknown>">const c = "p-2";</script>',
      '<script lang="ts" generics="T extends Record<string, unknown>">const c = "p-3";</script>',
    ],
    [
      "a class after a handler with a quote in a pattern",
      '<i oninput={(e) => e.v.replace(/"/g, "")}></i><i class="m-2"></i>',
      '<i oninput={(e) => e.v.replace(/"/g, "")}></i><i class="m-3"></i>',
    ],
    [
      "a class after a closed block",
      '{#if a}<b></b>{/if}<i title="it\'s" class="m-2"></i>',
      '{#if a}<b></b>{/if}<i title="it\'s" class="m-3"></i>',
    ],
    [
      "a name handed to a component",
      '<Icon name="check" />',
      '<Icon name="cross" />',
    ],
    [
      "a glyph under the same name",
      script('import Glyph from "./A.svelte";'),
      script('import Glyph from "./B.svelte";'),
    ],
    [
      "a stylesheet a component starts to import",
      script("run();"),
      script('import "./card.css"; run();'),
    ],
  ];
  it.each(cases)("%s", (_, before, after) => {
    expect(changed(svelte, before, after)).toEqual(["card"]);
  });

  it("a file that joins or leaves a part that exists", () => {
    const css = `${UI}/field-group/form-rhythm.css`;
    expect(changed(css, null, ".x { gap: 1px }")).toEqual(["field-group"]);
    expect(changed(css, ".x { gap: 1px }", null)).toEqual(["field-group"]);
    const ts = `${UI}/card/pad.ts`;
    expect(changed(ts, 'export const PAD = "p-4";', null)).toEqual(["card"]);
    const token = "packages/tokens/src/lib/brand/tone.ts";
    expect(changed(token, null, 'export const a = "#fff";')).toEqual([
      "tokens",
    ]);
  });

  it("a new file that an older one takes its look from now", () => {
    const pad = {
      path: `${UI}/_shared/pad.ts`,
      before: null,
      after: 'export const PAD = "p-6";',
    };
    const card = (before: string, after: string, path = "card/Card.svelte") => [
      { path: `${UI}/${path}`, before, after },
      pad,
    ];
    const names = (files: Parameters<typeof lookChanges>[0]) =>
      lookChanges(files, all).map((c) => c.component);
    const from = (path: string, name = "PAD") =>
      script(`import { ${name} } from "${path}";`);
    const old = from("./pad.js");
    expect(names(card(old, from("../_shared/pad.js")))).toEqual(["_shared"]);
    expect(names(card(old, from("../_shared/pad.js", "SPACE as PAD")))).toEqual(
      ["_shared"],
    );
    const list = 'export { PAD } from "./a.js";';
    expect(
      names(card(list, list.replace("a.js", "pad.js"), "_shared/index.ts")),
    ).toEqual(["_shared"]);
    const star = 'export * from "./a.js";';
    expect(
      names(card(star, list.replace("a.js", "pad.js"), "_shared/index.ts")),
    ).toEqual(["_shared"]);
    // A name that is new here shows where it is used.
    expect(
      names(
        card("", `${from("../_shared/pad.js")}<p class={cn("m-1", PAD)}></p>`),
      ),
    ).toEqual(["card"]);
    const both = `${list}\nexport * from "./pad.js";`;
    expect(names(card(list, both, "_shared/index.ts"))).toEqual([]);
  });

  it("a new file whose use leaves no trace in the older one", () => {
    const added = (name: string, after: string) => ({
      path: `${UI}/card/${name}.ts`,
      before: null,
      after,
    });
    const paths = (before: string, after: string, ...more: object[]) =>
      lookChanges(
        [{ path: svelte, before, after }, ...(more as [])],
        all,
      ).flatMap((c) => c.files.map((f) => f.path.replace(/^.*\//, "")));
    const pad = added("pad", 'export const b = (x) => x ? "p-6" : "p-4";');
    const own = "const cls = $derived";
    expect(
      paths(
        script(`import { a } from "./a.js"; ${own}(a(size));`),
        script(`import { b } from "./pad.js"; ${own}(b(size));`),
        pad,
      ),
    ).toEqual(["pad.ts"]);
    expect(
      paths("<p>x</p>", `${script('import "./pad.js";')}<p>x</p>`, pad),
    ).toEqual(["pad.ts"]);
    const fade = 'import { fade } from "./pad.js";';
    expect(
      paths("<p>x</p>", `${script(fade)}<p {@attach fade()}>x</p>`, pad),
    ).toEqual(["pad.ts"]);
    // Through a second new file.
    expect(
      paths(
        script('import { b } from "./a.js"; run(b);'),
        script('import { b } from "./list.js"; run(b);'),
        added("list", 'export { b } from "./pad.js";'),
        pad,
      ),
    ).toEqual(["pad.ts"]);
    // Through a barrel that exists.
    for (const line of [
      'export { fade } from "./pad.js";',
      'export * from "./pad.js";',
    ])
      expect(
        paths(
          "<p>x</p>",
          `${script('import { fade } from "./index.js";')}<p {@attach fade()}>x</p>`,
          { path: `${UI}/card/index.ts`, before: "", after: line },
          pad,
        ),
      ).toEqual(["pad.ts"]);
    // A type draws nothing.
    expect(
      paths(
        script("run(1);"),
        script('import type { B } from "./pad.js"; run(1);'),
        pad,
      ),
    ).toEqual([]);
  });
});

describe("lookChanges stays quiet about", () => {
  const svelte = `${UI}/card/Card.svelte`;

  it("a new script file, and a list that names one more", () => {
    const own = `${UI}/_shared/hand-off.ts`;
    expect(changed(own, null, 'q("a[href], .p-2");')).toEqual([]);
    const list = "packages/svelte/src/lib/studio-looks.ts";
    const line = (name: string) =>
      `export * from "./components/ui/${name}/${name}-looks.js";\n`;
    const more = `${line("card")}export { a } from "./a-b.js";\nexport type { B } from "./b-c.js";\n`;
    expect(changed(list, line("card"), more)).toEqual([]);
    expect(
      changed(list, line("card"), `${line("card")}export const A = "p-2";`),
    ).toEqual(["studio-looks"]);
  });

  it("a part no app has yet", () => {
    expect(
      lookChanges(
        [{ path: svelte, before: null, after: '<div class="p-2"></div>' }],
        () => false,
      ),
    ).toEqual([]);
  });

  it("the order of classes and attributes", () => {
    expect(
      changed(
        svelte,
        '<i class="p-2 m-1" data-slot="a"></i>',
        '<i data-slot="a" class="m-1 p-2"></i>',
      ),
    ).toEqual([]);
  });

  it("types, and imports that draw nothing", () => {
    expect(
      changed(
        svelte,
        script(
          'import { a } from "./a.js";\ntype Size = "md" | "sm";\ninterface P { x: "a" }\nrun(1);',
        ),
        script(
          'import { a, b } from "./b.js";\ntype Size =\n  | "md"\n  | "xl"\ninterface P { x: "b" }\nrun(1);',
        ),
      ),
    ).toEqual([]);
  });

  it("a selector the script looks for", () => {
    const find = (what: string) =>
      script(`const a = () => el?.querySelector<HTMLElement>('${what}');`);
    expect(changed(svelte, find(".p-2"), find('.p-4, [role="tab"]'))).toEqual(
      [],
    );
    const style = (what: string) =>
      script(`el.querySelector('${what}')?.style.setProperty(name, v);`);
    expect(changed(svelte, style(".a-b"), style(".a-c"))).toEqual(["card"]);
    // The same words as a class still count.
    const add = (what: string) => script(`el.classList.add('${what}');`);
    expect(changed(svelte, add("p-2"), add("p-4"))).toEqual(["card"]);
  });

  it("comments, handlers, ARIA, logic and formatting", () => {
    expect(
      changed(
        svelte,
        '<!-- a --><button class="p-2" onclick={a} aria-label="x">x</button>',
        '<button\n  class="p-2"\n  onclick={() => b()}\n  aria-label={y}\n>x</button>',
      ),
    ).toEqual([]);
    expect(
      changed(
        svelte,
        "<script>const a = 1; // flex p-2\nrun(a);</script>",
        "<script>const a = 1;\nif (a) go(a);\nrun(a);</script>",
      ),
    ).toEqual([]);
  });
});

describe("markupFacts", () => {
  it("reads past a > inside an expression", () => {
    const facts = markupFacts('<B a={x > 1 ? "p-1" : "p-2"} b="c">text');
    expect(facts).toHaveLength(4);
    expect(facts[0]).toBe("<B>");
    expect(facts[3]).toBe("text text");
  });
});

describe("lookFacts", () => {
  it("reads all three parts of a component file", () => {
    const facts = lookFacts(
      `${UI}/x/X.svelte`,
      '<script>const c = "p-2 flex";</script><div class="gap-1"></div><style>.x { top: 0 }</style>',
    );
    expect(facts).toEqual(
      expect.arrayContaining(["p-2", "flex", "gap-1", "<div>", ".x { top: 0"]),
    );
  });
});
