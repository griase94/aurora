/**
 * Access to `apps/docs/src/lib/kit/generated/*.json` that survives their absence.
 *
 * Those files are produced by `pnpm kit:gen` and are GITIGNORED, so on a
 * fresh clone they do not exist. A plain `import … from "../generated/x.json"`
 * would then fail `pnpm typecheck` and `pnpm build` — in the `unit-and-types`
 * CI job, which has no reason to run the generator — and the site would be
 * un-buildable for everyone who had not run one command first.
 *
 * `import.meta.glob` has the property we need: no match is an empty object, not
 * an error. The site therefore degrades to an honest "not generated yet"
 * instead of breaking, and that is also what a reviewer sees if the generator
 * silently produced nothing.
 *
 * ONE DATASET, ONE GLOB, ONE PURE READ, ONE CHUNK (HP-2). The glob used to
 * match every JSON in the folder, so each docs page that imported this module
 * carried all of them, including the two the Handbook never reads
 * (`kit-components`, the Atlas's record, and `kit-callers`): 1010 KB of JS on
 * every page. Each dataset is now its own module under ./data/ (a name, one
 * glob, one pure read, and the functions that read it) and this file only
 * re-exports them. Splitting the modules was not enough: the globs are eager,
 * and the bundler merged every eager JSON into one 402 KB chunk that a dozen
 * blocks imported. Storybook's build therefore names an output chunk after each
 * `generated/kit-<name>.json` (`DATASET_CHUNKS` in .storybook/main.ts), so a
 * block ships the datasets it imports and no others. This barrel serves the
 * SVELTE blocks, which read a dataset synchronously at import (an eager load).
 * The React doc blocks (.storybook/blocks) read the datasets lazily, one
 * `import.meta.glob` load per dataset, but share THIS contract: they import
 * the row types from ./data/types and the citation rewrite from
 * ./data/rewrite-citations, so a row shape changes in one place.
 * `tests/unit/kit-generated-split.test.ts` holds the source shape (no wildcard
 * glob, no top-level work on a dataset) and
 * `apps/docs/scripts/check-handbook-budgets.mjs` holds the built result (one
 * dataset per chunk, none in the preview entry, none on the Welcome page that
 * only a component page reads).
 */

export type {
  ApiCharterData,
  ChangelogRow,
  ChooseMissing,
  ChooseRow,
  ContrastRow,
  IconRow,
  StatusRow,
  TitleRow,
  TokenRow,
  UsageRow,
} from "./data/types";
export { apiCharter } from "./data/api";
export { changelog } from "./data/changelog";
export { choose, chooseMissing } from "./data/choose";
export { citations, currentCitation } from "./data/citations";
export { contrast } from "./data/contrast";
export { icons } from "./data/icons";
export { status } from "./data/status";
export { docsIdFor, servedDocsId, titles } from "./data/titles";
export { tokens } from "./data/tokens";
