/**
 * The cascade-layer contract, read from the sources and from the CSS
 * Tailwind builds out of the kit's CSS entry. The contract itself is
 * packages/svelte/src/lib/styles/layers.ts; the rendered proof (a hostile consumer's base,
 * components and utilities against real kit components) is
 * apps/docs/tests/kit/hostile-consumer.spec.ts.
 *
 * What it holds:
 *
 *  1. Every rule in a kit stylesheet (the token, style, motion and component
 *     CSS, and every <style> block under ui/, charts/ and layout/) sits in one of the layers
 *     AURORA_RULE_LAYERS names, or inside an at-rule that is not a rule
 *     context (@keyframes, @utility, @theme ...). Unlayered kit CSS would
 *     beat every consumer utility; Tailwind's own `base` and `components`
 *     belong to the consumer.
 *  2. Every source that names a layer (a block or a bare statement) starts
 *     with AURORA_LAYER_ORDER and holds no second statement, so whichever
 *     kit file reaches the page first fixes the whole order.
 *  3. A rule in `aurora-states` selects a documented state hook, or sits in
 *     a reduced-motion or forced-colours query.
 *  4. The kit's CSS entry, compiled by Tailwind behind a consumer's
 *     `@import "tailwindcss"`, declares exactly the contract's order. The
 *     application's own stylesheet, and its refusal of tw-animate-css and
 *     shadcn-svelte's stylesheet, is kit-cascade-layers.app.test.ts.
 */
import { describe, expect, it } from "vitest";
import { existsSync, globSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parse, parseCss } from "svelte/compiler";
import {
  AURORA_LAYER_ORDER,
  AURORA_RULE_LAYERS,
  AURORA_STATE_HOOKS,
} from "../../packages/svelte/src/lib/styles/layers";
import { itApp } from "./helpers/scan-roots";
import { EXPECTED_LAYER_ORDER, compiledLayerOrder } from "./helpers/css-layers";

const REPO = resolve(__dirname, "..", "..");

/**
 * The kit's stylesheets: tokens, styles, the motion actions' CSS, and every
 * component the Handbuch documents (core, charts and the layout shells).
 * Product components (admin/, portal/, public/ ...) are the consumer side of
 * the contract and stay outside it.
 */
const KIT_GLOBS = [
  "src/app.css",
  "src/lib/themes/**/*.css",
  "packages/tokens/src/lib/**/*.css",
  "packages/svelte/src/lib/styles/**/*.css",
  "packages/svelte/src/lib/motion/**/*.css",
  "packages/svelte/src/lib/components/ui/**/*.{css,svelte}",
  "src/lib/components/charts/**/*.{css,svelte}",
  "src/lib/components/layout/**/*.svelte",
];
/** Handbuch and specimen files: docs-site CSS, never shipped to a consumer. */
const NOT_KIT = /\.(stories|showcase|demo)\.(svelte|css)$/;

/**
 * Named exceptions: kit files that stay unlayered, each with the reason and
 * what would remove it. The list only shrinks.
 */
const KNOWN_EXCEPTIONS: Record<string, string> = {
  // Permanent while svelte-sonner injects its stylesheet unlayered: every
  // rule here overrides it, and a layered rule can never beat unlayered CSS.
  "packages/svelte/src/lib/components/ui/toast/Toaster.svelte":
    "overrides svelte-sonner's own unlayered stylesheet; layered when svelte-sonner layers it",
};
/** The exceptions this tree holds: an application's own files are named here too. */
const EXCEPTIONS: Record<string, string> = Object.fromEntries(
  Object.entries(KNOWN_EXCEPTIONS).filter(([file]) =>
    existsSync(join(REPO, file)),
  ),
);

/**
 * The kit files allowed a rule in `utilities`: app.css's own utility
 * classes, and the compositions, where a component restyles a child kit
 * component it hosts and so has to beat the child's utilities. The list only
 * grows with a reason.
 */
