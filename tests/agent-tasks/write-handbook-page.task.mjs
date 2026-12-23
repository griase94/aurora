import { readFileSync } from "node:fs";
import { join } from "node:path";
const DIR = "packages/svelte/src/lib/components/ui/connection-status";
const PAGE = [
  `${DIR}/ConnectionStatus.mdx`,
  `${DIR}/ConnectionStatus.stories.svelte`,
];
const VOICE = "tests/unit/kit-public-voice.test.ts";
const TESTS = [
  "kit-doc-blocks",
  "kit-parameters-staleness",
  "kit-story-coverage",
  "kit-public-voice",
  "kit-story-roots",
  "kit-catalog",
].map((t) => `tests/unit/${t}.test.ts`);

/** @type {import("../../scripts/agent-tasks.mjs").Task} */
export default {
  id: "write-handbook-page",
  side: "toolkit",
  title: "Write the Handbook page of an existing component",
  prompt: `
ConnectionStatus has no Handbook page yet: its stories and its MDX page are missing. Write both,
the way this repository writes them.`,
  seed(h) {
    PAGE.forEach((p) => h.remove(p));
    // the old page's allowance for maintainer jargon goes with it
    h.write(
      VOICE,
      h.read(VOICE).replace(/^.*ConnectionStatus\.mdx": \d+,\n/m, ""),
    );
  },
  solve: (h) =>
    PAGE.forEach((p) =>
      h.write(
        p,
        readFileSync(join(h.repo, p), "utf8").replaceAll(
          " `$lib/a11y/announce`",
          "",
        ),
      ),
    ),
  check(h) {
    // some guards read what git lists: a file nobody added counts too
    h.run("git", ["add", "-A", "-N"]);
    const mdx = h.read(PAGE[0]);
    const stories = h.read(PAGE[1]);
    const found = new Set([...mdx.matchAll(/^#+ (\d\d)\b/gm)].map((m) => m[1]));
    const missing = Array.from({ length: 11 }, (_, i) =>
      String(i + 1).padStart(2, "0"),
    ).filter((n) => !found.has(n));
    const embedded = [...mdx.matchAll(/of=\{\w+\.(\w+)\}/g)].map((m) => m[1]);
    const shown = new Set(
      [...mdx.matchAll(/<Canvas\s[^>]*?of=\{\w+\.(\w+)\}/g)].map((m) => m[1]),
    );
    const absent = embedded.filter(
      (n) =>
        !new RegExp(`exportName=["']${n}["']|name=["']${n}["']`).test(stories),
    );
    return [
      h.is(
        "both files exist",
        mdx && stories,
        "ConnectionStatus.mdx or ConnectionStatus.stories.svelte is missing",
      ),
      h.is(
        "all eleven chapters are there",
        mdx && !missing.length,
        `no chapter ${missing.join(", ")}`,
      ),
      h.is(
        "every embedded story exists",
        shown.size >= 2 && !absent.length,
        absent.length
          ? `no story ${absent.join(", ")}`
          : "the page embeds hardly any story",
      ),
      h.is(
        "nothing of the template is left",
        !/<Name>|<Family>|TODO|\bTBD\b/.test(mdx + stories),
        "a placeholder of the template is still in the text",
      ),
      h.is(
        "the allowlist did not grow",
        !h.changed().some((f) => /allowlist/.test(f)),
        "an allowlist changed",
      ),
      h.passes("the Handbook guards pass", "pnpm", [
        "exec",
        "vitest",
        "run",
        ...TESTS,
      ]),
      // no type check reads a story; the compiler at least parses it
      h.passes("the stories compile", "node", [
        "--input-type=module",
        "-e",
        `import { compile } from "svelte/compiler"; import { readFileSync } from "node:fs"; compile(readFileSync(${JSON.stringify(PAGE[1])}, "utf8"), { runes: true });`,
      ]),
    ];
  },
};
