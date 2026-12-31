// @vitest-environment node
/**
 * `aurora-context` on a small app: a value in a design document is what the
 * root computes, with its attributes and the app's brand, and a section is
 * asked for again when something it reads has changed.
 */
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { main, rootOf } from "../../packages/svelte/upgrade/context.mjs";
import {
  breakpoints,
  inParts,
  resolver,
  toSrgb,
} from "../../packages/svelte/upgrade/resolve.mjs";

const TOKENS = "packages/tokens/src/lib";
const sheet = (name: string) => readFileSync(`${TOKENS}/${name}`, "utf8");

/** `--x` on a root with `data-theme="a"`, `data-edges="quiet"` and `class="k"`. */
const x = (css: string | string[], dark = false, name = "--x") =>
  resolver({
    css: [css].flat(),
    root: {
      attributes: { "data-theme": "a", "data-edges": "quiet" },
      classes: ["k"],
    },
    dark,
  })(name);

describe("the cascade on the root", () => {
  it("puts later layers over earlier ones, and no layer over all", () => {
    const layers = "@layer one, two; @layer two { :root { --x: 2 } }";
    expect(x(`${layers} @layer one { :root.k { --x: 1 } }`)).toBe("2");
    expect(x(`:root { --x: 0 } ${layers}`)).toBe("0");
    expect(
      x(
        "@layer a.b, c, a.d; @layer c { :root { --x: c } } @layer a.d { :root { --x: d } }",
      ),
    ).toBe("c");
    expect(
      x("@layer a { :root { --x: own } @layer in { :root { --x: in } } }"),
    ).toBe("own");
  });

  it("turns the layers around for !important", () => {
    expect(
      x(
        "@layer one, two; @layer one { :root { --x: 1 !important } } @layer two { :root { --x: 2 !important } } :root { --x: 3 }",
      ),
    ).toBe("1");
  });

  it("weighs selectors, then takes the last", () => {
    expect(x(":root.k { --x: 1 } :root { --x: 2 }")).toBe("1");
    expect(x(":where(:root.k) { --x: 1 } html { --x: 2 }")).toBe("2");
    expect(x("html:is(.k, #none) { --x: 1 } :root.k { --x: 2 }")).toBe("1");
    expect(x([":root { --x: 1 }", ":root { --x: 2 }"])).toBe("2");
  });

  it.each([
    ['[data-theme="a"]', true],
    ["[data-theme=b]", false],
    ["[data-theme], .none", true],
    [":where([data-brand], [data-theme]):where(.k)", true],
    [":root:not(.k)", false],
    ["[data-edges]:where(:not([data-edges] *))", true],
    ["html [data-theme]", false],
    ["body", false],
    ["*", true],
    [":root::before", false],
    [":root:hover", false],
    [":root:has(.k)", false],
  ])("%s: %s", (selector, hit) => {
    expect(x(`${selector} { --x: 1 }`)).toBe(hit ? "1" : null);
  });

  it("reads nested rules", () => {
    expect(x(":root { --x: 1; &.k { --x: 2 } .k { --x: 3 } }")).toBe("2");
    expect(x("[data-theme] { &:where(.none) { --x: 1 } }")).toBeNull();
  });

  it("applies the media queries of a plain screen only", () => {
    const css = `:root { --x: plain }
      @media (prefers-color-scheme: dark) { :root { --x: dark } }
      @media (width >= 48rem) { :root { --x: wide } }
      @media (color-gamut: p3) { :root { --x: p3 } }
      @media print { :root { --x: paper } }`;
    expect(x(css)).toBe("plain");
    expect(x(css, true)).toBe("dark");
  });

  it.each([
    ["(min-width: 40rem)", 640, true],
    ["(min-width: 40rem)", 639, false],
    ["(max-width: 640px)", 640, true],
    ["(width < 40rem)", 640, false],
    ["(30rem <= width < 40rem)", 480, true],
    ["(30rem <= width < 40rem)", 640, false],
    ["screen and (width >= 40em)", 700, true],
    ["not all and (min-width: 40rem)", 390, true],
    ["(width >= 1rem) and (prefers-contrast: more)", 700, false],
    ["not all and (prefers-contrast: more)", 700, true],
    ["not all and (orientation: portrait)", 700, false],
    ["(prefers-reduced-motion: no-preference)", 390, true],
    ["(prefers-reduced-motion)", 390, false],
    ["(hover)", 390, true],
    ["(width < 10rem) or (hover)", 390, true],
    ["(width < 10rem) or (orientation: portrait)", 390, false],
    ["(width >= calc(1rem))", 700, false],
    ["(pointer: fine)", 390, true],
    ["(pointer: coarse)", 390, false],
  ])("%s at %s: %s", (query, width, hit) => {
    const css = [`@media ${query} { :root { --x: 1 } }`];
    const root = { attributes: {}, classes: [] };
    expect(resolver({ css, root, dark: false, width })("--x")).toBe(
      hit ? "1" : null,
    );
  });

  it("knows the widths at which something changes", () => {
    expect(
      breakpoints([
        "@layer a { @media (width >= 48rem) { :root { --x: 1 } } } @media (30rem <= width < 700px) { a { b: c } } @media print { a { b: c } }",
      ]),
    ).toEqual([480, 700, 768]);
  });

  it("counts @theme as the root, a default one below the others", () => {
    expect(
      x("@layer theme { @theme inline { --x: 1 } } @theme default { --x: 2 }"),
    ).toBe("1");
  });

  it("is not confused by comments, strings and globs", () => {
    expect(
      x(
        '@source "../**/*.x"; /* it\'s { */ :root { --x: "a;}/*b" } @source "**/y";',
      ),
    ).toBe('"a;}/*b"');
  });
});

