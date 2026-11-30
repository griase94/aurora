/**
 * A stylesheet with its top-level `@layer` wrappers taken off: the order
 * statement goes, and each `@layer name { … }` block is replaced by its body,
 * dedented one level. What is left reads as the file did before every kit rule
 * was put into a cascade layer, so a test that parses top-level rules
 * with a regex keeps working, and keeps working on a ref from before the
 * layers (the text comes back unchanged).
 */
import { parseCss } from "svelte/compiler";

type Node = {
  type: string;
  name?: string;
  start: number;
  end: number;
  block?: { start: number } | null;
};

function dedent(body: string): string {
  return body
    .split("\n")
    .map((line) => line.replace(/^( {2}|\t)/, ""))
    .join("\n");
}

export function unlayer(css: string): string {
  const nodes = (parseCss(css) as unknown as { children: Node[] }).children;
  let out = "";
  let at = 0;
  for (const n of nodes) {
    if (n.type !== "Atrule" || n.name !== "layer") continue;
    out += css.slice(at, n.start);
    if (n.block) {
      const close = css.lastIndexOf("}", n.end);
      out += dedent(
        css
          .slice(n.block.start + 1, close)
          .replace(/^\n/, "")
          .replace(/\n\s*$/, ""),
      );
    }
    at = n.end;
  }
  return out + css.slice(at);
}
