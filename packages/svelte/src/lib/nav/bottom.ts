import { findNavItems } from "./match";
import type { NavItem } from "./types";

/** One cell of the bottom bar: a nav item or the More button. */
export type BottomCell = { kind: "item"; item: NavItem } | { kind: "more" };

/** How a navigation tree divides over a bottom bar. */
export interface BottomNavSplit {
  /** The items named in `bottomItems` that have both an href and an icon. */
  cells: NavItem[];
  /** True when something reachable is not reached through a cell, so the bar needs a More button. */
  more: boolean;
  /** True when the current item is neither a cell nor below one: More should look current. */
  moreCurrent: boolean;
  /** Items with a badge above zero that no cell stands for, so More can show that something waits. */
  hidden: NavItem[];
  /** The cells before the centre action, or the whole row when there is no action. */
  start: BottomCell[];
  /** The cells after the centre action; empty when there is no action. */
  end: BottomCell[];
  /** Warnings for the developer about a bad `bottomItems` list. */
  problems: string[];
}

/** Options of {@link splitBottomNav}. */
export interface BottomNavOptions {
  /** The ids of the items that get a cell, in order. */
  bottomItems: readonly string[];
  /** The current item, from `matchNav`. */
  current?: NavItem | null;
  /** True when a centre action sits in the row. */
  action?: boolean;
}

/** The ids from the top of the tree down to the item with `id`, or null. */
function pathTo(items: readonly NavItem[], id: string): NavItem[] | null {
  for (const item of items) {
    if (item.id === id) return [item];
    const below = item.children ? pathTo(item.children, id) : null;
    if (below) return [item, ...below];
  }
  return null;
}

/**
 * Divides a navigation tree over a bottom bar.
 *
 * The cells are the items named in `bottomItems`, in that order, that have an
 * href and an icon. A More button is added when anything else is reachable: a
 * main or footer item that is not a cell, or a link below such an item.
 * Children of a cell are reached through it and do not call for More. With a
 * centre action the row (More counted) splits so the action sits between
 * `floor(n / 2)` cells and the rest; without one everything is in `start`.
 */
export function splitBottomNav(
  items: readonly NavItem[],
  options: BottomNavOptions,
): BottomNavSplit {
  const { bottomItems, current = null, action = false } = options;
  const problems: string[] = [];
  const found = findNavItems(items, bottomItems);
  const foundIds = new Set(found.map((item) => item.id));
  for (const id of bottomItems) {
    if (!foundIds.has(id))
      problems.push(`bottom item "${id}" is not in the tree`);
  }
  const cells: NavItem[] = [];
  for (const item of found) {
    if (item.placement === "footer") {
      problems.push(`bottom item "${item.id}" is a footer item`);
    }
    if (!item.href || !item.icon) {
      problems.push(`bottom item "${item.id}" needs an href and an icon`);
      continue;
    }
    cells.push(item);
  }
  if (cells.length < 3 || cells.length > 5) {
    problems.push(`a bottom bar wants 3 to 5 items, got ${cells.length}`);
  }

  const cellIds = new Set(cells.map((item) => item.id));
  const outside = (list: readonly NavItem[]): boolean =>
    list.some((item) => {
      if (cellIds.has(item.id)) return false;
      if (item.kind !== "section" && item.href) return true;
      return item.children ? outside(item.children) : false;
    });
  const more = outside(items);

  let moreCurrent = false;
  if (current) {
    const path = pathTo(items, current.id) ?? [current];
    moreCurrent = !path.some((item) => cellIds.has(item.id));
  }

  const hidden: NavItem[] = [];
  const collect = (list: readonly NavItem[]): void => {
    for (const item of list) {
      if (cellIds.has(item.id)) continue;
      if ((item.badge ?? 0) > 0) hidden.push(item);
      if (item.children) collect(item.children);
    }
  };
  collect(items);

  const row: BottomCell[] = cells.map((item) => ({ kind: "item", item }));
  if (more) row.push({ kind: "more" });
  const cut = action ? Math.floor(row.length / 2) : row.length;

  return {
    cells,
    more,
    moreCurrent,
    hidden,
    start: row.slice(0, cut),
    end: row.slice(cut),
    problems,
  };
}