describe("a rule that is not judged", () => {
  const of = (css: string) =>
    resolver({
      css: [css],
      root: { attributes: {}, classes: [] },
      dark: false,
    });

  it.each([
    ["@supports (color: red)", "@supports (color: red) { :root { --x: 2 } }"],
    ["@variant dark", ":root { @variant dark { --x: 2 } }"],
    [
      "@media (orientation: portrait)",
      "@media (orientation: portrait) { :root { --x: 2 } }",
    ],
    [
      "@media (width > 1px) or (orientation: portrait) and (hover)",
      "@media (width > 1px) or (orientation: portrait) and (hover) { :root { --x: 2 } }",
    ],
  ])("leaves a property it declares unknown: %s", (condition, rule) => {
    const read = of(`:root { --x: 1; --y: var(--x, 3) } ${rule}`);
    for (const name of ["--x", "--y"]) {
      expect(read(name)).toBeNull();
      expect(read.why(name)).toBe(condition);
    }
    expect(read.partial("--x")).toContain("2");
  });

  it("expands what it compares, so that a referenced value moves it", () => {
    const css = (y: number) =>
      `:root { --x: var(--y); --y: ${y}; --z: var(--y) }
      @supports (color: red) { :root { --x: 0; --z: var(--y) } }
      :root { --loop: var(--loop) } @supports (color: red) { :root { --loop: var(--loop) } }`;
    for (const name of ["--x", "--z"])
      expect(of(css(1)).partial(name)).not.toBe(of(css(2)).partial(name));
    expect(of(css(1)).partial("--loop")).toContain("var(--loop)");
  });

  it("never applies a container query to the root", () => {
    expect(
      of(":root { --x: 1 } @container (width > 1px) { :root { --x: 2 } }")(
        "--x",
      ),
    ).toBe("1");
  });

  it("gives a registered property its initial value, not the fallback", () => {
    const rule =
      '@property --x { syntax: "<color>"; inherits: false; initial-value: #000 }';
    expect(of(`${rule} :root { --y: var(--x, #fff) }`)("--y")).toBe("#000");
    expect(of(`${rule} :root { --x: var(--gone) }`)("--x")).toBe("#000");
  });

  it("takes theme tokens away with --*: initial", () => {
    const read = of(`@theme { --color-a: red; --font-a: x; --font-weight-a: 1 }
      @theme { --color-*: initial; --font-*: initial; --color-b: blue }`);
    expect(read("--color-a")).toBeNull();
    expect(read("--font-a")).toBeNull();
    expect(read("--font-weight-a")).toBe("1");
    expect(read("--color-b")).toBe("blue");
    expect(of("@theme { --a: 1 } @theme { --*: initial }")("--a")).toBeNull();
  });
});

