import type { Tone } from "../styles/tone.js";
import { findNavItems, moreSevereTone } from "./match.js";
import type { NavItem } from "./types.js";

/** One cell of the bottom bar: a nav item or the More button. */
export type BottomCell = { kind: "item"; item: NavItem } | { kind: "more" };

/** How a navigation tree divides over a bottom bar. */
export interface BottomNavSplit {
  /**
   * The items that get a cell: those named in `bottomItems` with both an href
   * and an icon, less any moved behind More to centre the action.
   */
  cells: NavItem[];
  /** True when something reachable is not reached through a cell, so the bar needs a More button. */
  more: boolean;
  /** The id of the cell that holds the current trail (the cell itself or an ancestor of the current item), or null when no cell does. */
  currentCellId: string | null;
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
  /**
   * True when a centre action sits in the row. With exactly 3 cells and
   * nothing else reachable, a More cell is still added so the row is even and
   * the action stays centred; it holds nothing beyond the drawer's own
   * content, and `problems` says so. With no valid cell the row is empty.
   */
  action?: boolean;
  /** True when a workspace switcher, footer content or an account sit outside the bar: forces a More button. */
  hasExtra?: boolean;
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
 * href; one without an icon shows its initial and is reported in `problems`. A More button is added when anything else is reachable: a
 * main or footer item that is not a cell, a link below such an item, or
 * `hasExtra`. Children of a cell are reached through it and do not call for
 * More. A cell is current when any item of the current trail is that cell.
 *
 * With a centre action the row (More counted) must hold an even number of
 * cells, so both halves hold equally many equal-width cells and the action
 * sits exactly in the middle: 4 cells when at least 3 items are available
 * (3 items and More, or 4 items without More), else 2 (2 items, or 1 item and
 * More). Items that do not fit move behind More and are reported in
 * `problems`. Without an action the row is not evened.
 */
export function splitBottomNav(
  items: readonly NavItem[],
  options: BottomNavOptions,
): BottomNavSplit {
  const {
    bottomItems,
    current = null,
    action = false,
    hasExtra = false,
  } = options;
  const problems: string[] = [];
  const found = findNavItems(items, bottomItems);
  const foundIds = new Set(found.map((item) => item.id));
  for (const id of bottomItems) {
    if (!foundIds.has(id))
      problems.push(`bottom item "${id}" is not in the tree`);
  }
  let cells: NavItem[] = [];
  for (const item of found) {
    if (item.placement === "footer") {
      problems.push(`bottom item "${item.id}" is a footer item`);
    }
    if (!item.href) {
      problems.push(`bottom item "${item.id}" needs an href`);
      continue;
    }
    if (!item.icon) {
      problems.push(
        `bottom item "${item.id}" has no icon and shows its initial`,
      );
    }
    cells.push(item);
  }
  if (cells.length < 3 || cells.length > 5) {
    problems.push(`a bottom bar wants 3 to 5 items, got ${cells.length}`);
  }

  let forceMore = hasExtra;
  if (action && cells.length > 0) {
    const k = cells.length;
    const withMore =
      hasExtra || outsideOf(items, new Set(cells.map((c) => c.id)));
    let keep = k;
    if (k >= 5 || (k === 4 && withMore)) keep = 3;
    else if (k === 3 || k === 1) keep = k;
    else if (k === 2 && withMore) keep = 1;
    if ((k === 3 || k === 1) && !withMore) {
      problems.push(
        "a More cell was added to keep the action centred and holds nothing beyond the drawer's own content",
      );
    }
    if (k === 3 || k === 1) forceMore = true;
    if (keep < k) {
      forceMore = true;
      for (const moved of cells.slice(keep)) {
        problems.push(
          `bottom item "${moved.id}" moved behind More to keep the action centred`,
        );
      }
      cells = cells.slice(0, keep);
    }
  }

  const cellIds = new Set(cells.map((item) => item.id));
  const noCells = action && cells.length === 0;
  const more = !noCells && (forceMore || outsideOf(items, cellIds));

  let moreCurrent = false;
  let currentCellId: string | null = null;
  if (current) {
    const path = pathTo(items, current.id) ?? [current];
    currentCellId = path.find((item) => cellIds.has(item.id))?.id ?? null;
    moreCurrent = currentCellId === null;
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
    currentCellId,
    moreCurrent,
    hidden,
    start: row.slice(0, cut),
    end: row.slice(cut),
    problems,
  };
}

/** True when a link exists that none of the `cellIds` stands for. */
function outsideOf(
  items: readonly NavItem[],
  cellIds: ReadonlySet<string>,
): boolean {
  return items.some((item) => {
    if (cellIds.has(item.id)) return false;
    if (item.kind !== "section" && item.href) return true;
    return item.children ? outsideOf(item.children, cellIds) : false;
  });
}

/**
 * What the More cell's accessible name needs: the label of the current item
 * when More is current, and the summed badges of the hidden items with the
 * most severe tone among them (null tone and a zero count when none waits).
 * Wording belongs to the caller.
 */
export function moreSummary(
  split: Pick<BottomNavSplit, "moreCurrent" | "hidden">,
  current: NavItem | null,
): { currentLabel: string | null; badgeCount: number; tone: Tone | null } {
  const currentLabel = split.moreCurrent && current ? current.label : null;
  // Every badged item is listed in `hidden` on its own, so each counts alone.
  let badgeCount = 0;
  let tone: Tone | null = null;
  for (const item of split.hidden) {
    const n = item.badge ?? 0;
    if (n <= 0) continue;
    badgeCount += n;
    tone = moreSevereTone(tone, item.badgeTone ?? "neutral");
  }
  return { currentLabel, badgeCount, tone };
}
