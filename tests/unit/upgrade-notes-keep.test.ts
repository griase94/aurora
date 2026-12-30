// @vitest-environment node
/**
 * A look an app keeps has to win over the part's own style. The recipe and the
 * part write into one layer, and a part's stylesheet can load after the app's:
 * where both selectors are equally strong the later one wins, and the kept look
 * is gone without a word. So no recipe is as strong as a rule of the part that
 * sets the same property on the same element, the class Svelte adds counted in.
 * A rule of the part that is stronger is left alone: a state should win.
 * An element without such a name is compared by the attributes with a value it
 * has; one that only a tag names is not compared.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseCss } from "svelte/compiler";
import { describe, expect, it } from "vitest";
import { NOTES_DIR, readFragments } from "../../scripts/upgrade-notes.mjs";

const PARTS = resolve("packages/svelte/src/lib/components");

type Node = { type: string; name?: string; [key: string]: unknown };
type Strength = [number, number, number];
type One = {
  text: string;
  strength: Strength;
  /** The same without the class Svelte adds. */
  written: Strength;
  /** What the selector's last element is called: its class or slot. */
  on: Set<string>;
  /** `::before`, and everything else that is not the element itself. */
  pseudo: string;
};
type Rule = { file: string; one: One; prop: string; value: string };

const kids = (n: unknown, key: string) =>
  ((n as Node | null)?.[key] as Node[] | undefined) ?? [];
