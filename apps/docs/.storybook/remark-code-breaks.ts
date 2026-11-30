import { codePieces } from "../src/lib/kit/handbuch/breakable";

/**
 * Inline code on an MDX page breaks where a reader expects it: after a `/`
 * and at its own spaces, never after a hyphen (`bg-` ⏎ `destructive/10`,
 * `/llms-` ⏎ `full.txt`) and never before an extension.
 *
 * The rule is `codePieces` in apps/docs/src/lib/kit/handbuch/breakable.ts, the same one
 * the Svelte blocks use through CodeText.svelte. Here it becomes the code
 * element's hast children (`data.hChildren`, which remark-rehype honours):
 * each piece a `nowrap` span, a <wbr> after each `/`. The text content is
 * unchanged, so copying the code copies what the source says.
 */
type Node = {
  type: string;
  value?: string;
  children?: Node[];
  data?: Record<string, unknown>;
};

type Hast =
  | { type: "text"; value: string }
  | {
      type: "element";
      tagName: string;
      properties: Record<string, unknown>;
      children: Hast[];
    };

export function codeChildren(value: string): Hast[] {
  const out: Hast[] = [];
  for (const p of codePieces(value)) {
    out.push(
      p.nowrap
        ? {
            type: "element",
            tagName: "span",
            properties: { className: ["kit-nb"] },
            children: [{ type: "text", value: p.text }],
          }
        : { type: "text", value: p.text },
    );
    if (p.breakAfter)
      out.push({
        type: "element",
        tagName: "wbr",
        properties: {},
        children: [],
      });
  }
  return out;
}

export default function remarkCodeBreaks() {
  const visit = (node: Node) => {
    if (node.type === "inlineCode" && node.value) {
      node.data = { ...node.data, hChildren: codeChildren(node.value) };
    }
    for (const child of node.children ?? []) visit(child);
  };
  return (tree: Node) => visit(tree);
}
