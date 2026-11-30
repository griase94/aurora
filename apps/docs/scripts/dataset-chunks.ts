/**
 * Which generated dataset lives in which output chunk, judged by the modules a
 * chunk contains (HP-2), not by how the minifier prints the data.
 *
 * Every dataset (`kit/generated/kit-<name>.json` and its reader
 * `kit/handbuch/data/<name>.ts`) must sit in its own `kit-data-<name>-<hash>.js`
 * chunk (DATASET_CHUNKS in .storybook/main.ts). A dataset that lands in the
 * preview entry or a page chunk is loaded by every reader of that chunk, and
 * the text of a build cannot reliably say so: Rolldown prints a large JSON as
 * JSON.parse(`…`) with quoted keys and a small one as an object literal with
 * bare keys. The module ids of the bundle can. `datasetChunkGuard` (a Vite
 * plugin, applied in main.ts) fails the build on a misplaced dataset;
 * apps/docs/scripts/check-handbook-budgets.mjs reads the built text as a second
 * line.
 */

/** `kit/generated/kit-<name>.json` or `kit/handbuch/data/<name>.ts` → the dataset's name. */
export function datasetOf(id: string): string | null {
  const m =
    /\/kit\/generated\/kit-([\w-]+)\.json(?:\?.*)?$|\/kit\/handbuch\/data\/(?!pick\b|types\b)([\w-]+)\.ts$/.exec(
      id.replace(/^\0/, ""),
    );
  return m?.[1] ?? m?.[2] ?? null;
}

export interface ChunkModules {
  fileName: string;
  moduleIds: readonly string[];
}

/** One line per chunk whose datasets are not exactly its own. */
export function misplacedDatasets(chunks: readonly ChunkModules[]): string[] {
  const problems: string[] = [];
  for (const chunk of chunks) {
    const found = [
      ...new Set(
        chunk.moduleIds.map(datasetOf).filter((n): n is string => n !== null),
      ),
    ].sort();
    if (!found.length) continue;
    const own = /(?:^|\/)kit-data-([\w-]+?)-[\w-]{8}\.js$/.exec(
      chunk.fileName,
    )?.[1];
    // The Atlas's record is not a Handbook dataset: no chunk may carry it.
    if (found.includes("components"))
      problems.push(
        `${chunk.fileName} carries kit-components.json, the Atlas's record, which the Handbook never reads`,
      );
    const stray = found.filter((n) => n !== "components" && n !== own);
    if (stray.length)
      problems.push(
        own === undefined
          ? `${chunk.fileName} carries the ${stray.join(" and ")} dataset: every dataset is its own kit-data-<name> chunk (DATASET_CHUNKS in .storybook/main.ts)`
          : `${chunk.fileName} carries ${stray.join(" and ")} besides ${own}: one chunk per dataset`,
      );
  }
  return problems;
}

/** A Vite/Rolldown plugin: a misplaced dataset fails the build that produced it. */
export function datasetChunkGuard() {
  return {
    name: "aurora-dataset-chunk-guard",
    generateBundle(
      this: { error(message: string): never },
      _options: unknown,
      bundle: Record<
        string,
        {
          type: string;
          fileName: string;
          moduleIds?: string[];
          modules?: Record<string, unknown>;
        }
      >,
    ) {
      const chunks = Object.values(bundle)
        .filter((o) => o.type === "chunk")
        .map((o) => ({
          fileName: o.fileName,
          moduleIds: o.moduleIds ?? Object.keys(o.modules ?? {}),
        }));
      const problems = misplacedDatasets(chunks);
      if (problems.length)
        this.error(`Handbook datasets (HP-2):\n  ${problems.join("\n  ")}`);
    },
  };
}
