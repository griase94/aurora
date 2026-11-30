/**
 * No raw chrome literals in the showcase. Every word of chrome goes
 * through t() so the EN/DE switch reaches it. Exempt: German content inside a
 * lang="de" element (the Verein's real copy), code-ish elements (code, kbd,
 * style, svg text), and a small allowlist of brand names and code words.
 */
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { parse } from "svelte/compiler";

const REPO = resolve(__dirname, "..", "..");
const SC = join(REPO, "apps/docs/src/lib/kit/showcase");

/** Brand names, product names and code words that are the same in every language. */
const ALLOW = new Set(
  "Aurora Atlas EN DE Esc Ctrl K kit json llms txt Svelte aurora css CHARAKTER DUO AUFSETZEN PLAKETTE Inter Variable wght px Aa var c duo shift radius r stage".split(
    " ",
  ),
);
const ATTRS = new Set([
  "aria-label",
  "title",
  "placeholder",
  "alt",
  "aria-valuetext",
  "aria-description",
]);

function files(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) files(p, out);
    else if (f.endsWith(".svelte")) out.push(p);
  }
  return out;
}

type Node = {
  type: string;
  name?: string;
  data?: string;
  attributes?: Node[];
  value?: unknown;
  fragment?: { nodes: Node[] };
  [k: string]: unknown;
};

function words(s: string): string[] {
  return (s.match(/[A-Za-zÄÖÜäöüß]{2,}/g) ?? []).filter((w) => !ALLOW.has(w));
}

export function literals(src: string): string[] {
  const ast = parse(src, { modern: true }) as unknown as {
    fragment: { nodes: Node[] };
  };
  const found: string[] = [];
  const staticAttr = (n: Node, name: string): string | null => {
    const a = n.attributes?.find(
      (x) => x.type === "Attribute" && x.name === name,
    );
    if (!a || a.value === true || !Array.isArray(a.value)) return null;
    const parts = a.value as Node[];
    return parts.every((p) => p.type === "Text")
      ? parts.map((p) => p.data).join("")
      : null;
  };
  const visit = (nodes: Node[] | undefined, exempt: boolean) => {
    for (const n of nodes ?? []) {
      if (n.type === "Text") {
        if (!exempt && words(n.data ?? "").length)
          found.push((n.data ?? "").trim().slice(0, 60));
        continue;
      }
      let ex = exempt;
      if (
        n.type === "RegularElement" ||
        n.type === "SvelteElement" ||
        n.type === "Component"
      ) {
        if (staticAttr(n, "lang") === "de") ex = true;
        if (
          ["code", "kbd", "style", "script", "text", "pre"].includes(
            n.name ?? "",
          )
        )
          ex = true;
        for (const a of n.attributes ?? []) {
          if (a.type !== "Attribute" || !ATTRS.has(a.name ?? "") || ex)
            continue;
          const v = staticAttr(n, a.name!);
          if (v && words(v).length) found.push(`${a.name}="${v.slice(0, 50)}"`);
        }
      }
      for (const [k, v] of Object.entries(n)) {
        if (k === "attributes") continue;
        if (
          v &&
          typeof v === "object" &&
          Array.isArray((v as { nodes?: unknown }).nodes)
        )
          visit((v as { nodes: Node[] }).nodes, ex);
      }
    }
  };
  visit(ast.fragment.nodes, false);
  return found;
}

describe("chrome strings go through t()", () => {
  it("finds no raw chrome literal in the showcase", () => {
    const offenders: string[] = [];
    for (const f of files(SC)) {
      for (const l of literals(readFileSync(f, "utf8")))
        offenders.push(`${relative(REPO, f)}: ${l}`);
    }
    expect(offenders).toEqual([]);
  });
  it("the check itself sees a planted literal", () => {
    expect(literals(`<p>Hello there</p>`)).toEqual(["Hello there"]);
    expect(literals(`<p lang="de">Servus Julia</p>`)).toEqual([]);
    expect(literals(`<button aria-label="Open menu"></button>`)).toEqual([
      `aria-label="Open menu"`,
    ]);
  });
});
