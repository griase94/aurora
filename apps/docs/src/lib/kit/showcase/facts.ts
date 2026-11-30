// What kit:gen states about a component, joined into its entry on load.
//
// A specimen writes only what is Atlas's own (stage, controls, demos,
// matrix, rules, tile). Its purpose, anatomy, keyboard map, dated gaps, tokens
// and related components are the Handbuch's facts (parameters.kit, read by
// apps/docs/scripts/kit-index.ts into generated/kit-components.json): one source, so the
// two sites never disagree. An entry that sets one of these
// fields overrides it, for a German overlay or a showcase-only wording.
// Loaded with the first entry, never in the first load.
import facts from "virtual:kit-facts";
import type { ShowcaseEntry } from "./contract";

/** plugins/showcase-index.ts SLUG_KEY: not imported, that module is build-time only (node:fs). */
const SLUG_KEY = "slug:";

export function withKitFacts(entry: ShowcaseEntry): ShowcaseEntry {
  const f = facts[entry.source] ?? facts[SLUG_KEY + entry.id];
  if (!f) return entry;
  const keys =
    entry.a11y?.keys ??
    f.keys.map((k) => ({ keys: k.keys, effect: { en: k.effect } }));
  const gaps =
    entry.a11y?.gaps ??
    f.gaps.map((g) => ({
      date: g.date,
      what: { en: g.what },
      ...(g.where ? { ticket: g.where } : {}),
    }));
  return {
    ...entry,
    summary: entry.summary ?? (f.purpose ? { en: f.purpose } : entry.summary),
    anatomy:
      entry.anatomy ??
      f.anatomy.map((a) => ({
        n: a.n,
        label: { en: a.label },
        selector: a.selector,
      })),
    tokens: entry.tokens ?? f.tokens,
    related: entry.related ?? f.related,
    ...(entry.a11y || keys.length || gaps.length
      ? { a11y: { ...entry.a11y, keys, gaps } }
      : {}),
  };
}
