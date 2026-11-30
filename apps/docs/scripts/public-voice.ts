/**
 * What the public agent files (c/<slug>.md, p/<slug>.md, llms.txt,
 * llms-full.txt, kit.json) never say: who decided what, which ticket changed
 * it, which design option was picked, which file of the app uses it.
 *
 * The maintainer notes live in the MDX and JSDoc sources, where the internal
 * build still shows them. Until a page is rewritten as a consumer sentence
 * (the baseline in `tests/unit/kit-public-voice.test.ts` counts what is left),
 * the public emitters pass its text through here: a parenthetical that only
 * names a decision, a ticket or an option goes, and a sentence that is about
 * the decision itself goes whole. `llm:check` fails any file this left a hit in.
 */

import { namesSource, privateConfig } from "./private-names.mjs";

/** A hyphen, in any of the forms an editor writes (U+2010 to U+2015 and the ASCII one). */
const H = "[-\u2010-\u2015]";

/** The maintainers' names (stand-ins, plus the repository's private list). */
const NAMES = namesSource(privateConfig().names);

/**
 * Words that mark maintainer voice. One pattern for the emitters and for
 * `llm:check`, so the check holds exactly what the emitters remove.
 */
export const VOICE = new RegExp(
  [
    NAMES,
    // A ticket or review number in brackets, bare or with the `app` prefix.
    "\\((?:app)?#\\d{2,4}\\b",
    "\\(ADR-\\d",
    // A decision board's code: a short prefix, a hyphen and an id or option.
    `\\bSI${H}\\w`,
    `\\b[A-Z]{1,3}${H}\\d+\\s[A-C]\\b`,
    `\\bW\\d[A-Z]?${H}[\\w-]+`,
    "\\b(?:studio|Studio) decisions?\\b",
    "\\bStudio\\b",
    // An option letter on its own: `(A, default)`, `(B)`.
    "\\((?:[A-D])(?:, default)?\\)",
    "\\b[rR]\\d critique [A-C]\\b",
    // The app's own paths and the status ladder's evidence.
    "\\$lib/",
    "\\bapp callers?\\b",
    "\\bcallers in the app\\b",
    "\\bunverified\\b",
    "\\bB\\d{1,2}\\b removes",
    "`ui/",
    "<Kit[A-Z]",
  ].join("|"),
);

/** A parenthetical that only names a decision, a ticket or an option. */
const NOTE_PAREN = new RegExp(
  "\\s*\\((?:" +
    [
      `[^()]*${NAMES}[^()]*`,
      "(?:app)?#\\d{2,4}\\b[^()]*",
      "ADR-\\d+[^()]*",
      `SI${H}\\w[^()]*`,
      `[A-Z]{1,3}${H}\\d+\\s[A-C]\\b[^()]*`,
      "D\\d+ = [A-C][^()]*",
      "[rR]\\d critique [A-C]",
      "[A-D](?:, default)?",
      "(?:studio|Studio) decision[^()]*",
      "W\\d[A-Z]?-[^()]*",
    ].join("|") +
    ")\\)",
  "g",
);

/** The codes inside a longer parenthetical or sentence: `(Alex's pick M)` goes with it. */
const sentences = (text: string): string[] =>
  text.split(/(?<=[.!?:])\s+(?=[A-Z`„"*(\d-])/);

/**
 * One sentence of a note, as a consumer reads it: the decision parentheticals
 * out, and "" when what is left is about the decision itself.
 */
export function publicSentence(text: string): string {
  const cleaned = text
    .replace(NOTE_PAREN, "")
    .replace(/\s+([.,;:!?])/g, "$1")
    .replace(/[ \t]{2,}/g, " ");
  const kept = sentences(cleaned).filter((s) => !VOICE.test(s));
  return kept.join(" ").trim();
}

/** A table row or list item that names a decision option. */
const OPTION_ROW = new RegExp(
  `^\\|\\s*(?:[\`\\w ,]*\\b)?[A-Z]{1,3}${H}\\d+\\s[A-Ca-c]\\b`,
);

/**
 * Markdown, as a consumer reads it: the fences stay as written (an example is
 * the example), headings that are about Studio decisions go with their
 * section, a table of Studio options goes, and every other block passes
 * through `publicSentence`.
 */
export function publicMarkdown(md: string): string {
  const chunks = md.split(/(^```[^\n]*\n[\s\S]*?^```[ \t]*$)/m);
  const out: string[] = [];
  // A heading's level while its section is dropped.
  let skip = 0;
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i]!;
    if (i % 2 === 1) {
      if (!skip) out.push(chunk);
      continue;
    }
    const blocks = chunk.split(/\n{2,}/);
    const kept: string[] = [];
    for (const whole of blocks) {
      let block = whole;
      let head = "";
      const heading = /^(#{1,6})\s+(.*)$/.exec(block.split("\n")[0]!);
      if (heading) {
        const level = heading[1]!.length;
        if (skip && level > skip) continue;
        skip = 0;
        if (new RegExp(`\\bStudio\\b|${NAMES}`).test(heading[2]!)) {
          skip = level;
          continue;
        }
        head = block.split("\n")[0]!;
        block = block.split("\n").slice(1).join("\n");
      }
      if (skip) continue;
      const clean = block ? publicBlock(block) : "";
      const text = [head, clean].filter((x) => x.trim()).join("\n");
      if (text.trim()) kept.push(text);
    }
    out.push(kept.join("\n\n"));
  }
  return out
    .join("\n\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/(\n\n)(?=```)/g, "$1");
}

/** One block (a paragraph, a list, a table), with its decision talk taken out. */
function publicBlock(block: string): string {
  if (!VOICE.test(block) && block.replace(NOTE_PAREN, "") === block)
    return block;
  const lines = block.split("\n");
  // A table: drop the rows that are Studio options, or about the decision.
  if (lines[0]!.trimStart().startsWith("|")) {
    const rows = lines.filter((l) => {
      if (/^\|[\s|:-]+\|?$/.test(l)) return true;
      if (OPTION_ROW.test(l)) return false;
      return !VOICE.test(l.replace(NOTE_PAREN, ""));
    });
    const body = rows.filter((l) => !/^\|[\s|:-]+\|?$/.test(l));
    // A header and nothing under it is no table.
    return body.length > 1
      ? rows.map((l) => l.replace(NOTE_PAREN, "")).join("\n")
      : "";
  }
  // A list: each item on its own; a paragraph is one item.
  const items: string[] = [];
  for (const line of lines)
    if (/^\s*(?:[-*]|\d+\.)\s/.test(line) || !items.length) items.push(line);
    else items[items.length - 1] += `\n${line}`;
  return items
    .map((item) => {
      const marker = /^(\s*(?:[-*]|\d+\.)\s+)?([\s\S]*)$/.exec(item)!;
      const body = publicSentence(marker[2]!.replace(/\n\s*/g, " "));
      return body ? `${marker[1] ?? ""}${body}` : "";
    })
    .filter(Boolean)
    .join("\n");
}
