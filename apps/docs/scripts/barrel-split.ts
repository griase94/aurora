/**
 * Imports of a barrel, rewritten to the modules that define each name (HP-2).
 *
 * `handbuch/generated.ts` re-exports the datasets, one module each. Storybook
 * builds with `strictExecutionOrder`, so a chunk that imports ANY name from a
 * re-export barrel calls the barrel's initialiser, which initialises every
 * module behind it: the Welcome page, which reads only the titles, still loaded
 * usage, changelog, tokens and the rest. The bundler cannot see around that, so
 * this Vite plugin (applied in .storybook/main.ts, before Svelte) rewrites
 *
 *     import { currentCitation, type TokenRow } from "./generated";
 * into
 *     import { currentCitation } from "/abs/handbuch/data/citations";
 *     import type { TokenRow } from "/abs/handbuch/generated";
 *
 * so a block imports exactly the dataset module it reads. Source files keep
 * importing the barrel (one place to name a dataset; the tests and scripts use
 * it too). A way of importing the barrel that cannot be split fails the build.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

/** `name → absolute module path (no extension)` from the barrel's `export { … } from "./x"` lines. */
export function barrelMap(barrelFile: string): Map<string, string> {
  const source = readFileSync(barrelFile, "utf8");
  const map = new Map<string, string>();
  for (const m of source.matchAll(
    /^export\s*\{([^}]*)\}\s*from\s*["']([^"']+)["']/gm,
  )) {
    const target = resolve(dirname(barrelFile), m[2]!);
    for (const spec of m[1]!.split(",")) {
      const name = spec.trim();
      if (name && !name.startsWith("type ")) map.set(name, target);
    }
  }
  return map;
}

/** What a file may not do with the barrel: the build fails instead of loading every dataset. */
export class BarrelSplitError extends Error {}

/**
 * The code with every import from the barrel split per defining module, or
 * null when it has none (or nothing to split). A way of reaching the barrel
 * that cannot be split throws a BarrelSplitError: it would pull every dataset
 * into its importer (Storybook's strict execution order), and a silent "leave
 * it whole" is how a component page ends up loading all of them. Unsplittable:
 * a name the barrel's map does not know, a default or namespace import,
 * `export … from` the barrel, and the barrel imported by a non-relative
 * specifier (an alias).
 */
export function splitBarrelImports(
  code: string,
  id: string,
  barrel: string,
  map: Map<string, string>,
): string | null {
  const barrelNoExt = barrel.replace(/\.ts$/, "");
  const isBarrel = (spec: string) =>
    spec.startsWith(".")
      ? resolve(dirname(id), spec).replace(/\.(?:ts|js)$/, "") === barrelNoExt
      : /(?:^|\/)handbuch\/generated(?:\.(?:ts|js))?$/.test(spec);
  const refuse = (why: string): never => {
    throw new BarrelSplitError(
      `${id}: ${why}. Import the dataset's own module (handbuch/data/<name>) or add the name to handbuch/generated.ts, so the page ships only the datasets it reads (HP-2)`,
    );
  };
  let changed = false;
  const out = code.replace(
    /\b(import|export)(\s+type)?\b([\w$\s{},*]*?)\bfrom\s*(["'])([^"']+)\4\s*;?/g,
    (
      statement,
      kind: string,
      type: string | undefined,
      head: string,
      _q,
      spec: string,
    ) => {
      if (!isBarrel(spec) || type) return statement;
      if (!spec.startsWith("."))
        return refuse(`imports the datasets barrel by "${spec}"`);
      const named = /^\s*\{([^}]*)\}\s*$/.exec(head);
      if (kind !== "import" || !named)
        return refuse(
          `${kind === "export" ? "re-exports from" : "imports as a whole"} the datasets barrel (${statement.trim()})`,
        );
      const byModule = new Map<string, string[]>();
      const types: string[] = [];
      for (const raw of named[1]!.split(",")) {
        const item = raw.trim();
        if (!item) continue;
        if (item.startsWith("type ")) {
          types.push(item.slice(5).trim());
          continue;
        }
        const name = item.split(/\s+as\s+/)[0]!.trim();
        const module = map.get(name);
        if (!module)
          return refuse(
            `imports "${name}", which the barrel does not map to a dataset module`,
          );
        byModule.set(module, [...(byModule.get(module) ?? []), item]);
      }
      changed = true;
      const parts = [...byModule].map(
        ([module, list]) => `import { ${list.join(", ")} } from "${module}";`,
      );
      if (types.length)
        parts.push(
          `import type { ${types.join(", ")} } from "${barrelNoExt}";`,
        );
      return parts.join(" ");
    },
  );
  return changed ? out : null;
}

/** The Vite plugin: splits the barrel's imports in the docs app's own sources. */
export function splitBarrel(barrel: string) {
  const map = barrelMap(barrel);
  return {
    name: "aurora-split-handbook-barrel",
    enforce: "pre" as const,
    transform(
      this: { error(message: string): never },
      code: string,
      id: string,
    ) {
      const file = id.split("?")[0]!;
      if (!/\.(?:svelte|ts|tsx|js|mdx)$/.test(file)) return null;
      if (file === barrel || file.includes("/node_modules/")) return null;
      if (!code.includes("generated")) return null;
      try {
        const next = splitBarrelImports(code, file, barrel, map);
        return next === null ? null : { code: next, map: null };
      } catch (e) {
        if (e instanceof BarrelSplitError) return this.error(e.message);
        throw e;
      }
    },
  };
}