const UTILITY_FILES: Record<string, string> = {
  "src/app.css":
    "the application's own utility classes (safe-area insets, its sheet and row helpers, confetti); read only in the application tree",
  "packages/svelte/src/lib/components/ui/callout/Callout.svelte":
    "composition: the actions row restyles the Buttons it hosts",
  "packages/svelte/src/lib/components/ui/banner/Banner.svelte":
    "composition: the act is a Button drawn as a text act, and the cross takes the band's ink, over their own utilities",
  "packages/svelte/src/lib/components/ui/card/Card.svelte":
    "composition: a ledger list inside a card without an inset drops its own surface utilities, no frame in a frame; a borderless Button in the head is aligned by its words, over its padding utilities",
  "packages/svelte/src/lib/components/ui/_shared/list-forms.css":
    "composition: a list head shows the carrier of its own form, over the window class on the snippet's child",
  "packages/svelte/src/lib/components/ui/smart-field/smart-field.css":
    "a size variant (pair, hero) over the shell's own base height and text utilities",
  "packages/svelte/src/lib/components/ui/money-field/MoneyField.svelte":
    "the hero's and the leading currency's gap, padding and ground over the shell's own utilities",
  "src/lib/components/charts/stat-tiles/StatTile.svelte":
    "the value's tile-relative size over its own text-figure-s utility",
  "packages/svelte/src/lib/components/ui/facts-table/FactsTable.svelte":
    "composition: an IBAN on the ruler drops the text-id weight",
  "src/lib/components/layout/MemberShell.svelte":
    "offline, the phone header stays sticky over the shell's own max-md:static",
  "packages/svelte/src/lib/components/ui/date-field/SmartDateField.svelte":
    "composition: the hero figure's ground and insets over the shell's own bg-card and px, the calendar trigger's width and margins over its own utilities",
  "packages/svelte/src/lib/components/ui/iban-field/IbanField.svelte":
    "the wrapped IBAN's two-row height over the shell's own h-11; the ABC key's 44 px box over hit-area's own ::after",
  "packages/svelte/src/lib/components/ui/time-field/TimeField.svelte":
    "in a narrow row the shell's insets give way and the clock's key reaches over the text, over their own utilities",
  "packages/svelte/src/lib/components/ui/hero-field/HeroPair.svelte":
    "composition: the date figure and both placeholders take the Betrag's size over the fields' own sizes",
};

/** At-rules whose children are not cascade rules of the kit's own. */
const NOT_A_RULE_CONTEXT = new Set([
  "keyframes",
  "utility",
  "theme",
  "custom-variant",
  "font-face",
  "property",
  "view-transition",
]);

type Node = {
  type: string;
  name?: string;
  prelude?: unknown;
  start: number;
  end: number;
  block?: { start: number; children: Node[] } | null;
};
type Ctx = { name: string; prelude: string };
type Found = { ctx: Ctx[]; selector: string; node: Node };

function preludeText(src: string, n: Node): string {
  if (typeof n.prelude === "string") return n.prelude.trim();
  const end = n.block ? n.block.start : n.end;
  return src
    .slice(n.start, end)
    .replace(/^@[\w-]+/, "")
    .replace(/;$/, "")
    .trim();
}

function walk(
  src: string,
  nodes: Node[],
  ctx: Ctx[],
  selectors: string[],
  out: Found[],
) {
  for (const n of nodes) {
    if (n.type === "Rule" && n.block) {
      const selector = src.slice(n.start, n.block.start).trim();
      out.push({ ctx, selector: [...selectors, selector].join(" "), node: n });
      walk(src, n.block.children, ctx, [...selectors, selector], out);
    } else if (n.type === "Atrule" && n.block) {
      walk(
        src,
        n.block.children,
        [...ctx, { name: n.name!, prelude: preludeText(src, n) }],
        selectors,
        out,
      );
    }
  }
}

type Sheet = { file: string; src: string; nodes: Node[] };