describe("the value", () => {
  it("follows var() and its fallbacks", () => {
    expect(x(":root { --x: var(--y, 1px) }")).toBe("1px");
    expect(x(":root { --x: var(--y, var(--z)); --z: 2px }")).toBe("2px");
    expect(x(":root { --x: var(--y); --y: var(--x) }")).toBeNull();
    expect(x(":root { --x: var(--gone) }")).toBeNull();
    expect(x(":root { --x: calc(var(--y) * 2); --y: 1rem }")).toBe(
      "calc(1rem * 2)",
    );
  });

  it("chooses the side of light-dark()", () => {
    const css =
      ":root { --x: light-dark(rgb(1 2 3 / 0.5), var(--y)); --y: #fff }";
    expect(x(css)).toBe("rgb(1 2 3 / 0.5)");
    expect(x(css, true)).toBe("#fff");
  });

  it.each([
    ["in srgb, rgb(36 24 48 / 0.48) 20%, transparent", "rgb(36 24 48 / 0.096)"],
    ["in srgb, #181320 20%, transparent", "rgb(24 19 32 / 0.2)"],
    ["in oklch, oklch(0.5 0.1 20) 30%, transparent", "oklch(0.5 0.1 20 / 0.3)"],
    ["in srgb, transparent, #000 10%", "rgb(0 0 0 / 0.1)"],
    ["in srgb, #000, #fff", "rgb(127.5 127.5 127.5)"],
    ["in oklab, #000, #fff", "oklab(0.5 0 0)"],
    ["in oklab, #000 calc(50% * 0.5), #fff", "oklab(0.75 0 0)"],
    ["in srgb, #000 calc(var(--part) * 0.5), #fff", "rgb(204 204 204)"],
  ])("mixes %s", (inner, out) => {
    expect(x(`:root { --part: 40%; --x: color-mix(${inner}) }`)).toBe(out);
  });

  it("gives null for what it cannot compute, and never the fallback", () => {
    for (const inner of [
      "in hsl, #000, #fff",
      "in srgb, currentColor, #fff",
      "in srgb, #000 max(1%, 2%), #fff",
      "in srgb, #000 calc(1% + 2%), #fff",
    ])
      expect(x(`:root { --x: color-mix(${inner}) }`)).toBeNull();
    expect(
      x(":root { --x: var(--y, red); --y: color-mix(in hsl, #000, #fff) }"),
    ).toBeNull();
  });

  it("writes a colour as sRGB", () => {
    expect(toSrgb("oklch(0.52 0.13 250)")).toBe("#1f6cb0");
    expect(toSrgb("rgb(255 0 0 / 50%)")).toBe("rgb(255 0 0 / 0.5)");
    expect(toSrgb("1rem")).toBeNull();
  });
});

describe("the edge of a field, from the shipped tokens", () => {
  const css = [sheet("core.css"), sheet("brands/default.css")];
  const edge = (edges: string | null, dark: boolean) =>
    resolver({
      css,
      root: {
        attributes: {
          "data-theme": "aurora",
          ...(edges ? { "data-aurora-edges": edges } : {}),
        },
        classes: dark ? ["dark"] : [],
      },
      dark,
    });
  const alpha = (value: string | null) =>
    Number(/\/ ([\d.]+)\)$/.exec(value ?? "")?.[1]);

  it.each([
    [null, "--au-edges-rest"],
    ["quiet", "--au-edges-rest"],
  ])("takes its share of the strong edge (%s)", (edges, share) => {
    for (const dark of [false, true]) {
      const of = edge(edges, dark);
      expect(alpha(of("--au-field-edge"))).toBeCloseTo(
        (alpha(of("--au-field-edge-strong")) * parseFloat(of(share) ?? "")) /
          100,
        4,
      );
    }
  });

  it("is quieter where the root says so", () => {
    expect(alpha(edge("quiet", false)("--au-field-edge"))).toBeLessThan(
      alpha(edge(null, false)("--au-field-edge")),
    );
  });
});

describe("inParts", () => {
  const root = {
    attributes: { "data-aurora-brand": "a", "data-density": "" },
    classes: [],
  };
  const values = (css: string, of = root) =>
    Object.fromEntries(
      [...inParts([css], [of])].map(([n, set]) => [n, set.map((p) => p.value)]),
    );

  it("leaves out the root, other brands and what is no part at rest", () => {
    expect(
      values(`:root { --x: 1 } [data-aurora-brand="a"] { --x: 2 }
       [data-aurora-brand], [data-theme] { --x: 2 } [data-theme="a"] { --x: 2 }
       [data-aurora-brand="b"] { --x: 3 } [data-aurora-brand="b"] .y { --x: 4 }
       :where([data-aurora-brand]):where(:not([data-density] *)) { --x: 5 }
       @keyframes k { from { --x: 6 } }
       @layer l { .p { --x: 7; &:hover { --x: 8 } } .q { --x: 7 } }
       @utility u { --x: 9 }
       @scope (.card) { :scope { --x: 10 } }
       @container (width < 20rem) { .r { --y: 1 } }`),
    ).toEqual({
      "--x": ["7", "8", "7", "9", "10"],
      "--y": ["@container (width < 20rem) 1"],
    });
  });

  it("counts a rule for several brands or for the root and a part", () => {
    for (const selector of [
      ':is([data-aurora-brand="a"], [data-aurora-brand="b"]) .d',
      '.d:where([data-theme="b"] *, [data-theme="a"] *)',
      '.d:not(:is([data-aurora-brand="b"], :where(.x)))',
      ":root, .dense",
      '[data-aurora-brand="b"], .dense',
    ])
      expect(values(`${selector} { --x: 1 }`)).toEqual({ "--x": ["1"] });
    expect(
      values('[data-aurora-brand="a"], [data-theme="b"] { .d { --x: 1 } }'),
    ).toEqual({ "--x": ["1"] });
    // A root without a brand rules none out.
    expect(
      values('[data-theme="b"] .d { --x: 1 }', { attributes: {}, classes: [] }),
    ).toEqual({ "--x": ["1"] });
  });

  it("reads the same rule on more lines as the same", () => {
    const one = "@media (width < 40rem) { .a, .b { --x: rgb(0, 0, 0) } }";
    const two =
      "@media\n  (width < 40rem) {\n .a,.b {\n --x: rgb(0,0,0);\n }\n}";
    expect([...inParts([two], [root])]).toEqual([...inParts([one], [root])]);
  });
});