const sum = (all: Strength[]) =>
  all.reduce<Strength>(
    (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    [0, 0, 0],
  );
const order = (a: Strength, b: Strength) =>
  a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

const partsOf = (complex: Node) =>
  kids(complex, "children").map((r) => kids(r, "selectors"));
const listOf = (pseudo: Node) => kids(pseudo["args"], "children");

function strength(part: Node): Strength {
  if (part.type === "IdSelector") return [1, 0, 0];
  if (part.type === "ClassSelector" || part.type === "AttributeSelector")
    return [0, 1, 0];
  if (part.type === "TypeSelector") return [0, 0, part.name === "*" ? 0 : 1];
  if (part.type === "PseudoElementSelector") return [0, 0, 1];
  if (part.type !== "PseudoClassSelector" || part.name === "where")
    return [0, 0, 0];
  if (!["is", "not", "has", "global"].includes(part.name ?? ""))
    return [0, 1, 0];
  return (
    listOf(part)
      .map((c) => sum(partsOf(c).flat().map(strength)))
      .sort(order)
      .at(-1) ?? [0, 0, 0]
  );
}

function names(parts: Node[]): string[] {
  return parts.flatMap((p) => {
    // A part may carry its slot's name as a class as well (`app-shell-lead`), for
    // the rules behind a `:has()`: the same element by either name.
    if (p.type === "ClassSelector")
      return [`.${p.name}`, `[data-slot=${p.name}]`];
    if (p.type === "AttributeSelector")
      return [`[${p.name}${p["value"] ? `=${String(p["value"])}` : ""}]`];
    if (
      p.type === "PseudoClassSelector" &&
      ["is", "where", "global"].includes(p.name ?? "")
    )
      return listOf(p).flatMap((c) => names(partsOf(c).at(-1) ?? []));
    return [];
  });
}

/** The names that say which element it is, not which state it is in. */
const NAMED = /^\[(?:data-(?:slot|testid)=|role=|data-overlay-surface\])|^\./;
/** Those, or else the attributes that carry a value (`data-aurora-form-rhythm`). */
function called(all: string[]) {
  const named = all.filter((n) => NAMED.test(n));
  return named.length ? named : all.filter((n) => n.includes("="));
}

/**
 * Ties that decide nothing, or that are open: the look, a word of the selector
 * of the part's rule, why.
 */
const KNOWN: [look: string, rule: string, why: string][] = [
  ["form-rhythm.1", "[data-room-below]", "the recipe leaves this line out"],
  ["frame-structure.3", "topbar-row", "the link in the bar, not in the panel"],
  ["frame-structure.3", '="rail"', "the recipe leaves the rail out"],
  [
    "frame-structure.13",
    ":not([data-measured]",
    "only before the frame has measured itself",
  ],
  ["heading-rank.3", ":not([data-s='alert']", "every state but the error"],
  [
    "nav-subitem-height.1",
    '[data-subitem-height="row"]',
    "never the same height",
  ],
  [
    "nav-subitem-height.1",
    '[data-subitem-height="custom"]',
    "never the same height",
  ],
  ["overlay-edges.1", ":not([data-presentation", "never the same dialog"],
  ["overlay-edges.2", "data-short", "translate and margin place it there"],
  ["overlay-motion.3", "data-overlay-frame", "the Handbook's still frame"],
  [
    "plain-fields.1",
    '[data-size="hero"]',
    "its next recipe sets the hero size",
  ],
  // Open: which of the two should win there takes a look at the page.
  ["frame-structure.2", "brand-mark", "the home link without a mark"],
  ["frame-structure.2", "app-shell-scope", "the bar with a scope"],
  ["frame-structure.2", '="rail"', "the home link of a rail"],
  ["frame-structure.2", "app-shell-command", "the search in a wide bar"],
  ["frame-structure.12", '[data-nav-mark="bar"]', "the mark drawn as a bar"],
  ["frame-structure.12", '[data-layout="rail"]', "a rail"],
];

/** @param scoped whether the rule stands in a component's own style block */
function rulesOf(css: string, file: string, scoped = false): Rule[] {
  const out: Rule[] = [];
  const text = (n: Node) =>
    css.slice(n["start"] as number, n["end"] as number).replace(/\s+/g, " ");
  const walk = (nodes: Node[]) => {
    for (const node of nodes) {
      const inner = kids(node["block"], "children");
      if (node.type !== "Rule") {
        if (!/keyframes/.test(node.name ?? "")) walk(inner);
        continue;
      }
      for (const complex of kids(node["prelude"], "children")) {
        const parts = partsOf(complex);
        // Svelte puts its class on every rule that is not `:global` throughout.
        const own =
          scoped &&
          parts.some(
            (p) =>
              !(p[0]?.type === "PseudoClassSelector" && p[0].name === "global"),
          );
        const last = parts.at(-1) ?? [];
        const written = sum(parts.flat().map(strength));
        const one: One = {
          text: text(complex),
          strength: sum([written, [0, own ? 1 : 0, 0]]),
          written,
          on: new Set(called(names(last))),
          pseudo: last
            .filter((p) => p.type === "PseudoElementSelector")
            .map((p) => p.name)
            .join(),
        };
        for (const d of inner)
          if (d.type === "Declaration")
            out.push({
              file,
              one,
              prop: d["property"] as string,
              value: String(d["value"]).replace(/\s+/g, " ").trim(),
            });
      }
      walk(inner);
    }
  };
  walk(parseCss(css).children as unknown as Node[]);
  return out;
}

const own: Rule[] = readdirSync(PARTS, { recursive: true, encoding: "utf8" })
  .filter((f) => /\.(css|svelte)$/.test(f) && !/\.stories\./.test(f))
  .flatMap((f) => {
    const text = readFileSync(join(PARTS, f), "utf8");
    return f.endsWith(".css")
      ? rulesOf(text, f)
      : [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].flatMap((m) =>
          rulesOf(m[1]!, f, true),
        );
  });

/** Whether a declaration of `by` also sets `prop`: a shorthand sets its parts. */
const sets = (prop: string, by: string) =>
  prop === by ||
  (!by.startsWith("--") &&
    prop.startsWith(`${by}-`) &&
    !(by === "border" && /^border-(?:.+-)?radius$/.test(prop)));

/** The declarations of a recipe that a rule of the part is as strong as. */
const ties = (css: string, parts = own) =>
  rulesOf(css, "").flatMap(({ one, prop, value }) =>
    parts
      .filter(
        (rule) =>
          sets(prop, rule.prop) &&
          rule.value !== value &&
          rule.one.pseudo === one.pseudo &&
          [...rule.one.on].some((n) => one.on.has(n)) &&
          // A selector copied out of a component's style block always loses.
          [rule.one.strength, rule.one.written].some(
            (s) => order(s, one.strength) === 0,
          ),
      )
      .map(
        (rule) =>
          `${one.text} { ${prop} } is as strong as ${rule.one.text} in ${rule.file}`,
      ),
  );

describe("the recipe that keeps a look", () => {
  it("reads how strong a rule is", () => {
    const part = rulesOf(
      `.a { color: red } .a:not(:where(.b, #c)) { margin: 0 } @media print { :is(.a, .d) .a { animation: x 1s } }`,
      "part.css",
    );
    const said = (css: string) => ties(css, part).length;
    expect(said(".a { color: blue }")).toBe(1);
    expect(said(".a { color: red }")).toBe(0);
    expect(said(".a.a { color: blue }")).toBe(0);
    expect(said(".a { margin-top: 1px }")).toBe(1);
    expect(said(".d .a { animation-duration: 2s }")).toBe(1);
    expect(said(".a::before { color: blue }")).toBe(0);
    const named = rulesOf('[data-pitch="x"] { gap: 0 }', "part.css");
    expect(ties('[data-pitch="x"] { gap: 1px }', named)).toHaveLength(1);
    expect(ties('[data-pitch="y"] { gap: 1px }', named)).toHaveLength(0);
    // Svelte adds a class to a component's own rules.
    const scoped = rulesOf(
      ".a { color: red } :global(.a) { margin: 0 }",
      "A",
      true,
    );
    expect(ties(".a.a { color: blue }", scoped)).toHaveLength(1);
    expect(ties(".a { color: blue }", scoped)).toHaveLength(1);
    expect(ties(".a { margin: 1px }", scoped)).toHaveLength(1);
  });

  it("is never just as strong as the part's own rule", () => {
    expect(own.length).toBeGreaterThan(1000);
    const weak = readFragments(resolve(NOTES_DIR)).fragments.flatMap((f) =>
      (f.entry?.changes ?? [])
        .filter((change) => change.look === "changed")
        .flatMap((change, i) =>
          [change.keep?.css ?? []]
            .flat()
            .flatMap((css) => ties(css))
            .map((what) => `${f.slug}.${i + 1}: ${what}`),
        ),
    );
    const known = ([look, rule]: (typeof KNOWN)[number]) =>
      weak.filter(
        (w) =>
          w.startsWith(`${look}: `) &&
          w.split(" as strong as ")[1]!.split(" in ui/")[0]!.includes(rule),
      );
    expect(KNOWN.filter((k) => !known(k).length)).toEqual([]);
    const left = new Set(KNOWN.flatMap(known));
    expect(
      [...new Set(weak)].filter((w) => !left.has(w)),
      "The later stylesheet decides there. Make the recipe stronger: repeat a class, or add [data-slot].",
    ).toEqual([]);
  });
});
