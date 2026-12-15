// The kit's known gaps, shown honestly on #/status and on each component page.
//
// One source: the dated gaps each Handbuch page records in parameters.kit
// (knownIssues, kind "gap"), read by kit:gen into kit-components.json. The
// 29.09 showcase kept its own hand-typed list here; by the wave-2 merges most
// of it was fixed or had become an owner decision (the pink controls, the
// Night expense colour), so a second list could only drift. A gap the
// showcase finds is filed on the component's Handbuch page, where both sites
// read it. Loaded with the pages that show it, never in the first load.
// Internal builds only: the public build swaps this file for
// findings-public.ts (atlas-config.ts `publicStubs`).
import facts from "virtual:kit-facts";
import type { Loc } from "./contract";

export interface Finding {
  id: string;
  what: Loc;
  /** Where it is, as the Handbuch page wrote it (a path:line, an issue or a PR). */
  where: string;
  /** The component's name, linked to its page by `on`. */
  component: string;
  /** Component ids (kit:gen slugs) it belongs to. */
  on: string[];
  date: string;
}

// The record keys every component twice (by source file and by slug, see
// buildFacts), so it is read once per slug: a gap listed twice crashed
// #/status on a duplicate each key.
const BY_SLUG = new Map(Object.values(facts).map((f) => [f.slug, f]));

export const KNOWN_GAPS: Finding[] = [...BY_SLUG.values()]
  .flatMap((f) =>
    f.gaps.map((g, i) => ({
      id: `${f.slug}-${i + 1}`,
      date: g.date,
      what: { en: g.what },
      where: g.where,
      component: f.name,
      on: [f.slug],
    })),
  )
  .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));

/**
 * Gaps for a page with no entry (a stub). An entry's page already carries its
 * gaps through the joined facts (facts.ts), so it never asks here.
 */
export function findingsFor(id: string): Finding[] {
  return KNOWN_GAPS.filter((f) => f.on.includes(id));
}
