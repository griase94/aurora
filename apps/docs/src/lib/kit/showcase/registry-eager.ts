// Every entry, loaded at once. Only for build-time work (the manifest pass
// and its index check) and tests; the page itself loads entries lazily
// through registry.ts.
import type { ShowcaseEntry } from "./contract";
import { eager as mods } from "virtual:atlas-specimens-eager";
import { METAS, keyFile } from "./registry";
import { withKitFacts } from "./facts";

const byFile = new Map(
  Object.entries(mods).map(([k, m]) => [keyFile(k), m.entry]),
);

/** Every entry, in index order. */
export const ENTRIES: ShowcaseEntry[] = METAS.map((m) => {
  const e = byFile.get(m.file);
  if (!e) throw new Error(`${m.file}: indexed but not loadable`);
  return withKitFacts(e);
});
