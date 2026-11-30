// @vitest-environment node
/**
 * SSR smoke: every public entry of the package loads in Node with no DOM,
 * and every component family renders on the server.
 *
 * Each entry named in `package.json#exports` is imported here (a wildcard
 * such as `./locales/*` for every directory it matches), so a module that
 * touches `window`, `document` or `localStorage` at load time fails.
 * Then every showcase entry (playground, demos, rules, matrix, tile,
 * poster) is rendered with `svelte/server`, inside a provider, so a
 * component that reads the DOM during render fails too.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { render } from "svelte/server";
import ts from "typescript";
import { defaultArgs } from "../../../../../apps/docs/src/lib/kit/showcase/contract.js";
import GoldenHost from "./GoldenHost.test.svelte";

const PKG = resolve(__dirname, "../../..");
const manifest = JSON.parse(
  readFileSync(resolve(PKG, "package.json"), "utf8"),
) as {
  exports: Record<string, string | { svelte?: string; default?: string }>;
};

/**
 * A wildcard entry (`./locales/*`) stands for every directory its pattern
 * matches: `./locales/de` is `src/lib/locales/de/index.ts`, and so on.
 */
function expand(name: string, file: string): { name: string; file: string }[] {
  if (!name.includes("*")) return [{ name, file }];
  const [head, tail] = file.split("*") as [string, string];
  return readdirSync(resolve(PKG, head))
    .filter((dir) => {
      try {
        return statSync(resolve(PKG, head + dir + tail)).isFile();
      } catch {
        return false;
      }
    })
    .map((dir) => ({ name: name.replace("*", dir), file: head + dir + tail }));
}

/** Every code entry (stylesheets aside, wildcards expanded), with its source file. */
const entries = Object.entries(manifest.exports)
  .map(([name, target]) => {
    const file =
      typeof target === "string" ? target : (target.svelte ?? target.default);
    return { name, file };
  })
  .filter(
    (e): e is { name: string; file: string } =>
      !!e.file && /\.(ts|js|svelte)$/.test(e.file),
  )
  .flatMap((e) => expand(e.name, e.file));

const sources = import.meta.glob([
  "../**/*.ts",
  "!../**/*.test.ts",
  "!../**/*.d.ts",
]);

const showcases = import.meta.glob("../components/ui/**/*.showcase.svelte", {
  eager: true,
}) as Record<
  string,
  { entry?: Parameters<typeof defaultArgs>[0] & { id: string } }
>;

/**
 * Showcases whose specimen (not the component) reads SvelteKit's `page` from
 * `$app/state`, which only SvelteKit's own server runtime provides.
 */
const SPECIMEN_NEEDS_KIT: Record<string, string> = {
  "filter-chips": "the specimen reads `page.url` from `$app/state`",
  "list-head": "the specimen reads `page.url` from `$app/state`",
};

/** Every source file of the package (tests, stories and demos aside). */
function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name !== "node_modules") sourceFiles(p, out);
    } else if (
      /\.(ts|js|svelte)$/.test(name) &&
      !/\.(test|spec|stories)\.|\.demo\.svelte$|\.d\.ts$/.test(name)
    )
      out.push(p);
  }
  return out;
}

describe("SSR smoke: dev-only code runs outside Vite", () => {
  it("reads DEV from esm-env, never import.meta.env (undefined in plain Node)", () => {
    const lib = resolve(__dirname, "..");
    const found = sourceFiles(lib)
      .filter((f) => /import\.meta\.env\b/.test(readFileSync(f, "utf8")))
      .map((f) => relative(lib, f));
    expect(found).toEqual([]);
  });
});

/**
 * `typeof window` (or `document`, `navigator`) outside any function: a
 * check that runs when the module loads. That is the environment question,
 * which `BROWSER` from esm-env answers at build time; inside functions,
 * effects and event code `typeof document` stays, as a runtime capability
 * check (ADR L003).
 */
function moduleLevelTypeofs(code: string): number[] {
  const sf = ts.createSourceFile("x.ts", code, ts.ScriptTarget.Latest, true);
  const lines: number[] = [];
  const visit = (node: ts.Node, inFunction: boolean) => {
    const fn =
      inFunction ||
      ts.isFunctionLike(node) ||
      ts.isClassStaticBlockDeclaration(node);
    if (
      !fn &&
      ts.isTypeOfExpression(node) &&
      ts.isIdentifier(node.expression) &&
      ["window", "document", "navigator"].includes(node.expression.text)
    )
      lines.push(sf.getLineAndCharacterOfPosition(node.getStart()).line + 1);
    ts.forEachChild(node, (child) => visit(child, fn));
  };
  visit(sf, false);
  return lines;
}

describe("SSR smoke: module-level environment checks read esm-env", () => {
  it("finds the check in a fixture and only at module level", () => {
    expect(
      moduleLevelTypeofs(
        'const w = typeof window !== "undefined";\nfunction f() { return typeof document; }',
      ),
    ).toEqual([1]);
  });

  it("no module of the package asks `typeof window` when it loads", () => {
    const lib = resolve(__dirname, "..");
    const found = sourceFiles(lib)
      .filter((f) => f.endsWith(".ts"))
      .flatMap((f) =>
        moduleLevelTypeofs(readFileSync(f, "utf8")).map(
          (line) => `${relative(lib, f)}:${line}`,
        ),
      );
    expect(found).toEqual([]);
  });
});

describe("SSR smoke: the package in Node without a DOM", () => {
  it("knows the public entries, the language packs among them", () => {
    expect(entries.length).toBeGreaterThan(40);
    const names = entries.map((e) => e.name);
    for (const lang of ["en", "de", "de-engines"])
      expect(names).toContain(`./locales/${lang}`);
  });

  for (const { name, file } of entries) {
    it(`loads ${name}`, async () => {
      const key = `..${file.replace(/^\.\/src\/lib/, "")}`;
      // Vite names a file beside this one `./x`, not `../locales/x`.
      const load =
        sources[key] ?? sources[key.replace(/^\.\.\/locales\//, "./")];
      if (!load) {
        // Entries outside src/lib (the tokens package, `./package.json`) have
        // no code of this package to load.
        expect(file.startsWith("./src/lib/")).toBe(false);
        return;
      }
      const mod = await load();
      expect(Object.keys(mod as object).length).toBeGreaterThan(0);
    });
  }

  const cases = Object.values(showcases)
    .map((m) => m.entry)
    .filter((e): e is NonNullable<typeof e> => !!e?.id)
    .sort((a, b) => a.id.localeCompare(b.id));

  for (const entry of cases) {
    if (SPECIMEN_NEEDS_KIT[entry.id]) continue;
    it(`renders ${entry.id} on the server`, () => {
      const { body } = render(GoldenHost, {
        props: { entry: entry as never, args: defaultArgs(entry) },
      });
      expect(body.length).toBeGreaterThan(0);
    });
  }
});
