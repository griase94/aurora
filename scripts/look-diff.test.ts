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
    expect(cssFacts(".a { background: url(data:image/png;base64,AA) }")).toEqual(
      [".a { background: url(data:image/png;base64,AA)"],
    );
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

  const script = (code: string) => `<script lang="ts">${code}</script>`;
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
  });
});

describe("lookChanges stays quiet about", () => {
  const svelte = `${UI}/card/Card.svelte`;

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
        '<script>const a = 1;\nif (a) say("not a class: block");</script>',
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
