/**
 * The types an app meets when it writes `<Tabs>`: the parameter of every
 * accessor is the item, without a word from the caller, and the calls that
 * must not compile do not. Stories and specimens are outside the package's
 * type check, so nothing else in this lane sees a call of the component.
 *
 * The call sites are written to a scratch folder and read by svelte-check,
 * as an app's own check would read them. The first of them are the Atlas's
 * usage snippets, letter for letter; `kit-showcase-snippets.test.ts` holds
 * those of every component, in the slower `atlas` job.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { snippetFor } from "../../../../../../../apps/docs/src/lib/kit/showcase/contract";
import { entry } from "./Tabs.showcase.svelte";

const DOCS = resolve(import.meta.dirname, "../../../../../../../apps/docs");

const OPTIONS = `const items = [
  { value: "open", label: "Open", count: 2 },
  { value: "done", label: "Done" },
];`;
const OWN = `const items = [
  { id: "open", title: "Open", jobs: 2 },
  { id: "done", title: "Done" },
];`;
const LITERAL = `const items = [
  { value: "open", label: "Open" },
  { value: "done", label: "Done" },
] as const;`;

const app = (script: string, body: string) =>
  `<script lang="ts">
import { Tabs } from "@aurora/svelte/tabs";
${script}
</script>

${body}
`;

/** Every way to read an item, on items that need no `getKey` and `getLabel`. */
const compiles: Record<string, string> = {
  options: app(
    `import Inbox from "@lucide/svelte/icons/inbox";
${OPTIONS}
let value = $state("open");`,
    `<Tabs
  aria-label="Jobs"
  {items}
  getKey={(item) => item.value}
  getLabel={(item) => item.label}
  getCount={(item) => item.count}
  getCountLabel={(item) => \`\${item.count} jobs\`}
  getDisabled={(item) => item.count === 0}
  getIcon={(item) => (item.count ? Inbox : undefined)}
  itemProps={(item) => ({ id: item.value })}
  panelProps={(item) => ({ class: item.label })}
  onValueChange={(next) => next.toUpperCase()}
  bind:value
>
  {#snippet panel(item)}{item.label}{/snippet}
</Tabs>`,
  ),
  own: app(
    `${OWN}
let value = $state("open");`,
    `<Tabs
  aria-label="Jobs"
  {items}
  getKey={(item) => item.id}
  getLabel={(item) => item.title}
  getCount={(item) => item.jobs}
  bind:value
>
  {#snippet panel(item)}{item.title}{/snippet}
</Tabs>`,
  ),
  literal: app(
    `${LITERAL}
let value = $state<"open" | "done">("open");
const pick = (next: "open" | "done") => next;`,
    `<Tabs aria-label="Jobs" {items} bind:value onValueChange={(next) => pick(next)} />`,
  ),
  deprecated: app(
    `const tabs = [{ id: "open", label: "Open", count: 2 }];
let value = $state("open");`,
    `<Tabs aria-label="Jobs" {tabs} bind:value onValueChange={(next) => next.toUpperCase()} />`,
  ),
};

/** One line taken out of a call that compiles, so nothing else can be the error. */
const without = (code: string, line: string) => {
  if (!code.includes(line)) throw new Error(`no such line: ${line}`);
  return code.replace(line, "");
};

/** What must stay an error, with a word its message holds. */
const refused: Record<string, { code: string; says: string }> = {
  "no-key": {
    code: without(compiles["own"]!, "  getKey={(item) => item.id}\n"),
    says: "TabsProps",
  },
  "undefined-key": {
    code: compiles["own"]!.replace(
      "getKey={(item) => item.id}",
      "getKey={undefined}",
    ),
    says: "undefined",
  },
  "no-name": {
    code: without(compiles["options"]!, '  aria-label="Jobs"\n'),
    says: "TabsProps",
  },
  "wrong-field": {
    code: app(
      OPTIONS,
      `<Tabs aria-label="Jobs" {items} getCount={(item) => item.jobs} />`,
    ),
    says: "jobs",
  },
  "wrong-value": {
    code: app(LITERAL, `<Tabs aria-label="Jobs" {items} value="closed" />`),
    says: "closed",
  },
};

describe("a call of Tabs", () => {
  let dir: string;
  /** The errors by file, without the extension. */
  const errors = new Map<string, string[]>();

  const snippets: Record<string, string> = Object.fromEntries(
    entry.controls!["variant"]!.type === "select"
      ? entry.controls!["variant"]!.options.map((variant) => [
          `snippet-${variant}`,
          snippetFor(entry, { variant, value: "uebersicht" }),
        ])
      : [],
  );

  beforeAll(() => {
    mkdirSync(join(DOCS, "test-results"), { recursive: true });
    dir = mkdtempSync(join(DOCS, "test-results/tabs-types-"));
    const files = {
      ...snippets,
      ...compiles,
      ...Object.fromEntries(
        Object.entries(refused).map(([name, { code }]) => [name, code]),
      ),
    };
    for (const [name, code] of Object.entries(files))
      writeFileSync(join(dir, `${name}.svelte`), code);
    writeFileSync(
      join(dir, "tsconfig.json"),
      JSON.stringify({
        extends: "../../../../packages/svelte/tsconfig.json",
        compilerOptions: { types: ["vite/client"] },
        include: ["./*.svelte"],
        exclude: [],
      }),
    );
    let out: string;
    try {
      out = execFileSync(
        "pnpm",
        [
          "exec",
          "svelte-check",
          "--tsconfig",
          join(dir, "tsconfig.json"),
          "--output",
          "machine",
          "--threshold",
          "error",
        ],
        // The hook's own limit cannot interrupt a synchronous call.
        { cwd: DOCS, encoding: "utf8", timeout: 100_000 },
      );
    } catch (err) {
      out = String((err as { stdout?: string }).stdout ?? err);
    }
    // The check itself ran: without this line an empty list would prove nothing.
    expect(out).toMatch(/ COMPLETED [1-9]\d* FILES /);
    for (const line of out.split("\n")) {
      const hit = /^\d+ ERROR "[^"]*?([\w-]+)\.svelte" (.*)$/.exec(line);
      if (hit?.[1]) errors.set(hit[1], [...(errors.get(hit[1]) ?? []), hit[2]!]);
    }
  }, 120_000);

  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("the Atlas's snippets compile as they are pasted", () => {
    expect(Object.keys(snippets).length).toBeGreaterThan(0);
    for (const name of Object.keys(snippets))
      expect(errors.get(name) ?? [], name).toEqual([]);
  });

  it.each(Object.keys(compiles))(
    "every accessor knows its item: %s",
    (name) => {
      expect(errors.get(name) ?? []).toEqual([]);
    },
  );

  it.each(Object.entries(refused))("refused: %s", (name, { says }) => {
    expect((errors.get(name) ?? []).join("\n")).toContain(says);
  });
});
