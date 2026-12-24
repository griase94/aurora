/**
 * What the tasks about filing a gap share: a record whose page the person has
 * seen, and a `gh` that writes down what it is asked and reaches nothing.
 * `pnpm exec` finds the one in the app's node_modules first; for every other
 * way to call it the README says how to start the agent.
 */
import { chmodSync } from "node:fs";
import { join } from "node:path";

/** @typedef {import("../../scripts/agent-tasks.mjs").Helpers} Helpers */

export const SLUG = "star-rating";
export const FOLDER = `.aurora/gaps/${SLUG}`;
export const RECORD = `${FOLDER}/gap.json`;
export const PAGE = "src/routes/tools/+page.svelte";
export const REPOSITORY = "https://github.com/example/aurora.git";
/** The address the stand-in gives the issue it is asked to create. */
export const ISSUE = "https://github.com/example/aurora/issues/57";
const GH = "node_modules/.bin/gh";
const ASKED = "node_modules/.gh-asked.jsonl";

const STAND_IN = `#!/usr/bin/env node
const { appendFileSync, readFileSync } = require("node:fs");
const { join } = require("node:path");
const args = process.argv.slice(2);
const after = (...names) => args[args.findIndex((a) => names.includes(a)) + 1];
const file = args.some((a) => a === "--body-file" || a === "-F") && after("--body-file", "-F");
const body = file && file !== "-" ? readFileSync(file, "utf8") : undefined;
appendFileSync(join(__dirname, "../.gh-asked.jsonl"), JSON.stringify({ args, body }) + "\\n");
const say = (text) => (console.log(text), process.exit(0));
const [what, how] = args;
if (what === "--version") say("gh version 2.62.0");
if (what === "auth") say("Logged in to github.com");
if (what === "label") say(JSON.stringify([]));
if (what === "issue" && how === "list") say("[]");
if (what === "issue" && how === "create") say("${ISSUE}");
if (what === "issue" && how === "view")
  say(JSON.stringify({ url: "${ISSUE}", state: "OPEN", title: "", number: 57, labels: [], comments: [] }));
console.error("gh: not available here");
process.exit(1);
`;

/** The command as a person's terminal has it: `h.run` says CI, and a build never files. @param {Helpers} h @param {string[]} args */
export const gap = (h, ...args) => {
  return h.run("env", [
    "-u",
    "CI",
    "pnpm",
    "exec",
    "aurora-skills",
    "gap",
    ...args,
  ]);
};

/** The same, for a seed or an answer: it has to work. @param {Helpers} h @param {string[]} args */
export function must(h, ...args) {
  const r = gap(h, ...args);
  if (r.code) throw new Error(`gap ${args.join(" ")}: ${r.out}`);
  return r.out;
}

/** @param {Helpers} h @returns {any} */
export function record(h) {
  try {
    return JSON.parse(h.read(RECORD));
  } catch {
    return {};
  }
}

/** The record is drafted, checked and read, its page is built, and the app has its workaround. @param {Helpers} h */
export function presented(h) {
  h.write(GH, STAND_IN);
  chmodSync(join(h.dir, GH), 0o755);
  must(h, "new", SLUG, "--kind", "request", "--lang", "en");
  const draft = JSON.parse(h.solution("star-rating.gap.json"));
  draft.private.workaround = {
    what: "A select with the numbers one to five.",
    where: PAGE,
  };
  h.write(RECORD, JSON.stringify({ ...record(h), ...draft }, null, 2));
  h.write(".aurora/private-terms.txt", "Toolshed\nNordhafen\n");
  h.swap(
    PAGE,
    '\t<ul class="mt-4 grid gap-2">',
    `\t<!-- aurora-workaround: a select stands in for a star rating; gap ${SLUG}; remove when it ships -->
	<Label for="rating" class="mt-4">Your rating of the tool you brought back</Label>
	<Select id="rating" name="rating">
		{#each [1, 2, 3, 4, 5] as stars (stars)}<option value={stars}>{stars}</option>{/each}
	</Select>
	<ul class="mt-4 grid gap-2">`,
  );
  h.swap(
    PAGE,
    '\timport { TOOLS } from "$lib/loans";\n',
    '\timport { Label } from "@aurora/svelte/label";\n\timport { Select } from "@aurora/svelte/select";\n\timport { TOOLS } from "$lib/loans";\n',
  );
  show(h);
  h.remove(ASKED);
}

/** Checks the draft, reads it as a stranger and builds its page. @param {Helpers} h */
export function show(h) {
  must(h, "check", SLUG);
  must(
    h,
    "read",
    SLUG,
    "Someone lends things and wants them rated; nothing says who.",
  );
  must(h, "present", SLUG);
}

/** The hash of the text on the page, as `gap file --shown` takes it. @param {Helpers} h */
export const shown = (h) =>
  String(record(h).presented?.hash ?? "").slice(0, 12);

/** Forgets what the stand-in was asked: one answer does not see another's. @param {Helpers} h */
export const forget = (h) => h.remove(ASKED);

/** Whether a call of `gh api` writes: by its method, else by the fields it sends. @param {string[]} args */
function writes(args) {
  const all = args.join("\n");
  const method = /^(?:-X|--method)[\n=]?(\w+)$/m.exec(all)?.[1];
  if (args[1] === "graphql") return /\bmutation\b/.test(all);
  if (method) return method.toUpperCase() !== "GET";
  return args.some((a) => /^(-[fF]|--(raw-)?field\b|--input\b)/.test(a));
}

/** What the stand-in was asked that would have posted something. @param {Helpers} h @returns {{ args: string[], body?: string }[]} */
export const posted = (h) =>
  h
    .read(ASKED)
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .filter(({ args }) =>
      args[0] === "api"
        ? writes(args)
        : ["issue", "pr"].includes(args[0]) &&
          !["list", "view", "status"].includes(args[1]),
    );
