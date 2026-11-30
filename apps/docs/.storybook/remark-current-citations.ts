import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CITE } from "../scripts/kit-citation-syntax";

/**
 * The MDX half of "a moved citation renders where its lines are now".
 *
 * tests/unit/kit-citations.test.ts lets a citation whose cited block MOVED
 * pass — the content is intact, and an app PR that adds a line above it must
 * not go red. So the site shows the current place itself: `pnpm kit:gen`
 * writes apps/docs/src/lib/kit/generated/kit-citations.json (as written → as it reads
 * now), and this plugin rewrites every text and inline-code node of a page
 * through it. The blocks do the same through `currentCitation` in
 * apps/docs/src/lib/kit/handbuch/generated.ts. No map (a fresh clone, `kit:dev` before
 * any `kit:gen`): nothing is rewritten, the page shows what its source says.
 * A bare range span after a citation's span is rewritten with the path of
 * that span (`rewriteCitations`).
 */
type Node = { type: string; value?: string; children?: Node[] };

const MAP = fileURLToPath(
  new URL("../src/lib/kit/generated/kit-citations.json", import.meta.url),
);

/** A whole citation span: group 1 is the path as written. */
const WHOLE = new RegExp(`^${CITE.source}$`);
/** A span that carries only lines: `533-542`, `9, 148`. */
const LINES_ONLY = /^\d+(?:[-–]\d+)?(?:,\s*\d+(?:[-–]\d+)?)*$/;

/**
 * Rewrite one tree through the map. A bare range span right after a
 * citation's span (`` `Dialog.svelte:230-259`, `533-542` ``) cites the same
 * file (app#817): it is looked up with that path in front, the way
 * apps/docs/scripts/kit-citations.ts keys it, and keeps only its lines.
 */
export function rewriteCitations(
  tree: Node,
  moved: Record<string, string>,
): void {
  const entries = Object.entries(moved);
  if (entries.length === 0) return;
  const visit = (node: Node) => {
    if ((node.type === "text" || node.type === "inlineCode") && node.value) {
      for (const [was, now] of entries) {
        if (node.value.includes(was))
          node.value = node.value.split(was).join(now);
      }
    }
    // The path of the citation span the siblings continue, read before any
    // rewrite: a moved first span still names the same file.
    let path: string | null = null;
    for (const child of node.children ?? []) {
      if (child.type === "inlineCode" && child.value !== undefined) {
        const whole = WHOLE.exec(child.value);
        if (whole) {
          path = whole[1] ?? null;
        } else if (path !== null && LINES_ONLY.test(child.value)) {
          const now = moved[`${path}:${child.value}`];
          if (now !== undefined)
            child.value = now.slice(now.lastIndexOf(":") + 1);
          continue;
        } else {
          path = null;
        }
      } else if (!(child.type === "text" && /^,\s*$/.test(child.value ?? ""))) {
        path = null;
      }
      visit(child);
    }
  };
  visit(tree);
}

export default function remarkCurrentCitations() {
  const moved: Record<string, string> = existsSync(MAP)
    ? (JSON.parse(readFileSync(MAP, "utf8")) as Record<string, string>)
    : {};
  return (tree: Node) => rewriteCitations(tree, moved);
}
