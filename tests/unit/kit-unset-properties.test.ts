/**
 * A custom property the library reads without a fallback has a value.
 *
 * `background: var(--x)` with nobody setting `--x` is no error anywhere: the
 * browser drops the declaration and paints nothing. It happens when a hook
 * loses its default on the root while another file reads it bare, or when a
 * new read counts on a default that has gone. So every bare read under
 * packages/svelte is held against every name some package sets. A read that
 * means "nothing unless an app sets it" writes the nothing down:
 * `var(--x, none)`.
 *
 * It asks whether a name is set at all, not whether it is set where it is
 * read: a hook with a value in Dark only passes here.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { globSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const REPO = resolve(__dirname, "..", "..");

/** Set outside the packages, or left empty on purpose; each with its reason. */
const ELSEWHERE: { name: RegExp; why: string }[] = [
  {
    name: /^--(spacing|text-(sm|base)(--line-height)?)$/,
    why: "Tailwind's own theme sets it",
  },
  { name: /^--bits-/, why: "bits-ui sets it on the surface it places" },
  {
    name: /^--pressable-tint$/,
    why: "handed on to --_press-tint, whose reader has the fallback",
  },
  {
    name: /^--au-table-max-height$/,
    why: "read bare only in the table's `own` mode, which starts where an app sets it",
  },
];

/** The text without its comments, line numbers kept. */
function code(text: string): string {
  const blank = (c: string) => c.replace(/[^\n]/g, "");
  return text
    .replace(/\/\*[^]*?\*\//g, blank)
    .replace(/<!--[^]*?-->/g, blank)
    .replace(/(^|\s)\/\/.*$/gm, "$1");
}

/** The names a source sets: CSS, `style:--x`, `setProperty`, a quoted key, and `--${part}-x` in a template. */
function sets(text: string): { names: string[]; patterns: RegExp[] } {
  const names = [
    /(--[\w-]+)["'`]?\s*:/g,
    /style:(--[\w-]+)/g,
    /setProperty\(\s*["'`](--[\w-]+)/g,
    /@property\s+(--[\w-]+)/g,
  ].flatMap((re) => [...text.matchAll(re)].map((m) => m[1]!));
  const patterns = [
    ...text.matchAll(/(--[\w-]*(?:\$\{[^{}]+\}[\w-]*)+)["'`]?\s*:/g),
  ].map((m) => new RegExp(`^${m[1]!.replace(/\$\{[^{}]+\}/g, "[\\w-]+")}$`));
  return { names, patterns };
}

/** The names a source reads with no fallback, with their line: `var(--x)` and Tailwind's `bg-(--x)`. */
function bareReads(text: string): { name: string; line: number }[] {
  return [/var\(\s*(--[\w-]+)\s*\)/g, /-\((?:[a-z]+:)?(--[\w-]+)\)/g].flatMap(
    (re) =>
      [...text.matchAll(re)].map((m) => ({
        name: m[1]!,
        line: text.slice(0, m.index).split("\n").length,
      })),
  );
}

describe("custom properties", () => {
  it("reads sources the way the guard means them", () => {
    expect(
      sets("--a: 1; style:--b={x} setProperty('--c', v) { '--d': 1 }").names,
    ).toEqual(["--a", "--d", "--b", "--c"]);
    const [pattern] = sets("`--${type}-desc: ${x}`").patterns;
    expect(pattern?.test("--error-desc")).toBe(true);
    expect(pattern?.test("--error-mark")).toBe(false);
    expect(
      bareReads(
        "a { b: var(--x); c: var(--y, 0) }\nbg-(--z) max-h-(length:--w)",
      ),
    ).toEqual([
      { name: "--x", line: 1 },
      { name: "--z", line: 2 },
      { name: "--w", line: 2 },
    ]);
    expect(
      bareReads(code("/* var(--x) */ <!-- var(--y) -->\n// var(--z)")),
    ).toEqual([]);
  });

  const unset: string[] = [];
  const answersAll: string[] = [];
  beforeAll(() => {
    const names = new Set<string>();
    const patterns: RegExp[] = [];
    const reads: { at: string; name: string }[] = [];
    for (const file of globSync("packages/*/**/*.{css,svelte,ts,js,mjs,json}", {
      cwd: REPO,
      exclude: (name) =>
        /(^|\/)(node_modules|dist|\.svelte-kit|build)$/.test(String(name)),
    })) {
      // Records of names, not setters: a proof, a snapshot, a codemod's renames.
      if (/(^|\/)(proof|snapshots|__snapshots__|codemods)\//.test(file))
        continue;
      // A test or a story sets a hook to show it; that gives an app no value.
      if (/\.(test|spec|stories|showcase|demo)\./.test(file)) continue;
      const text = code(readFileSync(join(REPO, file), "utf8"));
      const found = sets(text);
      found.names.forEach((n) => names.add(n));
      if (!file.startsWith("packages/svelte/src/lib/")) continue;
      // The library's own templates only: the token generator writes `--${name}`,
      // which would answer for every name there is.
      patterns.push(...found.patterns);
      for (const r of bareReads(text))
        reads.push({ at: `${file}:${r.line}`, name: r.name });
    }
    answersAll.push(
      ...patterns.filter((p) => p.test("--no-such-name")).map(String),
    );
    for (const { at, name } of reads)
      if (
        !names.has(name) &&
        !patterns.some((p) => p.test(name)) &&
        !ELSEWHERE.some((e) => e.name.test(name))
      )
        unset.push(`${name} at ${at}`);
  }, 60_000);

  it("no template answers for every name", () => {
    expect(answersAll).toEqual([]);
  });

  it("every one the library reads without a fallback has a value", () => {
    expect(
      unset,
      "Read with no fallback and set nowhere, so the browser drops the declaration. " +
        "Give the property a value, write the fallback (`var(--x, none)`), or list it in ELSEWHERE with its reason.",
    ).toEqual([]);
  });
});
