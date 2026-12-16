// virtual:atlas-facts, virtual:atlas-facts-detail and
// virtual:atlas-facts-maintainer: kit:gen's JSON as the Atlas's runtime reads
// it, from the config's `factsDir`, so the Atlas code names no path of its own.
//
// Each module eager-globs its files (a glob, not an import: a missing file is
// an empty match, not a build error) and exports one value per file. With
// `required` a missing file throws when the module runs ("run `pnpm kit:gen`
// first"), as this repository wants; without it the value is empty and an
// entry renders without its facts.
//
// Three modules, one per reader, so each file lands in the chunk that reads
// it, as before: the status in the first load (meta.ts), contrast and tokens
// with the pages that show them (detail.ts), the maintainer half only where
// maintainer.ts is imported (the public build swaps that file out, so its
// module is never loaded there).
import { join } from "node:path";
import type { Plugin } from "vite";
import { rootGlob } from "./atlas-specimens";

/** Each module's exports: export name → [kit:gen file stem, empty value]. */
export const FACT_MODULES = {
  "virtual:atlas-facts": { status: ["kit-status", "[]"] },
  "virtual:atlas-facts-detail": {
    contrast: ["kit-contrast", "[]"],
    tokens: ["kit-tokens", "[]"],
  },
  "virtual:atlas-facts-maintainer": {
    changelog: ["kit-changelog", "[]"],
    usage: ["kit-usage", "[]"],
    callers: ["kit-callers", "{}"],
  },
} as const satisfies Record<string, Record<string, readonly [string, string]>>;

export type FactModuleId = keyof typeof FACT_MODULES;

/** The module's code: one literal eager glob per file, and the flag. */
export function factsModule(
  root: string,
  factsDir: string,
  required: boolean,
  id: FactModuleId,
): string {
  const lines = [
    `export const factsRequired = ${required};`,
    `function fact(found, name, empty) {`,
    `  const rows = Object.values(found)[0];`,
    `  if (rows !== undefined) return rows;`,
    `  if (factsRequired) throw new Error(name + ".json is missing: run \`pnpm kit:gen\` first");`,
    `  return empty;`,
    `}`,
  ];
  for (const [name, [file, empty]] of Object.entries(FACT_MODULES[id])) {
    const glob = JSON.stringify(rootGlob(root, join(factsDir, `${file}.json`)));
    lines.push(
      `export const ${name} = fact(import.meta.glob(${glob}, { eager: true, import: "default" }), ${JSON.stringify(file)}, ${empty});`,
    );
  }
  return lines.join("\n") + "\n";
}

export function atlasFacts(opts: {
  /** The Atlas app's folder (Vite's root). */
  root: string;
  /** kit:gen's output folder (absolute). */
  factsDir: string;
  /** A missing file fails loudly (this repository) or reads as no facts. */
  required: boolean;
}): Plugin {
  const isFactModule = (id: string): id is FactModuleId =>
    Object.hasOwn(FACT_MODULES, id);
  return {
    name: "atlas:facts",
    resolveId(id) {
      return isFactModule(id) ? "\0" + id : null;
    },
    load(id) {
      if (!id.startsWith("\0")) return null;
      const name = id.slice(1);
      return isFactModule(name)
        ? factsModule(opts.root, opts.factsDir, opts.required, name)
        : null;
    },
  };
}
