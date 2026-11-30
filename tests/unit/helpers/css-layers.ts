import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { AURORA_LAYERS } from "../../../packages/svelte/src/lib/styles/layers";
import { REPO } from "./scan-roots";

/**
 * Tailwind's own compiler, found the way the build finds it: through the
 * Vite plugin the repository installs. No Vite server runs.
 */
const req = createRequire(
  createRequire(join(REPO, "package.json")).resolve("@tailwindcss/vite"),
);
const { compile } = req("@tailwindcss/node") as {
  compile: (
    css: string,
    opts: { base: string; onDependency: (path: string) => void },
  ) => Promise<{ build: (candidates: string[]) => string }>;
};

/**
 * Compile `source` (a stylesheet as written in `file`'s folder) with
 * Tailwind and return the layers in the order the CSS first names them, as a
 * statement or a block; a sublayer also names its parent.
 */
export async function compiledLayerOrder(
  source: string,
  file: string,
): Promise<string[]> {
  const compiler = await compile(source, {
    base: dirname(file),
    onDependency: () => {},
  });
  const css = compiler.build(["p-2", "bg-card"]);
  const order: string[] = [];
  for (const m of css.matchAll(/@layer\s+([^{;]+)[{;]/g)) {
    for (const raw of m[1]!.split(",")) {
      const parts = raw.trim().split(".");
      for (let i = 1; i <= parts.length; i++) {
        const n = parts.slice(0, i).join(".");
        if (!order.includes(n)) order.push(n);
      }
    }
  }
  return order;
}

/** The order the contract (styles/layers.ts) expects `compiledLayerOrder` to return. */
export const EXPECTED_LAYER_ORDER = AURORA_LAYERS.flatMap((l) =>
  // `aurora` takes its place where its first sublayer is named.
  l === "aurora.tokens" ? ["aurora", l] : [l],
);
