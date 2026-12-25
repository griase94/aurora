import type { Tone } from "../styles/tone.js";
import {
  asURL,
  type ReadonlyURL,
} from "../components/ui/_shared/readonly-url.js";
import { spokenLabel } from "../components/ui/_shared/soft-label.js";
import type {
  BreadcrumbItem,
  NavBadgeTone,
  NavItem,
  NavMatchResult,
} from "./types.js";

/** Strips a trailing slash and keeps the empty string for the root. */
function clean(path: string): string {
  return path.length > 1 && path.endsWith("/")
    ? path.slice(0, -1)
    : path === "/"
      ? ""
      : path;
}

/**
 * Decodes the percent escapes of a path, except an encoded slash: "%2F" or
 * "%2f" stays encoded (as "%2F"), so "/a%2Fb" is one segment and never a
 * prefix match of "/a". A malformed escape keeps its segment as it is.
 */
function decoded(path: string): string {
  return path
    .split("/")
    .map((segment) => {
      try {
        return segment
          .split(/(%2f)/i)
          .map((piece, i) => (i % 2 === 1 ? "%2F" : decodeURIComponent(piece)))
          .join("");
      } catch {
        return segment;
      }
    })
    .join("/");
}

/** Takes the path of an href, without query or hash. */
function pathOf(href: string): string {
  const cut = href.search(/[?#]/);
  return cut === -1 ? href : href.slice(0, cut);
}

/** A score: the tier (2 function, 1 exact, 0 prefix), then the matched length. */
type Score = readonly [number, number];

type Via = "exact" | "prefix" | "represents" | "function";

function better(a: Score, b: Score): boolean {
  return a[0] !== b[0] ? a[0] > b[0] : a[1] > b[1];
}

/**
 * Finds the one item of the whole tree that stands for the page.
 *
 * An exact match beats a prefix match, a longer matched path beats a shorter
 * one, a nested item beats its own ancestor when both score the same, and
 * the first item in tree order wins any remaining tie. The entries of
 * `represents` count as prefix matches of their item, also when one equals
 * the page path, so an item whose own href is the page wins over it. A
 * function `match` that returns true counts as an exact match. Query and
 * hash are ignored and a trailing slash is dropped from the page and from
 * every href; both are compared percent-decoded, except "%2F", which stays
 * encoded. A prefix means the path equals the href or continues after a
 * slash, so "/jobs" does not match "/jobsite".
 * An href that is the app root ("/", `base` or `base` plus a slash) matches
 * only exactly. External items and section headings never match; footer
 * items take part.
 *
 * `base` is a path prefix the app is served under. It is stripped from
 * neither the hrefs nor the URL: hrefs are expected to include it already,
 * and `base` only tells the matcher which href is the root.
 *
 * @param items The navigation tree.
 * @param url The page URL.
 * @param base The path prefix of the app, "" when it is served at the root.
 */
export function matchNav(
  items: readonly NavItem[],
  url: ReadonlyURL,
  base = "",
): NavMatchResult {
  const path = clean(decoded(url.pathname));
  const root = clean(decoded(base));
  let best: { score: Score; trail: NavItem[]; via: Via } | null = null;

  const consider = (score: Score, via: Via, trail: NavItem[]): void => {
    if (
      best === null ||
      better(score, best.score) ||
      (!better(best.score, score) &&
        trail.length > best.trail.length &&
        trail[best.trail.length - 1] === best.trail[best.trail.length - 1])
    ) {
      best = { score, via, trail: [...trail] };
    }
  };

  const walk = (list: readonly NavItem[], trail: NavItem[]): void => {
    for (const item of list) {
      const here = item.kind === "section" ? trail : [...trail, item];
      if (item.kind !== "section" && !item.external) {
        let found: { score: Score; via: Via } | null = null;
        const take = (score: Score, via: Via): void => {
          if (found === null || better(score, found.score))
            found = { score, via };
        };
        const test = (
          href: string,
          mode: "exact" | "prefix",
          extra: boolean,
        ): void => {
          const target = clean(decoded(pathOf(href)));
          const isRoot = target === "" || target === root;
          if (path === target) {
            if (extra) take([0, target.length], "represents");
            else take([1, target.length], "exact");
          } else if (
            mode === "prefix" &&
            !isRoot &&
            path.startsWith(target + "/")
          )
            take([0, target.length], extra ? "represents" : "prefix");
        };
        if (typeof item.match === "function") {
          if (item.match(asURL(url)))
            take([2, item.href?.length ?? 0], "function");
        } else if (item.href !== undefined) {
          test(item.href, item.match ?? "prefix", false);
        }
        for (const extra of item.represents ?? []) test(extra, "prefix", true);
        if (found !== null) {
          const hit = found as { score: Score; via: Via };
          consider(hit.score, hit.via, here);
        }
      }
      if (item.children) walk(item.children, here);
    }
  };

  walk(items, []);
  const result = best as { score: Score; trail: NavItem[]; via: Via } | null;
  if (result === null) return { current: null, trail: [], via: null };
  return {
    current: result.trail[result.trail.length - 1] ?? null,
    trail: result.trail,
    via: result.via,
  };
}

/**
 * Looks items up by id anywhere in the tree, depth first. The result follows
 * the order of `ids`; an id that is not in the tree is skipped.
 */
export function findNavItems(
  items: readonly NavItem[],
  ids: readonly string[],
): NavItem[] {
  const byId = new Map<string, NavItem>();
  const walk = (list: readonly NavItem[]): void => {
    for (const item of list) {
      if (!byId.has(item.id)) byId.set(item.id, item);
      if (item.children) walk(item.children);
    }
  };
  walk(items);
  const out: NavItem[] = [];
  for (const id of ids) {
    const item = byId.get(id);
    if (item) out.push(item);
  }
  return out;
}

/**
 * Turns a match result into breadcrumbs. The last crumb is the current page
 * and has no href when the page is the item itself (`via` is "exact" or
 * "function"); when the page lies below the item (`"prefix"` or
 * `"represents"`) the last crumb keeps the item's href so it links back to
 * it. An item without an href stays without one.
 */
export function navTrailToBreadcrumbs(
  result: NavMatchResult,
): BreadcrumbItem[] {
  const last = result.trail.length - 1;
  const isPage = result.via === "exact" || result.via === "function";
  return result.trail.map((item, index) => {
    const label = spokenLabel(item.label);
    return (index === last && isPage) || item.href === undefined
      ? { label }
      : { label, href: item.href };
  });
}

/**
 * The `aria-current` value of an item: `"page"` for the current item when the
 * page is the item itself (`via` is "exact" or "function"), `"true"` for the
 * current item when the page lies below it, and undefined for every other
 * item, trail ancestors included.
 */
export function navCurrentAttr(
  result: NavMatchResult,
  item: NavItem,
): "page" | "true" | undefined {
  if (result.current === null || result.current.id !== item.id)
    return undefined;
  return result.via === "exact" || result.via === "function" ? "page" : "true";
}

/**
 * Tone severity, most severe first: critical, warn, open, info, success,
 * brand, neutral. A badge without a tone counts as neutral.
 */
const TONE_SEVERITY: readonly NavBadgeTone[] = [
  "critical",
  "warn",
  "open",
  "info",
  "success",
  "brand",
  "neutral",
];

/** The more severe of two tones by the order above; `null` stands for none. */
export function moreSevereTone(a: Tone | null, b: Tone): Tone {
  return a === null || TONE_SEVERITY.indexOf(b) < TONE_SEVERITY.indexOf(a)
    ? b
    : a;
}

/**
 * One badge for an item and all its descendants: the sum of their counts, the
 * most severe tone among the badges that count (see the order in
 * `TONE_SEVERITY`: critical, warn, open, info, success, brand, neutral) and
 * the item's own `badgeLabel` when it has one. Null when the sum is 0.
 */
export function rollupBadge(
  item: NavItem,
): { count: number; tone: Tone; label?: string } | null {
  let count = 0;
  let tone: Tone | null = null;
  const walk = (node: NavItem): void => {
    const n = node.badge ?? 0;
    if (n > 0) {
      count += n;
      tone = moreSevereTone(tone, node.badgeTone ?? "neutral");
    }
    for (const child of node.children ?? []) walk(child);
  };
  walk(item);
  if (count === 0) return null;
  const out: { count: number; tone: Tone; label?: string } = {
    count,
    tone: tone ?? "neutral",
  };
  if (item.badgeLabel !== undefined) out.label = item.badgeLabel;
  return out;
}

/**
 * The badge count of an item plus the badge counts of all its descendants,
 * for a collapsed group or a rail parent that shows one number for the lot.
 */
export function navBadgeTotal(item: NavItem): number {
  return rollupBadge(item)?.count ?? 0;
}
