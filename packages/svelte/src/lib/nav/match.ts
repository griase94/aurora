import type { BreadcrumbItem, NavItem, NavMatchResult } from "./types";

/** Strips a trailing slash and keeps the empty string for the root. */
function clean(path: string): string {
  return path.length > 1 && path.endsWith("/")
    ? path.slice(0, -1)
    : path === "/"
      ? ""
      : path;
}

/** Takes the path of an href, without query or hash. */
function pathOf(href: string): string {
  const cut = href.search(/[?#]/);
  return cut === -1 ? href : href.slice(0, cut);
}

/** A score: the tier (2 function, 1 exact, 0 prefix), then the matched length. */
type Score = readonly [number, number];

function better(a: Score, b: Score): boolean {
  return a[0] !== b[0] ? a[0] > b[0] : a[1] > b[1];
}

/**
 * Finds the one item of the whole tree that stands for the page.
 *
 * An exact match beats a prefix match, a longer matched path beats a shorter
 * one, a nested item beats its parent when both score the same, and the
 * first item wins any remaining tie. The entries of `represents` count as
 * prefix matches of their item; a function `match` that returns true counts
 * as an exact match. Query and hash are ignored and a trailing slash is
 * dropped from the page and from every href. A prefix means the path equals
 * the href or continues after a slash, so "/jobs" does not match "/jobsite".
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
  url: URL,
  base = "",
): NavMatchResult {
  const path = clean(url.pathname);
  const root = clean(base);
  let best: { score: Score; trail: NavItem[] } | null = null;

  const consider = (score: Score, trail: NavItem[]): void => {
    if (
      best === null ||
      better(score, best.score) ||
      (!better(best.score, score) && trail.length > best.trail.length)
    ) {
      best = { score, trail: [...trail] };
    }
  };

  const walk = (list: readonly NavItem[], trail: NavItem[]): void => {
    for (const item of list) {
      const here = item.kind === "section" ? trail : [...trail, item];
      if (item.kind !== "section" && !item.external) {
        let found: Score | null = null;
        const take = (score: Score): void => {
          if (found === null || better(score, found)) found = score;
        };
        const test = (href: string, mode: "exact" | "prefix"): void => {
          const target = clean(pathOf(href));
          const isRoot = target === "" || target === root;
          if (path === target) take([1, target.length]);
          else if (
            mode === "prefix" &&
            !isRoot &&
            path.startsWith(target + "/")
          )
            take([0, target.length]);
        };
        if (typeof item.match === "function") {
          if (item.match(url)) take([2, item.href?.length ?? 0]);
        } else if (item.href !== undefined) {
          test(item.href, item.match ?? "prefix");
        }
        for (const extra of item.represents ?? []) test(extra, "prefix");
        if (found !== null) consider(found, here);
      }
      if (item.children) walk(item.children, here);
    }
  };

  walk(items, []);
  const result = best as { score: Score; trail: NavItem[] } | null;
  if (result === null) return { current: null, trail: [] };
  return {
    current: result.trail[result.trail.length - 1],
    trail: result.trail,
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
 * and has no href; an item without an href stays without one.
 */
export function navTrailToBreadcrumbs(
  result: NavMatchResult,
): BreadcrumbItem[] {
  const last = result.trail.length - 1;
  return result.trail.map((item, index) =>
    index === last || item.href === undefined
      ? { label: item.label }
      : { label: item.label, href: item.href },
  );
}

/**
 * The badge count of an item plus the badge counts of all its descendants,
 * for a collapsed group or a rail parent that shows one number for the lot.
 */
export function navBadgeTotal(item: NavItem): number {
  let total = item.badge ?? 0;
  for (const child of item.children ?? []) total += navBadgeTotal(child);
  return total;
}