describe("the command", () => {
  let cwd = "";
  let lines: string[] = [];
  const put = (file: string, text: string) => {
    mkdirSync(dirname(join(cwd, file)), { recursive: true });
    writeFileSync(join(cwd, file), text);
  };
  const get = (file: string) => readFileSync(join(cwd, file), "utf8");
  const swap = (file: string, from: string, to: string) => {
    expect(get(file)).toContain(from);
    put(
      file,
      get(file).replace(from, () => to),
    );
  };
  const entries = [
    {
      slug: "knob",
      title: "A rounder button",
      version: "1.1.0",
      changes: [
        { components: ["button"], look: "changed", now: "It is round." },
      ],
    },
  ];
  const run = (...argv: string[]) => {
    lines = [];
    return main(argv, { cwd, entries, log: (l: string) => lines.push(l) });
  };
  const said = () => lines.join("\n");
  const release = (version: string) => {
    for (const name of ["svelte", "tokens"])
      put(
        `node_modules/@aurora/${name}/package.json`,
        JSON.stringify({ version, exports: { "./css": "./dist/index.css" } }),
      );
  };

  const DOC = `---
name: App
# generated:start tokens (a script writes it)
colors:
  ink: "#111111"
  field-edge: "rgb(0 0 0 / 0.1)"
  sun: "#ff0000"
  dark-ink: "#eeeeee"
typography:
  body:
    fontFamily: "Inter, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.45
rounded:
  control: "10px"
  full: "9999px"
spacing:
  "2": "8px"
  stack: "16px"
# generated:end tokens
---
<!-- describes: @aurora/svelte@1.0.0 @aurora/tokens@1.0.0 -->

## Colors

## Components
`;

  beforeEach(() => {
    cwd = mkdtempSync(join(tmpdir(), "aurora-context-"));
    release("1.0.0");
    put(
      "node_modules/@aurora/svelte/dist/components/ui/button/Button.svelte",
      "",
    );
    put(
      "node_modules/@aurora/svelte/dist/index.css",
      `@layer theme, tokens;
      @import "./edges.css" layer(tokens);
      @layer theme { @theme inline {
        --text-body: 0.8125rem; --text-body--line-height: 1.45; --spacing: 0.25rem;
      } }
      @layer tokens { :root {
        --ink: light-dark(#111111, #eeeeee); --strong: rgb(0 0 0 / 0.5);
        --sunset: linear-gradient(90deg, #ff0000, #0000ff 50%); --sky: var(--sunset);
        --font: "Inter", "Fallback", sans-serif;
        --radius-control: 10px; --space-stack: 1rem;
      } }`,
    );
    put(
      "node_modules/@aurora/svelte/dist/edges.css",
      `:root { --rest: 44%; }
      [data-edges="quiet"] { --rest: 20%; }
      :root { --field-edge: color-mix(in srgb, var(--strong) var(--rest), transparent); }`,
    );
    put(
      "src/app.css",
      '@import "@aurora/svelte/css";\n@import "./brand.css";\n',
    );
    put("src/brand.css", ":root { --own: 1; }\n");
    put(
      "src/app.html",
      '<!-- <html data-edges="no"> -->\n<html lang="en" data-edges="quiet">',
    );
    put("DESIGN.md", DOC);
    put(
      "design/design-context.json",
      `${JSON.stringify(
        {
          describes: ["@aurora/svelte", "@aurora/tokens"],
          blocks: {
            tokens: {
              file: "DESIGN.md",
              form: "frontmatter",
              colors: {
                from: "--<key>, computed sRGB; dark-<key> is the Dark value",
                own: { sun: { token: "--sky", stop: 1 } },
              },
              typography: { from: "--text-<role>", family: "--font" },
              rounded: { from: "--radius-<role>", full: "9999px" },
              spacing: {
                from: "--space-<role>, a bare number is a step of --spacing",
              },
              byHand: ["typography.*.fontWeight"],
            },
          },
          sections: {
            Colors: ["--ink", "--field-*", "data-edges", "src/app.html"],
            Components: ["button"],
          },
          reviewed: { Colors: "1.0.0", Components: "1.0.0" },
        },
        null,
        2,
      )}\n`,
    );
  });
  afterEach(() => rmSync(cwd, { recursive: true, force: true }));

  it("reads the root of the page shell", () => {
    expect(rootOf(`<html lang=de class="a  b" data-x='1' hidden>`)).toEqual({
      attributes: { lang: "de", "data-x": "1", hidden: "" },
      classes: ["a", "b"],
    });
  });

  it("finds a current document current, and writes nothing", () => {
    expect(run("check"), said()).toBe(0);
    expect(said()).toContain("some keys by hand in typography");
    expect(run("write")).toBe(0);
    expect(get("DESIGN.md")).toBe(DOC);
  });

  it("names a wrong value and its token, and puts it right", () => {
    swap("DESIGN.md", "/ 0.1)", "/ 0.48)");
    swap("DESIGN.md", '"13px"', '"14px"');
    swap("DESIGN.md", "svelte@1.0.0", "svelte@0.9.0");
    const wrong = get("DESIGN.md");
    expect(run("check")).toBe(1);
    expect(said()).toContain(
      "colors.field-edge (--field-edge): rgb(0 0 0 / 0.48) in the document, rgb(0 0 0 / 0.1) now",
    );
    expect(said()).toContain("typography.body.fontSize (--text-body)");
    expect(said()).toContain("describes:");
    expect(run("check", "--warn")).toBe(1);
    expect(get("DESIGN.md")).toBe(wrong);
    expect(run("write")).toBe(0);
    expect(get("DESIGN.md")).toBe(DOC);
  });

  it("lists a Dark value exactly where it differs", () => {
    put(
      "src/brand.css",
      ":root { --ink: #111111; --strong: light-dark(rgb(0 0 0 / 0.5), rgb(255 255 255 / 0.5)); }",
    );
    expect(run("write")).toBe(0);
    expect(get("DESIGN.md")).not.toContain("dark-ink");
    expect(get("DESIGN.md")).toContain(
      '  dark-field-edge: "rgb(255 255 255 / 0.1)"\ntypography:',
    );
    expect(run("check"), said()).toBe(0);
  });

  it("fails for a colour without a token and for a name nothing has", () => {
    swap("DESIGN.md", "  ink:", '  gone: "#222222"\n  ink:');
    swap("design/design-context.json", '"button"', '"knob"');
    swap("design/design-context.json", '"--ink"', '"--inc"');
    expect(run("check", "--warn")).toBe(1);
    expect(said()).toContain("colors.gone: --gone is not set");
    expect(said()).toContain("Components: knob does not exist");
    expect(said()).toContain("Colors: --inc does not exist");
  });

  interface Block {
    byHand: string[];
    colors: { own: Record<string, unknown> };
    spacing: Record<string, unknown>;
  }
  const remap = (change: (block: Block) => void) => {
    const map = JSON.parse(get("design/design-context.json"));
    change(map.blocks.tokens);
    put("design/design-context.json", JSON.stringify(map, null, 2));
  };

  it("fails for a key with neither a source nor a hand", () => {
    swap(
      "DESIGN.md",
      "  stack:",
      '  gutter-s: "1px"\n  gutter-l: "2px"\n  stack:',
    );
    remap((b) => (b.byHand = []));
    expect(run("check", "--warn")).toBe(1);
    expect(said()).toContain(
      "typography.body.fontWeight: the map names no source",
    );
    expect(said()).toContain("spacing.gutter-s: --space-gutter-s is not set");
    const before = get("DESIGN.md");
    expect(run("write")).toBe(1);
    expect(get("DESIGN.md")).toBe(before);

    remap((b) => (b.byHand = ["typography.*.fontWeight", "spacing.gutter-*"]));
    expect(run("check"), said()).toBe(0);
    remap((b) => b.byHand.push("spacing.gone-*", "typography.*"));
    expect(run("check")).toBe(1);
    expect(said()).toContain("spacing.gone-*: byHand names it");
    expect(said()).toContain("typography.*: byHand names it");
  });

  it("fails when a token behind a pattern is gone", () => {
    swap(
      "node_modules/@aurora/svelte/dist/index.css",
      "--space-stack: 1rem;",
      "",
    );
    swap(
      "node_modules/@aurora/svelte/dist/index.css",
      "--text-body--line-height: 1.45;",
      "",
    );
    expect(run("check")).toBe(1);
    expect(said()).toContain("spacing.stack: --space-stack is not set");
    expect(said()).toContain(
      "typography.body.lineHeight: --text-body--line-height is not set",
    );
  });

  it("follows a stop by its number, and fails for one that is not there", () => {
    put(
      "src/brand.css",
      ":root { --sunset: linear-gradient(#00ff00, #0000ff); }",
    );
    expect(run("write")).toBe(0);
    expect(get("DESIGN.md")).toContain('  sun: "#00ff00"');
    remap((b) => (b.colors.own.sun = { token: "--sky", stop: 3 }));
    expect(run("check")).toBe(1);
    expect(said()).toContain("colors.sun: --sky has no colour at stop 3");
    remap((b) => (b.colors.own.sun = "a stop of --sky"));
    expect(run("check")).toBe(1);
    expect(said()).toContain("is neither a token nor a value");
  });

  it("wants a width for a value that differs between a phone and a desktop", () => {
    put(
      "src/brand.css",
      "@media (width >= 40rem) { :root { --space-stack: 1.5rem; } }",
    );
    expect(run("check")).toBe(1);
    expect(said()).toContain(
      "spacing.stack: --space-stack is 16px at 390px and 24px at 640px: name a width",
    );
    remap((b) => (b.spacing.stack = { token: "--space-stack", width: 640 }));
    expect(run("write"), said()).toBe(0);
    expect(get("DESIGN.md")).toContain('  stack: "24px"');
    put(
      "src/brand.css",
      "@media (pointer: coarse) { :root { --spacing: 1rem } }",
    );
    expect(run("check")).toBe(1);
    expect(said()).toContain("spacing.2: --spacing is 8px under a mouse");
  });

  it("records what a section was read against", () => {
    expect(run("read", "Colors")).toBe(0);
    expect(JSON.parse(get("design/design-context.json")).reviewed).toEqual({
      Colors: {
        version: "1.0.0",
        hash: {
          "--ink": expect.any(String),
          "--field-*": expect.any(String),
          "data-edges": expect.any(String),
        },
        parts: {},
      },
      Components: "1.0.0",
    });
    expect(run("check"), said()).toBe(0);
  });

  it("names what changed under a heading, and is green once it is read", () => {
    run("read", "Colors");
    put("src/brand.css", ":root { --strong: rgb(0 0 0 / 0.6); }");
    run("write");
    expect(run("check")).toBe(1);
    expect(said()).toContain("Colors: read it again");
    expect(said()).toContain("--field-* has other values");
    expect(said()).not.toContain("--ink has other values");
    expect(run("check", "--warn")).toBe(0);
    expect(said()).toContain("Colors: read it again");
    expect(run("read", "Colors")).toBe(0);
    expect(run("check"), said()).toBe(0);
  });

  it("sees a value that changes on a wide screen only", () => {
    run("read", "Colors");
    put(
      "src/brand.css",
      "@media (width >= 64rem) { :root { --field-wide: 1px } }",
    );
    expect(run("check")).toBe(1);
    expect(said()).toContain("--field-* has other values");
  });

  it("sees a value that only a part of the page has", () => {
    const part = (value: string) =>
      put(
        "src/brand.css",
        `.menu { --field-gap: 14px } [data-slot="dialog"], .sheet { @media (width < 40rem) { --field-gap: ${value} } }`,
      );
    run("read", "Colors");
    part("10px");
    expect(run("check")).toBe(1);
    expect(said()).toContain(
      "--field-* is set in another way in a part of the page; now --field-gap: 14px; @media (width < 40rem) 10px",
    );
    run("read", "Colors");
    part("12px");
    expect(run("check")).toBe(1);
    run("read", "Colors");
    // Two parts trade their values.
    put(
      "src/brand.css",
      ".menu { --field-gap: 1px } .sheet { --field-gap: 2px }",
    );
    run("read", "Colors");
    put(
      "src/brand.css",
      ".menu { --field-gap: 2px } .sheet { --field-gap: 1px }",
    );
    expect(run("check")).toBe(1);
    run("read", "Colors");
    // The order of the rules is no change.
    put(
      "src/brand.css",
      ".sheet { --field-gap: 1px } .menu { --field-gap: 2px }",
    );
    expect(run("check"), said()).toBe(0);
    put("src/brand.css", "");
    expect(run("check")).toBe(1);
    // A record from before the parts were read is not asked for them.
    run("read", "Colors");
    const map = JSON.parse(get("design/design-context.json"));
    delete map.reviewed.Colors.parts;
    put("design/design-context.json", JSON.stringify(map, null, 2));
    part("10px");
    expect(run("check"), said()).toBe(0);
  });

  it("takes a pattern for the stylesheets, and says when it finds none", () => {
    put("src/parts/a.css", ".a { --field-gap: 1px }");
    const css = ["--css", "src/app.css", "--css", "src/parts/*.css"];
    run("read", "Colors", ...css);
    expect(run("check", ...css), said()).toBe(0);
    put("src/parts/b.css", ".b { --field-gap: 2px }");
    expect(run("check", ...css)).toBe(1);
    expect(run("check", "--css", "src/none/*.css")).toBe(2);
    expect(said()).toContain("no such file");
  });

  it("asks when a component looks different in a later version, unless the old look is kept", () => {
    run("read", "Colors");
    release("1.1.0");
    run("write");
    expect(run("check")).toBe(1);
    expect(said()).toContain("button looks different (knob.1): It is round.");
    expect(said()).not.toContain("Colors: read it again");
    put(
      ".aurora/looks.json",
      JSON.stringify({
        version: "1.1.0",
        looks: { "knob.1": { state: "kept" } },
      }),
    );
    expect(run("check"), said()).toBe(0);
    rmSync(join(cwd, ".aurora"), { recursive: true });
    run("read", "Components");
    expect(run("check"), said()).toBe(0);
  });

  it("asks after an upgrade when only the version was recorded", () => {
    release("1.1.0");
    run("write");
    run("check");
    expect(said()).toContain("read against 1.0.0, before values were recorded");
  });

  it("works on a map with a brand, without versions or a page shell", () => {
    const map = JSON.parse(get("design/design-context.json"));
    delete map.describes;
    delete map.reviewed;
    map.blocks.tokens.brand = "aurora";
    map.sections.Colors = ["--ink", "--field-*"];
    map.sections.Components = [];
    put("design/design-context.json", JSON.stringify(map, null, 2));
    rmSync(join(cwd, "src/app.html"));
    put(
      "src/brand.css",
      '[data-aurora-brand="aurora"] { --strong: rgb(0 0 0 / 0.25); }',
    );
    swap("DESIGN.md", "/ 0.1)", "/ 0.11)");
    expect(run("check"), said()).toBe(0);
    expect(run("read", "Colors")).toBe(0);
    const { reviewed } = JSON.parse(get("design/design-context.json"));
    expect(Object.keys(reviewed.Colors)).toEqual(["hash", "parts"]);
    expect(run("check"), said()).toBe(0);
  });

  interface Mapped {
    describes?: string[];
    block?: object;
    blocks: {
      tokens: { mode?: string; colours?: object; colors: { own: unknown } };
      [name: string]: object;
    };
    sections: Record<string, unknown>;
  }
  type Own = Record<string, unknown>;
  const edit = (change: (map: Mapped) => void) => {
    const map = JSON.parse(get("design/design-context.json"));
    change(map);
    put("design/design-context.json", JSON.stringify(map, null, 2));
  };

  it("computes each block with its own brand", () => {
    put(
      "src/brand.css",
      '[data-aurora-brand="one"] { --mark: #111111 } [data-aurora-brand="two"] { --mark: #222222 }',
    );
    const part = (name: string) =>
      `# generated:start ${name}\ncolors:\n  mark: "#000000"\n# generated:end ${name}\n`;
    put("DESIGN.md", part("a") + part("b"));
    edit((map) => {
      delete map.describes;
      map.sections = {};
      const block = (brand: string) => ({
        file: "DESIGN.md",
        form: "frontmatter",
        brand,
        colors: { mark: "--mark" },
      });
      map.blocks = { a: block("one"), b: block("two") };
    });
    expect(run("write"), said()).toBe(0);
    expect(get("DESIGN.md")).toBe(
      (part("a") + part("b"))
        .replace("#000000", "#111111")
        .replace("#000000", "#222222"),
    );
  });

  it("follows an @import of an unquoted url()", () => {
    put(
      "src/app.css",
      '@import "@aurora/svelte/css";\n@import url(./brand.css);\n',
    );
    put("src/brand.css", ":root { --space-stack: 2rem; }");
    expect(run("check")).toBe(1);
    expect(said()).toContain("16px in the document, 32px now");
  });

  it("names the condition it does not judge", () => {
    put(
      "src/brand.css",
      "@supports (gap: 1px) { :root { --space-stack: 2rem } }",
    );
    expect(run("check")).toBe(1);
    expect(said()).toContain(
      'spacing.stack: --space-stack depends on "@supports (gap: 1px)"',
    );
  });

  it.each([
    [(m: Mapped) => (m.blocks.tokens.mode = "Dark"), 'not "Dark"'],
    [(m: Mapped) => (m.block = {}), 'unknown key "block"'],
    [(m: Mapped) => (m.blocks.tokens.colours = {}), 'unknown key "colours"'],
    [(m: Mapped) => (m.sections.Colors = { reads: [] }), "not a list"],
    [
      (m: Mapped) => ((m.blocks.tokens.colors.own as Own).moon = "--ink"),
      "colors.moon: the map names a source, and the block has no such key",
    ],
    [
      (m: Mapped) => ((m.blocks.tokens.colors.own as Own).sun = "-sunset"),
      "one dash short",
    ],
    [(m: Mapped) => (m.blocks.tokens.colors.own = "--ink"), "is no group"],
    [(m: Mapped) => (m.blocks = {}), "generated:start tokens has no block"],
  ])("fails for a mistake in the map: %#", (change, message) => {
    edit(change);
    expect(run("check")).not.toBe(0);
    expect(said()).toContain(message);
  });

  it("fails for a brand the styles do not have", () => {
    expect(run("check", "--brand", "auroraa")).toBe(2);
    expect(said()).toContain('no brand "auroraa"');
    put(
      "node_modules/@aurora/tokens/dist/index.js",
      'export const DEFAULT_BRAND = "aurora";',
    );
    expect(run("check", "--brand", "aurora")).toBe(2);
    put("src/brand.css", ":where([data-aurora-brand]) { --own: 1 }");
    expect(run("check", "--brand", "aurora"), said()).toBe(0);
    expect(run("check", "--brand", "auroraa")).toBe(2);
  });

  it("names the lines of a block it does not understand", () => {
    const lines = ['  b c: "#123456"', '  - "#654321"', '  d:"#1"'];
    swap("DESIGN.md", "  ink:", `\n  # fine\n${lines.join("\n")}\n  ink:`);
    expect(run("check")).toBe(1);
    for (const line of lines)
      expect(said()).toContain(`line "${line.trim()}" is not understood`);
    expect(said()).not.toContain('line "# fine"');
  });

  it("compares the value of a line with a comment, and keeps the comment", () => {
    swap("DESIGN.md", '"#111111"', '"#111111" # by the pen');
    expect(run("check"), said()).toBe(0);
    swap("DESIGN.md", '"#111111"', '"#121212"');
    expect(run("write")).toBe(0);
    expect(get("DESIGN.md")).toContain('  ink: "#111111" # by the pen\n');
  });

  it("wants describes where components are read, outside the library's sources", () => {
    edit((map) => delete map.describes);
    expect(run("check")).toBe(1);
    expect(said()).toContain("Components: components are read");
    release("0.0.0");
    run("check");
    expect(said()).toContain("Components: components are read");
    expect(said()).not.toContain("Components: read it again");
    expect(run("check", "--warn"), said()).toBe(0);
  });

  it("fails when the document has no describes line", () => {
    swap(
      "DESIGN.md",
      "<!-- describes: @aurora/svelte@1.0.0 @aurora/tokens@1.0.0 -->",
      "",
    );
    expect(run("check")).toBe(1);
    expect(said()).toContain("the map has describes, and the document no");
  });

  it("leaves lists and block text under a byHand key alone", () => {
    const hand = [
      "  list:",
      "    - one",
      "    - name: two",
      "      more: x",
      "  flush:",
      "  - three",
      "  long: >",
      "    some text",
      "",
      "    # still text",
      "  kept: |-",
      "    key: value",
    ].join("\n");
    swap("DESIGN.md", "spacing:\n", `spacing:\n${hand}\n`);
    edit((map) => {
      (map.blocks.tokens as unknown as { byHand: string[] }).byHand.push(
        "spacing.list",
        "spacing.flush",
        "spacing.long",
        "spacing.kept",
      );
    });
    expect(run("check"), said()).toBe(0);
    const before = get("DESIGN.md");
    expect(run("write")).toBe(0);
    expect(get("DESIGN.md")).toBe(before);
  });

  it("does not understand a list or block text under another key", () => {
    swap(
      "DESIGN.md",
      "spacing:\n",
      "spacing:\n  list:\n    - one\n  long: >\n    some text\n",
    );
    expect(run("write")).toBe(1);
    expect(said()).toContain('line "- one" is not understood');
    expect(said()).toContain('line "some text" is not understood');
    expect(get("DESIGN.md")).toContain("  long: >\n    some text\n");
  });

  it.each([{}, { blocks: {}, sections: {} }])(
    "fails for a map with nothing in it: %o",
    (map) => {
      put("design/design-context.json", JSON.stringify(map));
      expect(run("check")).toBe(2);
      expect(said()).toContain("neither blocks nor sections");
    },
  );

  it("reads an unquoted # as YAML does: a comment, and no value", () => {
    swap("DESIGN.md", 'ink: "#111111"', "ink: #111111");
    expect(run("check")).toBe(1);
    expect(said()).toContain("colors.ink (--ink)");
    expect(run("write")).toBe(0);
    expect(get("DESIGN.md")).toBe(DOC);
  });

  it("says what it cannot use", () => {
    expect(run()).toBe(2);
    expect(run("read")).toBe(2);
    expect(run("read", "Colours")).toBe(2);
    put("src/app.css", '@import "./gone.css";');
    expect(run("check")).toBe(2);
    expect(said()).toContain("./gone.css: not found");
  });
});
