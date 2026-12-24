// @vitest-environment node
/**
 * DESIGN.md describes what ships. Its generated blocks are the shipped values,
 * and a section somebody has read is asked for again once a value it speaks of
 * has changed: correct the sentence, then record the reading with the command
 * the failure prints, in the same commit.
 */
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { main } from "../../packages/svelte/upgrade/context.mjs";

const CSS = [
  "--css",
  "packages/svelte/src/lib/styles/index.css",
  "--css",
  "packages/svelte/src/lib/components/ui/*/!(*.stories).css",
];

it("DESIGN.md says what the tokens say", () => {
  const out: string[] = [];
  const code = main(["check", ...CSS], { log: (l: string) => out.push(l) });
  const said = out.join("\n");
  const run = (words: string) =>
    `  node packages/svelte/upgrade/context.mjs ${words} ${CSS.map((a) => (a.includes("*") ? `'${a}'` : a)).join(" ")}`;
  const headings = [...said.matchAll(/aurora-context read (".+")/g)];
  const help = [
    "Values in the generated blocks are written by:",
    run("write"),
    "Read a section against the new values, correct its sentences, then record the reading:",
    ...headings.map(([, heading]) => run(`read ${heading}`)),
  ].join("\n");
  expect(code, `${said}\n\n${help}`).toBe(0);
  // Without a recorded reading a changed value would not show.
  expect(said).not.toContain("No values recorded");
});

it("every token DESIGN.md names is watched by its section", () => {
  const { sections } = JSON.parse(
    readFileSync("docs/design/design-context.json", "utf8"),
  ) as { sections: Record<string, string[]> };
  const unwatched = readFileSync("DESIGN.md", "utf8")
    .split(/^## /m)
    .slice(1)
    .flatMap((section) => {
      const heading = section.slice(0, section.indexOf("\n")).trim();
      const watched = (sections[heading] ?? []).map(
        (item) =>
          new RegExp(
            `^${item.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replaceAll("*", ".*")}$`,
          ),
      );
      // `--au-button-{critical,success}-elev` names two.
      const spelt = section.replace(
        /(--[\w-]*)\{([\w,-]+)\}([\w-]*\*?)/g,
        (_, head: string, names: string, tail: string) =>
          names
            .split(",")
            .map((name) => head + name + tail)
            .join(" "),
      );
      const named = spelt.match(/(?<![\w-])--[a-z][\w-]*\*?/g) ?? [];
      // `--au-*` means the names as such.
      return [...new Set(named)]
        .filter((name) => name !== "--au-*")
        .filter((name) => !watched.some((w) => w.test(name)))
        .map((name) => `${heading}: ${name}`);
    });
  expect(
    unwatched,
    "Add each to its section in docs/design/design-context.json",
  ).toEqual([]);
});
