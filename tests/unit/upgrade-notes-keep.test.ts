// @vitest-environment node
/**
 * A look an app keeps has to win over the part's own style. The recipe and the
 * part write into one layer, and a part's stylesheet can load after the app's:
 * with the same selector on both sides the later one wins, and the kept look
 * is gone without a word. So a recipe's selector is the more specific one.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseCss } from "svelte/compiler";
import { describe, expect, it } from "vitest";
import { NOTES_DIR, readFragments } from "../../scripts/upgrade-notes.mjs";

const PARTS = resolve("packages/svelte/src/lib/components");

type Rule = { selectors: string[]; props: string[] };

/** The end of the bracket a text opens with. */
function closing(text: string): number {
  let depth = 0;
  for (let i = 0; i < text.length; i++)
    if (text[i] === "(") depth++;
    else if (text[i] === ")" && --depth === 0) return i;
  return -1;
}

/** A selector list cut at its own commas. */
function members(list: string): string[] {
  const out = [""];
  let depth = 0;
  for (const c of list) {
    if (c === "(") depth++;
    if (c === ")") depth--;
    if (c === "," && !depth) out.push("");
    else out[out.length - 1] += c;
  }
  return out.map((s) => s.trim());
}

/**
 * The selectors as strong as the ones written: `:global()` and an ancestor in
 * `:where()` add nothing, and a leading `:is()` is each of its members.
 */
function plain(selector: string): string[] {
  const s = selector.replace(/\s+/g, " ").trim();
  const wrap = /^:(global|where|is)(?=\()/.exec(s);
  if (!wrap) return [s];
  const start = wrap[0].length;
  const end = start + closing(s.slice(start));
  const [inner, rest] = [s.slice(start + 1, end), s.slice(end + 1)];
  if (wrap[1] === "where") return rest.startsWith(" ") ? plain(rest) : [s];
  return members(inner).flatMap((m) => plain(m).map((one) => one + rest));
}

function rulesOf(css: string): Rule[] {
  const out: Rule[] = [];
  type Node = { type: string; children?: Node[]; [key: string]: unknown };
  const text = (n: Node) => css.slice(n["start"] as number, n["end"] as number);
  const walk = (nodes: Node[]) => {
    for (const node of nodes) {
      const block = node["block"] as Node | null | undefined;
      if (node.type === "Rule")
        out.push({
          selectors: members(text(node["prelude"] as Node)).flatMap(plain),
          props: (block?.children ?? [])
            .filter((d) => d.type === "Declaration")
            .map((d) => d["property"] as string),
        });
      else if (block && !/keyframes/.test(String(node["name"])))
        walk(block.children ?? []);
    }
  };
  walk(parseCss(css).children as unknown as Node[]);
  return out;
}

const own: Rule[] = readdirSync(PARTS, { recursive: true, encoding: "utf8" })
  .filter((f) => /\.(css|svelte)$/.test(f) && !/\.stories\./.test(f))
  .flatMap((f) => {
    const text = readFileSync(join(PARTS, f), "utf8");
    const sheets = f.endsWith(".css")
      ? [text]
      : [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(
          (m) => m[1]!,
        );
    return sheets.flatMap(rulesOf);
  });

const SHORT = ["transition", "padding", "margin", "outline", "background"];
const sets = (prop: string, by: string) =>
  prop === by || (SHORT.includes(by) && prop.startsWith(`${by}-`));

/** The declarations of a recipe a part's own rule can undo. */
const undone = (css: string) =>
  rulesOf(css).flatMap(({ selectors, props }) =>
    selectors.flatMap((selector) =>
      props
        .filter((prop) =>
          own.some(
            (rule) =>
              rule.selectors.includes(selector) &&
              rule.props.some((by) => sets(prop, by)),
          ),
        )
        .map((prop) => `${selector} { ${prop} }`),
    ),
  );

describe("the recipe that keeps a look", () => {
  it("reads the parts' own rules, a shorthand and a list among them", () => {
    expect(own.length).toBeGreaterThan(500);
    expect(
      undone(".overlay-scrim-motion { transition-duration: 1ms; }"),
    ).toEqual([".overlay-scrim-motion { transition-duration }"]);
    expect(
      undone(
        '@media print { :is(p, [data-slot="tooltip-content"]) { border-radius: 0; } }',
      ),
    ).toEqual(['[data-slot="tooltip-content"] { border-radius }']);
    expect(
      undone(
        ".overlay-scrim-motion.overlay-scrim-motion { transition: none; }",
      ),
    ).toEqual([]);
  });

  it("is more specific than the part's own rule", () => {
    const weak = readFragments(resolve(NOTES_DIR)).fragments.flatMap((f) =>
      (f.entry?.changes ?? []).flatMap((change, i) =>
        [change.keep?.css ?? []]
          .flat()
          .flatMap(undone)
          .map((what) => `${f.slug}.${i + 1}: ${what}`),
      ),
    );
    expect(weak).toEqual([]);
  });
});
