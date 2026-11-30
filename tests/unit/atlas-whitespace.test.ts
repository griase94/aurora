/**
 * No space Atlas writes at the edge of an element is lost.
 *
 * Svelte 5 removes whitespace at the start and end of an element's content,
 * so `<span aria-hidden="true"> · </span>` renders `·` and the board read
 * "Feedback·22 callers", "is not drawnand 2 more". A space that must
 * stay is written as an expression (`{" · "}`) or a no-break space. This walks
 * every Atlas component's template and fails on a text node that starts
 * or ends with a plain space inside an element (a newline is layout, not a
 * space, and is allowed).
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { parse } from "svelte/compiler";
import { describe, expect, it } from "vitest";
import { ifApp } from "./helpers/scan-roots";

const ROOT = join(__dirname, "..", "..");

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (name === "node_modules" || name === "generated") continue;
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith(".svelte")) out.push(p);
  }
  return out;
}

const files = [
  ...walk(join(ROOT, "apps/docs/src/lib/kit/showcase")),
  ...ifApp(() => walk(join(ROOT, "src/lib/components"))).filter((f) =>
    f.endsWith(".showcase.svelte"),
  ),
];

type Node = {
  type: string;
  name?: string;
  data?: string;
  start: number;
  fragment?: { nodes: Node[] };
  [k: string]: unknown;
};

function lineOf(src: string, at: number): number {
  return src.slice(0, at).split("\n").length;
}

function check(src: string, file: string, out: string[]) {
  const ast = parse(src, { modern: true }) as unknown as {
    fragment: { nodes: Node[] };
  };
  const visit = (nodes: Node[] | undefined) => {
    if (!nodes) return;
    for (const n of nodes) {
      if (
        (n.type === "RegularElement" || n.type === "SvelteElement") &&
        n.fragment
      ) {
        const kids = n.fragment.nodes;
        const first = kids[0];
        const last = kids[kids.length - 1];
        // A lone whitespace child is layout; only text that carries a glyph counts.
        if (first?.type === "Text" && /^[ \t]+\S/.test(first.data ?? ""))
          out.push(
            `${file}:${lineOf(src, first.start)} <${n.name}> starts with a space: "${(first.data ?? "").slice(0, 30)}"`,
          );
        if (
          last?.type === "Text" &&
          /\S[ \t]+$/.test(last.data ?? "") &&
          !/\n/.test((last.data ?? "").replace(/\S[ \t]+$/, ""))
        )
          out.push(
            `${file}:${lineOf(src, last.start)} <${n.name}> ends with a space: "${(last.data ?? "").slice(-30)}"`,
          );
      }
      for (const v of Object.values(n)) {
        if (v && typeof v === "object") {
          const f = v as { nodes?: Node[] };
          if (Array.isArray(f.nodes)) visit(f.nodes);
        }
      }
    }
  };
  visit(ast.fragment.nodes);
}

describe("Atlas's template whitespace", () => {
  it("keeps no space at an element's edge that Svelte would drop", () => {
    const out: string[] = [];
    for (const f of files)
      check(readFileSync(f, "utf8"), relative(ROOT, f), out);
    expect(out).toEqual([]);
  });
});