function sheets(): Sheet[] {
  const files = KIT_GLOBS.flatMap((g) => globSync(g, { cwd: REPO }))
    .filter((f) => !NOT_KIT.test(f))
    .sort();
  const out: Sheet[] = [];
  for (const file of files) {
    const text = readFileSync(join(REPO, file), "utf8");
    if (file.endsWith(".svelte")) {
      const css = (
        parse(text, { modern: true }) as unknown as {
          css: { content: { start: number; end: number } } | null;
        }
      ).css;
      if (!css) continue;
      const src = text.slice(css.content.start, css.content.end);
      out.push({
        file,
        src,
        nodes: (parseCss(src) as unknown as { children: Node[] }).children,
      });
    } else {
      out.push({
        file,
        src: text,
        nodes: (parseCss(text) as unknown as { children: Node[] }).children,
      });
    }
  }
  return out;
}

const ALL = sheets();
const RULE_LAYERS = new Set<string>(AURORA_RULE_LAYERS);

function layerOf(ctx: Ctx[]): string | null {
  const layers = ctx.filter((c) => c.name === "layer");
  return layers.length ? layers.map((c) => c.prelude).join(".") : null;
}

/** Every `@layer` at-rule in a sheet, nested ones included. */
function layerRules(nodes: Node[], out: Node[] = []): Node[] {
  for (const n of nodes) {
    if (n.type === "Atrule" && n.name === "layer") out.push(n);
    if (n.block) layerRules(n.block.children, out);
  }
  return out;
}

/** The top-level parts of a selector list: commas inside `:is(…)` and friends stay. */
function selectorList(selector: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < selector.length; i++) {
    const c = selector[i];
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (c === "," && depth === 0) {
      parts.push(selector.slice(from, i));
      from = i + 1;
    }
  }
  parts.push(selector.slice(from));
  return parts.map((p) => p.trim()).filter(Boolean);
}

/** The selector with every `:not(…)` cut out, nested parentheses included. */
function withoutNegations(selector: string): string {
  let out = "";
  for (let i = 0; i < selector.length; i++) {
    if (!selector.startsWith(":not(", i)) {
      out += selector[i];
      continue;
    }
    let depth = 0;
    for (i += ":not".length; i < selector.length; i++) {
      if (selector[i] === "(") depth++;
      else if (selector[i] === ")" && --depth === 0) break;
    }
  }
  return out;
}

/**
 * A rule selects a state hook when every selector of its list names one
 * outside a `:not(…)`: `.x:not(:disabled)` styles the enabled control, which
 * is no state and must not outrank the consumer's utilities.
 */
function selectsStateHook(selector: string): boolean {
  return selectorList(selector).every((part) =>
    AURORA_STATE_HOOKS.some((hook) => withoutNegations(part).includes(hook)),
  );
}

/**
 * A sheet that names any layer (a block or a bare statement) opens with
 * AURORA_LAYER_ORDER, before any other rule, and holds no second statement:
 * a later statement can still append a new layer after `aurora-states`.
 */
function orderStatementProblems(s: Sheet): string[] {
  const layers = layerRules(s.nodes);
  if (!layers.length) return [];
  const problems: string[] = [];
  const first = s.nodes.find((n) => n.type === "Atrule" || n.type === "Rule");
  const text = first
    ? s.src.slice(first.start, first.end).replace(/\s+/g, " ").trim()
    : "";
  if (text !== AURORA_LAYER_ORDER)
    problems.push(`${s.file}: opens with ${text.slice(0, 120)}`);
  for (const n of layers) {
    if (n.block || n === first) continue;
    problems.push(
      `${s.file}: a second order statement › ${s.src.slice(n.start, n.end).replace(/\s+/g, " ").slice(0, 120)}`,
    );
  }
  return problems;
}

