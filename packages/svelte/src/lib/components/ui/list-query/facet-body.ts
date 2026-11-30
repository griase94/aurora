/**
 * The contract every facet body shares, so one body serves three hosts (a
 * popover, a FilterSheet section, the FacetRail) unchanged.
 *
 * A body never navigates. It reports a new value (or null to clear) and the
 * host decides: the popover and the rail commit at once, the phone sheet
 * collects every change into one draft and commits on „N Treffer anzeigen“.
 */

import type { Component } from "svelte";
import type { ListMessages } from "./messages.js";
import type {
  FacetDef,
  FacetKind,
  FacetOption,
  FacetValue,
  ListQueryContext,
} from "../../../engines/query/types.js";

export type FacetHost = "popover" | "sheet" | "rail";

export interface FacetBodyProps {
  /** The facet this body edits: its kind picks the body, its label names it. */
  facet: FacetDef;
  /** The facet's current value, or undefined while it is off. */
  value: FacetValue | undefined;
  /** Called with the new value, or `null` to clear the facet. */
  onChange: (value: FacetValue | null) => void;
  /** Disjunctive counts for this facet's options (`value` → n). */
  counts?: Readonly<Record<string, number>>;
  /** Runtime options (enum `options: "runtime"`) or the entities to pick from. */
  options?: readonly FacetOption[];
  /** Entity facets: ids picked recently, offered first. */
  recent?: readonly string[];
  /** The list's query context (rows, locale), for the bodies that read it. */
  ctx?: ListQueryContext;
  /** Unique per rendered body: label `for` ids and testids hang off it. */
  idPrefix: string;
  /** Where the body sits: a `popover`, the phone `sheet` or the `rail`. */
  host?: FacetHost;
  /** Overrides of this instance's words (the list family). */
  messages?: Partial<ListMessages>;
}

/** Where an enum stops being a chip row and becomes a searchable list. */
export const ENUM_CHIPS_MAX = 7;

type Loader = () => Promise<{ default: Component<FacetBodyProps> }>;

/**
 * The bodies load per type, on first open (or on hover/focus of a trigger,
 * `preloadFacetBody`), so a list that opts in pays only for the kinds it
 * declares (the ≤ 14 KB bundle budget).
 */
const LOADERS: Record<FacetKind, Loader> = {
  enum: () => import("./EnumFacet.svelte"),
  entity: () => import("./EntityFacet.svelte"),
  "date-range": () => import("./DateRangeFacet.svelte"),
  "money-range": () => import("./MoneyRangeFacet.svelte"),
  flag: () => import("./FlagFacet.svelte"),
};

const cache = new Map<FacetKind, Promise<Component<FacetBodyProps>>>();
const ready = new Map<FacetKind, Component<FacetBodyProps>>();

export function loadFacetBody(
  kind: FacetKind,
): Promise<Component<FacetBodyProps>> {
  let p = cache.get(kind);
  if (!p) {
    p = LOADERS[kind]().then((m) => {
      ready.set(kind, m.default);
      return m.default;
    });
    cache.set(kind, p);
  }
  return p;
}

/** The body, if it has loaded already (renders without a frame of nothing). */
export function loadedFacetBody(
  kind: FacetKind,
): Component<FacetBodyProps> | undefined {
  return ready.get(kind);
}

export function preloadFacetBody(kind: FacetKind): void {
  void loadFacetBody(kind);
}
