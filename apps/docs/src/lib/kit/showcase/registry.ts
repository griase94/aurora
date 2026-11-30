// Every entry, found by a glob of `*.showcase.svelte` beside its component.
// Adding a file is the whole registration.
//
// The glob is LAZY: the index (virtual:showcase-index) carries each entry's
// light half, read at build time, and a page or tile imports the entry itself
// only when it is on screen. The first load carries the chrome and the index.
import index from "virtual:showcase-index";
import type { EntryMeta } from "./plugins/showcase-index";
import type { ShowcaseEntry } from "./contract";
import { GROUPS } from "./groups";
import { globKey } from "./registry-keys";

export { globKey, keyFile } from "./registry-keys";

type Mod = { entry: ShowcaseEntry };
// Aurora's own components only, in its workspace package. An
// application's specimens are its own (its workshop shows them).
const loaders = import.meta.glob<Mod>([
  "../../../../../../packages/svelte/src/lib/components/**/*.showcase.svelte",
]);

const order = new Map(GROUPS.map((g, i) => [g.id as string, i]));

export const METAS: EntryMeta[] = [...index.entries].sort(
  (a, b) =>
    (order.get(a.group) ?? 99) - (order.get(b.group) ?? 99) ||
    a.title.localeCompare(b.title),
);
export const META_BY_ID = new Map(METAS.map((m) => [m.id, m]));
export const META_BY_SOURCE = new Map(METAS.map((m) => [m.source, m]));

const cache = new Map<string, ShowcaseEntry>();
const pending = new Map<string, Promise<ShowcaseEntry>>();

function key(m: EntryMeta): string {
  return globKey(m.file);
}

/** The entry if it is loaded already, else undefined. */
export function loadedEntry(id: string): ShowcaseEntry | undefined {
  return cache.get(id);
}

/**
 * The entry, or a promise of it. A loaded entry comes back synchronously, so
 * an `{#await}` over it renders at once instead of flashing its pending state.
 */
export function entryFor(id: string): ShowcaseEntry | Promise<ShowcaseEntry> {
  const hit = cache.get(id);
  if (hit) return hit;
  return loadEntry(id);
}

export function loadEntry(id: string): Promise<ShowcaseEntry> {
  const hit = cache.get(id);
  if (hit) return Promise.resolve(hit);
  const p = pending.get(id);
  if (p) return p;
  const m = META_BY_ID.get(id);
  const load = m ? loaders[key(m)] : undefined;
  if (!m || !load)
    return Promise.reject(new Error(`No showcase entry "${id}"`));
  const q = Promise.all([load(), import("./facts")]).then(([mod, facts]) => {
    const entry = facts.withKitFacts(mod.entry);
    cache.set(id, entry);
    pending.delete(id);
    return entry;
  });
  pending.set(id, q);
  return q;
}