describe("kit stylesheets keep the cascade-layer contract", () => {
  it("reads the kit's stylesheets (a glob that stopped matching would pass empty)", () => {
    const files = ALL.map((s) => s.file);
    expect(files).toContain("packages/tokens/src/lib/aurora.css");
    expect(files).toContain(
      "packages/svelte/src/lib/components/ui/button/button.css",
    );
    expect(files).toContain("packages/svelte/src/lib/motion/flash.css");
    expect(files).toContain("packages/svelte/src/lib/motion/refuse.css");
    expect(files.filter((f) => f.endsWith(".svelte")).length).toBeGreaterThan(
      20,
    );
  });

  itApp("reads the application's stylesheet and layout shells too", () => {
    const files = ALL.map((s) => s.file);
    expect(files).toContain("src/app.css");
    expect(files).toContain("src/lib/components/layout/ErrorScreen.svelte");
    expect(files).toContain("src/lib/components/layout/MemberShell.svelte");
  });

  it("puts every kit rule in an Aurora layer (or `utilities` for a kit utility)", () => {
    const unlayered: string[] = [];
    for (const s of ALL) {
      if (EXCEPTIONS[s.file]) continue;
      const found: Found[] = [];
      walk(s.src, s.nodes, [], [], found);
      for (const f of found) {
        if (f.ctx.some((c) => NOT_A_RULE_CONTEXT.has(c.name))) continue;
        const layer = layerOf(f.ctx);
        if (layer === "utilities" && !UTILITY_FILES[s.file]) {
          unlayered.push(
            `${s.file}: utilities without a reason in UTILITY_FILES › ${f.selector.replace(/\s+/g, " ").slice(0, 90)}`,
          );
          continue;
        }
        if (layer !== null && RULE_LAYERS.has(layer)) continue;
        unlayered.push(
          `${s.file}: ${layer ?? "unlayered"} › ${f.selector.replace(/\s+/g, " ").slice(0, 90)}`,
        );
      }
    }
    expect(unlayered).toEqual([]);
  });

  it("starts every layered source with the contract's order statement", () => {
    const wrong = ALL.filter((s) => !EXCEPTIONS[s.file]).flatMap(
      orderStatementProblems,
    );
    expect(wrong).toEqual([]);
  });

  it("the order check also refuses a file with only a stray statement, or a second one", () => {
    const sheet = (src: string): Sheet => ({
      file: "fixture.css",
      src,
      nodes: (parseCss(src) as unknown as { children: Node[] }).children,
    });
    // A file with no layer block that still names an order (flash.css and
    // refuse.css did: Tailwind's four layers, which put `aurora` after
    // `utilities` when the file reached the page first).
    expect(
      orderStatementProblems(
        sheet("@layer theme, base, components, utilities;\n.a { color: red; }"),
      ),
    ).toHaveLength(1);
    expect(
      orderStatementProblems(
        sheet(`${AURORA_LAYER_ORDER}\n.a { color: red; }`),
      ),
    ).toEqual([]);
    // The statement after a rule, and a second statement later on.
    expect(
      orderStatementProblems(
        sheet(
          `.a { color: red; }\n${AURORA_LAYER_ORDER}\n@layer aurora.components { .b { color: red; } }`,
        ),
      ),
    ).toEqual([
      "fixture.css: opens with .a { color: red; }",
      `fixture.css: a second order statement › ${AURORA_LAYER_ORDER}`,
    ]);
    expect(
      orderStatementProblems(
        sheet(
          `${AURORA_LAYER_ORDER}\n@layer aurora.components { .b { color: red; } }\n@layer extra;`,
        ),
      ),
    ).toHaveLength(1);
    // A statement nested in an at-rule counts too.
    expect(
      orderStatementProblems(
        sheet(`${AURORA_LAYER_ORDER}\n@media print { @layer extra; }`),
      ),
    ).toHaveLength(1);
    // No layer at all: nothing to fix.
    expect(orderStatementProblems(sheet(".a { color: red; }"))).toEqual([]);
  });

  it("lets an aurora-states rule select only a documented state or a user preference", () => {
    const stray: string[] = [];
    for (const s of ALL) {
      const found: Found[] = [];
      walk(s.src, s.nodes, [], [], found);
      for (const f of found) {
        if (layerOf(f.ctx) !== "aurora-states") continue;
        const preference = f.ctx.some(
          (c) =>
            c.name === "media" &&
            /prefers-reduced-motion:\s*reduce|forced-colors:\s*active/.test(
              c.prelude,
            ),
        );
        if (preference) continue;
        if (selectsStateHook(f.selector)) continue;
        stray.push(
          `${s.file}: ${f.selector.replace(/\s+/g, " ").slice(0, 90)}`,
        );
      }
    }
    expect(stray).toEqual([]);
  });

  it("the state check counts a hook only where it is selected, never where it is negated", () => {
    expect(selectsStateHook(".btn:disabled")).toBe(true);
    expect(selectsStateHook(".field[aria-invalid='true'] .edge")).toBe(true);
    expect(selectsStateHook(".row:has(:disabled)")).toBe(true);
    // Negated only: styles the enabled control, which is no state.
    expect(selectsStateHook(".x:not(:disabled)")).toBe(false);
    expect(selectsStateHook(".x:not(:is([aria-busy], :disabled))")).toBe(false);
    // Negated and selected: still a state rule.
    expect(selectsStateHook(".x[data-done]:not(:disabled)")).toBe(true);
    // A list holds only if every selector in it is a state.
    expect(selectsStateHook(".x:disabled, .y")).toBe(false);
    expect(selectsStateHook(".x:disabled, .y[aria-disabled='true']")).toBe(
      true,
    );
    expect(selectsStateHook(":is(.x, .y):disabled")).toBe(true);
  });

  it("keeps the exceptions list honest: every entry names a kit file that is still unlayered", () => {
    const layeredOnly: string[] = [];
    for (const file of Object.keys(EXCEPTIONS)) {
      const sheet = ALL.find((s) => s.file === file);
      expect(sheet, file).toBeDefined();
      const found: Found[] = [];
      walk(sheet!.src, sheet!.nodes, [], [], found);
      const unlayered = found.filter(
        (f) =>
          !f.ctx.some((c) => NOT_A_RULE_CONTEXT.has(c.name)) &&
          layerOf(f.ctx) === null,
      );
      // A file whose rules all sit in layers needs no exception.
      if (!unlayered.length) layeredOnly.push(file);
    }
    expect(layeredOnly).toEqual([]);
  });

  it("keeps the utilities list honest: every entry names a kit file that still has a rule in `utilities`", () => {
    const stale: string[] = [];
    for (const file of Object.keys(UTILITY_FILES).filter((f) =>
      existsSync(join(REPO, f)),
    )) {
      const sheet = ALL.find((s) => s.file === file);
      expect(sheet, file).toBeDefined();
      const found: Found[] = [];
      walk(sheet!.src, sheet!.nodes, [], [], found);
      const utilities = found.filter(
        (f) =>
          !f.ctx.some((c) => NOT_A_RULE_CONTEXT.has(c.name)) &&
          layerOf(f.ctx) === "utilities",
      );
      // A file with no rule left in `utilities` needs no entry.
      if (!utilities.length) stale.push(file);
    }
    expect(stale).toEqual([]);
  });
});

describe("the compiled kit CSS declares the contract's order (point 4)", () => {
  it("a consumer's stylesheet that imports the entry first and Tailwind second gets AURORA_LAYERS order", async () => {
    // What the entry's own header tells a consumer to write: the kit's CSS
    // before `@import "tailwindcss"`, so its first line fixes every layer.
    const entry = join(REPO, "packages/svelte/src/lib/styles/index.css");
    const consumer = `@import ${JSON.stringify(entry)};\n@import "tailwindcss";\n`;
    expect(
      await compiledLayerOrder(consumer, join(REPO, "consumer.css")),
    ).toEqual(EXPECTED_LAYER_ORDER);
  });

  it("the order check can fail: Tailwind imported first puts the kit's layers behind utilities", async () => {
    const entry = join(REPO, "packages/svelte/src/lib/styles/index.css");
    const consumer = `@import "tailwindcss";\n@import ${JSON.stringify(entry)};\n`;
    expect(
      await compiledLayerOrder(consumer, join(REPO, "consumer.css")),
    ).not.toEqual(EXPECTED_LAYER_ORDER);
  });
});
