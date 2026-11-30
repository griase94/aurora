/**
 * The layer grows with the data, by rule, with no switch per screen.
 *
 * | Tier    | `totalAll`                         | Shows                          |
 * |---------|------------------------------------|--------------------------------|
 * | quiet   | below 10                           | the list only                  |
 * | search  | 10 to 39                           | search and the quick chip row  |
 * | facets  | 40 to 199                          | plus facet triggers and sort   |
 * | full    | 200 and up, or 10+ with views      | plus views, continuation, sum  |
 *
 * `totalAll` is the unfiltered count in the current scope, so filtering down
 * to zero never demotes the tier (the search field cannot vanish under the
 * person who just typed into it). A def may force a tier. A quiet list that
 * is filtered all the same (a link, a bookmark, a view) shows as `search`,
 * so the filter is visible and has its reset (the controller decides it).
 */

import type { ListQueryDef, QueryTier, SearchFieldDef } from "../../../engines/query/types.js";

export const TIER_SEARCH_FROM = 10;
export const TIER_FACETS_FROM = 40;
export const TIER_FULL_FROM = 200;

const ORDER: readonly QueryTier[] = ["quiet", "search", "facets", "full"];

export function tierFor(
  totalAll: number,
  def: { tier?: QueryTier; views?: readonly unknown[] },
): QueryTier {
  if (def.tier) return def.tier;
  if (totalAll < TIER_SEARCH_FROM) return "quiet";
  // Declared views are the shortcut rare board users rely on, so they promote
  // any list past quiet straight to full.
  if (totalAll >= TIER_FULL_FROM || (def.views?.length ?? 0) > 0) return "full";
  if (totalAll < TIER_FACETS_FROM) return "search";
  return "facets";
}

/** `atLeast(tier, "facets")`: does this tier show what `min` shows? */
export function atLeast(tier: QueryTier, min: QueryTier): boolean {
  return ORDER.indexOf(tier) >= ORDER.indexOf(min);
}

/** Default hint ranks by field kind: what a typed value tells the person most. */
const HINT_RANK: Record<SearchFieldDef["kind"], number> = {
  id: 0,
  money: 20,
  date: 30,
  text: 40,
};

/**
 * The searched fields in hint order (rank, then declaration), each once:
 * the full labels, or with `short` the hint's own word („Person“).
 */
export function hintLabels(
  def: Pick<ListQueryDef, "search">,
  opts: { short?: boolean } = {},
): string[] {
  const fields = (def.search?.fields ?? [])
    .map((f, i) => ({ f, i, rank: f.hint?.rank ?? HINT_RANK[f.kind] }))
    .sort((a, b) => a.rank - b.rank || a.i - b.i);
  const out: string[] = [];
  for (const { f } of fields) {
    const label = opts.short ? (f.hint?.label ?? f.label) : f.label;
    if (!out.includes(label)) out.push(label);
  }
  return out;
}

/**
 * The search field's scope hint, built from the declared fields only
 * ("Name, E-Mail, Telefon"), in hint order, so a placeholder can never
 * promise a field the search does not look in. The field's description
 * („Sucht in …“) and its title carry it whole.
 */
export function scopeHint(def: Pick<ListQueryDef, "search">): string {
  return hintLabels(def).join(", ");
}

/**
 * The placeholder before the field is measured (the server render): as
 * many leading hint words as fit {@link PLACEHOLDER_MAX} characters, the
 * narrowest field at `md:text-lead` (measured: 32 characters).
 */
export const PLACEHOLDER_MAX = 32;

export function placeholderHint(def: Pick<ListQueryDef, "search">): string {
  return fitPlaceholder(hintLabels(def, { short: true }), (t) => t.length <= PLACEHOLDER_MAX);
}

/**
 * The placeholder that `fits`: every label when they all fit, else the
 * longest run of leading labels that does, with no trailing „…“ (two reviewers read it as text cut off). The field's title and its description
 * („Sucht in …“) name every searched field. "" when not even the first label
 * fits: the field then says „Suchen …“.
 */
export function fitPlaceholder(
  labels: readonly string[],
  fits: (text: string) => boolean,
): string {
  let out = "";
  for (const label of labels) {
    const next = out ? `${out}, ${label}` : label;
    if (!fits(next)) break;
    out = next;
  }
  return out;
}
