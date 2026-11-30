/**
 * The rules of the public-voice guard (tests/unit/kit-public-voice.test.ts)
 * and the pages and strings it reads. A module of its own so that a script can
 * count hits without running the test.
 */
import { execSync } from "node:child_process";
import { resolve } from "node:path";

export const REPO = resolve(__dirname, "..", "..", "..");

export const RULES: [string, RegExp][] = [
  // The maintainer's name. A stand-in here: the app that publishes this kit
  // checks its real names in its own guard before it exports.
  ["owner", /\bAlex\b/g],
  ["studio", /\b[Ss]tudio\b/g],
  [
    "decision code",
    // Studio and ticket codes (a prefix, a hyphen and an id), a bare letter and digit as the
    // plans number them (with an optional suffix), and the older "C 3" and
    // "B3 round 2" spellings.
    /\b(?:SI|WS|SV|KIT|CS|TF)-[A-Za-z0-9]+|\b[A-Z]\d{1,2}(?: = |\s)[A-Z]\b|\b[BDFLPSW]\d{1,2}[A-Z]?(?:\.\d)?(?:-[a-z0-9]+)*\b|\bB\d round \d\b/g,
  ],
  ["PR number", /(?<![\w/&])#\d{3}\b|\bPR \d+\b/g],
  ["wave", /\bwave \d\b/gi],
  // The product behind the kit: a reader of a package has no "app", no
  // repository paths and no Vereinskasse (the Handbook speaks for
  // Aurora, not for the one app that happens to use it).
  ["product", /\bnorthwind\b|\bKassenbuch\b|\$lib\/|\bsrc\/routes\b/gi],
];

/** Extra rules for the strings the page header and the agent files print (`purpose`, `whenToUse`, story descriptions). */
export const STRING_RULES: [string, RegExp][] = [
  ["the app", /\bthe app(?:'s)?\b/gi],
];

/** Public pages: every MDX the public build carries (the Workshop is internal). */
export function publicPages(): string[] {
  return execSync(
    "git ls-files 'packages/svelte/src/lib/**/*.mdx' 'apps/docs/src/lib/kit/**/*.mdx'",
    { cwd: REPO, encoding: "utf8" },
  )
    .trim()
    .split("\n")
    .filter((f) => f && !f.includes("/kit/workshop/"));
}

/** The stories files whose `parameters.kit` strings the header and the agent files print. */
export function publicStories(): string[] {
  return execSync(
    "git ls-files 'packages/svelte/src/lib/**/*.stories.svelte' 'apps/docs/src/lib/kit/**/*.stories.svelte'",
    { cwd: REPO, encoding: "utf8" },
  )
    .trim()
    .split("\n")
    .filter((f) => f && !f.includes("/kit/workshop/"));
}

/** A JS string literal: double, single or backtick quoted (a backtick one without `${}`). */
const STRING = [
  '"(?:[^"\\\\\\n]|\\\\.)*"',
  "'(?:[^'\\\\\\n]|\\\\.)*'",
  "`(?:[^`\\\\]|\\\\.)*`",
].join("|");

/**
 * What a stories file says to a reader through `parameters.kit`: the purpose
 * line under the title, each `whenToUse` entry, and a story's docs
 * description, each Known gap (`what`, and a `where` outside the app's tree) and
 * the Canon table's guard column. (Studio knobs in argTypes have their own test.)
 */
export function storyStrings(text: string): string[] {
  const out: string[] = [];
  const literal = new RegExp(STRING, "g");
  const pick = (re: RegExp) => {
    for (const m of text.matchAll(re))
      for (const l of m[1]!.matchAll(literal)) out.push(l[0].slice(1, -1));
  };
  // purpose: "a" + "b" or purpose:\n "a"
  pick(new RegExp(`\\bpurpose:\\s*((?:(?:${STRING})\\s*\\+?\\s*)+)`, "g"));
  pick(/\bwhenToUse:\s*\[([^\]]*)\]/g);
  pick(
    new RegExp(
      `\\bdescription:\\s*\\{\\s*(?:story|component):\\s*((?:(?:${STRING})\\s*\\+?\\s*)+)`,
      "g",
    ),
  );
  // The Known gaps chapter: what is open and where. A `where` that names a file
  // of the app is stripped by the public build (public-elide.ts), so it is not
  // read here.
  for (const m of text.matchAll(/\bknownIssues:\s*\[/g)) {
    const body = bracketBody(text, m.index + m[0].length - 1);
    for (const f of body.matchAll(
      new RegExp(`\\b(what|where):\\s*((?:(?:${STRING})\\s*\\+?\\s*)+)`, "g"),
    )) {
      for (const l of f[2]!.matchAll(literal)) {
        const value = l[0].slice(1, -1);
        if (f[1] === "where" && value.startsWith("src/")) continue;
        out.push(value);
      }
    }
  }
  // The Canon table's guard column.
  pick(new RegExp(`\\bguard:\\s*((?:(?:${STRING})\\s*\\+?\\s*)+)`, "g"));
  return out;
}

/** The text between the bracket at `open` and its match, through strings. */
function bracketBody(source: string, open: number): string {
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    const c = source[i]!;
    if (c === '"' || c === "'" || c === "`") {
      for (i++; i < source.length && source[i] !== c; i++)
        if (source[i] === "\\") i++;
    } else if (c === "[") depth++;
    else if (c === "]" && --depth === 0) return source.slice(open + 1, i);
  }
  return source.slice(open + 1);
}

export function publicHits(text: string, rules = RULES): string[] {
  const reader = text
    .replace(/<KitMaintainer>[\s\S]*?<\/KitMaintainer>/g, "")
    .replace(/<KitInternalOnly>[\s\S]*?<\/KitInternalOnly>/g, "")
    .replace(/```[\s\S]*?```/g, "");
  const hits: string[] = [];
  for (const [kind, re] of rules)
    for (const m of reader.matchAll(re)) hits.push(`${kind}: ${m[0]}`);
  return hits;
}

/** Every hit a stories file's reader strings carry. */
export function storyHits(text: string): string[] {
  const joined = storyStrings(text).join("\n");
  return publicHits(joined, [...RULES, ...STRING_RULES]);
}
