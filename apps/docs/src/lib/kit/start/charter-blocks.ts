/**
 * The block structure of one charter rule's prose (packages/svelte/CHARTER.md,
 * read by `kit-api --dataset`): paragraphs, bullet lists and pipe tables.
 * Inline markup (`code`, **bold**) is left to InlineText. Anything richer
 * belongs in the charter's own Markdown, not in this page.
 */
export type CharterBlock =
  | { kind: "p"; text: string }
  | { kind: "ul"; items: string[] }
  | { kind: "table"; head: string[]; rows: string[][] };

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());

export function charterBlocks(text: string): CharterBlock[] {
  const out: CharterBlock[] = [];
  for (const chunk of text.split(/\n\s*\n/)) {
    const lines = chunk.split("\n").filter((l) => l.trim());
    if (!lines.length) continue;
    if (lines.every((l) => l.trim().startsWith("|"))) {
      const [head, , ...rows] = lines;
      out.push({ kind: "table", head: cells(head!), rows: rows.map(cells) });
      continue;
    }
    if (lines[0]!.trim().startsWith("- ")) {
      const items: string[] = [];
      for (const l of lines) {
        if (l.trim().startsWith("- ")) items.push(l.trim().slice(2));
        else if (items.length) items[items.length - 1] += ` ${l.trim()}`;
      }
      out.push({ kind: "ul", items });
      continue;
    }
    out.push({ kind: "p", text: lines.map((l) => l.trim()).join(" ") });
  }
  return out;
}
