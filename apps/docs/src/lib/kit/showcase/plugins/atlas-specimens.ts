// virtual:atlas-specimens and virtual:atlas-specimens-eager: the specimen
// globs of the registries (registry.ts lazy, registry-eager.ts eager), written
// from the config's `specimens` so the Atlas code names no path of its own.
//
// Vite transforms `import.meta.glob` in a virtual module too, but only with
// root-relative patterns ("/…"). `base: "/"` keys each file by its path
// relative to the Atlas root, the key a glob written in a module of that
// folder gets: registry-keys.ts (`globKey`, `keyFile`) is unchanged.
//
// Two modules, not one: an eager glob imports every specimen statically, and
// the page's lazy registry must not carry them.
import { relative } from "node:path";
import type { Plugin } from "vite";

const LAZY = "virtual:atlas-specimens";
const EAGER = "virtual:atlas-specimens-eager";

/** A glob of the config (absolute) as a root-relative pattern ("/…", posix). */
export function rootGlob(root: string, glob: string): string {
  const neg = glob.startsWith("!");
  const rel = relative(root, neg ? glob.slice(1) : glob).replace(/\\/g, "/");
  return (neg ? "!" : "") + "/" + rel;
}

/** The module's code: one literal glob call over `specimens`. */
export function specimensModule(
  root: string,
  specimens: string[],
  eager: boolean,
): string {
  const globs = JSON.stringify(specimens.map((g) => rootGlob(root, g)));
  const opts = eager ? `{ eager: true, base: "/" }` : `{ base: "/" }`;
  return `export const ${eager ? "eager" : "lazy"} = import.meta.glob(${globs}, ${opts});\n`;
}

export function atlasSpecimens(opts: {
  /** The Atlas app's folder (Vite's root). */
  root: string;
  /** Absolute globs of the specimen files. */
  specimens: string[];
}): Plugin {
  return {
    name: "atlas:specimens",
    resolveId(id) {
      return id === LAZY || id === EAGER ? "\0" + id : null;
    },
    load(id) {
      if (id === "\0" + LAZY)
        return specimensModule(opts.root, opts.specimens, false);
      if (id === "\0" + EAGER)
        return specimensModule(opts.root, opts.specimens, true);
      return null;
    },
  };
}
