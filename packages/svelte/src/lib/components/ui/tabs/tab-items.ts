/**
 * What a strip draws, whichever way the caller names its tabs: `items` with
 * accessors, or the deprecated `tabs`. Plain functions, so the rules (which
 * tab takes focus, which is active first, what the ids are) are tested
 * without a component.
 */
import type { Component } from "svelte";

/** One tab of the deprecated `tabs` prop. */
export interface TabItem {
  /** Names the tab: the strip's `value`, and the base of the tab's and the panel's element ids. */
  id: string;
  /** The visible text and accessible name. */
  label: string;
  /** @deprecated Use links in a `nav` with `aria-current="page"`: a tab opens no page. */
  href?: string;
  /** A number after the label, in the app's number format. Read as part of the tab's name. */
  count?: number;
  "data-testid"?: string;
}

/** One tab as the strip draws it. */
export interface DrawnTab<T, K extends string> {
  item: T;
  key: K;
  label: string;
  count?: number | undefined;
  /** What the count means, said instead of the bare figure. */
  countLabel?: string | undefined;
  icon?: Component | undefined;
  href?: string | undefined;
  testId?: string | undefined;
  /** Off without a reason: natively disabled, no focus. */
  locked: boolean;
  /** Off with a reason: takes focus, says why, never activates. */
  reason?: string | undefined;
}

export interface TabGetters<T, K extends string> {
  getKey: (item: T) => K;
  getLabel: (item: T) => string;
  getCount?: ((item: T) => number | undefined) | undefined;
  getCountLabel?: ((item: T) => string | undefined) | undefined;
  getIcon?: ((item: T) => unknown) | undefined;
  getDisabled: (item: T) => boolean | string;
}

export function tabsFromItems<T, K extends string>(
  items: readonly T[],
  get: TabGetters<T, K>,
): DrawnTab<T, K>[] {
  return items.map((item) => {
    const off = get.getDisabled(item);
    return {
      item,
      key: get.getKey(item),
      label: get.getLabel(item),
      count: get.getCount?.(item),
      countLabel: get.getCountLabel?.(item),
      icon: get.getIcon?.(item) as Component | undefined,
      locked: off === true,
      reason: typeof off === "string" && off ? off : undefined,
    };
  });
}

/** The deprecated `tabs`. `T` and `K` are `TabItem` and `string` for every such caller. */
export function tabsFromLegacy<T, K extends string>(
  tabs: readonly TabItem[],
): DrawnTab<T, K>[] {
  return tabs.map((tab) => ({
    item: tab as unknown as T,
    key: tab.id as K,
    label: tab.label,
    count: tab.count,
    href: tab.href,
    testId: tab["data-testid"],
    locked: false,
  }));
}

/** The tab that is active while the caller names none: the first that is not off. */
export function firstActive<K extends string>(
  tabs: readonly DrawnTab<unknown, K>[],
): K | undefined {
  return (tabs.find((t) => !t.locked && !t.reason) ?? tabs[0])?.key;
}

/**
 * The strip's one Tab stop: the active tab. A value that names no tab, or one
 * that cannot take focus, leaves it to the first tab that can.
 */
export function entryTab<K extends string>(
  tabs: readonly DrawnTab<unknown, K>[],
  active: K | undefined,
): K | undefined {
  const at = tabs.find((t) => t.key === active);
  return at && !at.locked ? at.key : tabs.find((t) => !t.locked)?.key;
}

/**
 * The next tab that takes focus from `from` in the direction `step`, round
 * the ends, or -1 when none does. From -1 it is the first tab, from the
 * strip's length backwards the last.
 */
export function nextStop(
  tabs: readonly { locked: boolean }[],
  from: number,
  step: 1 | -1,
): number {
  const n = tabs.length;
  for (let i = 1; i <= n; i++) {
    const at = (((from + step * i) % n) + n) % n;
    if (!tabs[at]!.locked) return at;
  }
  return -1;
}

/** A key as part of an id: white space would split an `aria-controls` in two. */
const idPart = (key: string) =>
  key.replace(/\s/g, (c) => `%${c.charCodeAt(0).toString(16)}`);

/**
 * The element id of a tab.
 * @deprecated Use the `panel` snippet or `TabPanel`: they wire the ids themselves.
 */
export const tabId = (id: string, strip?: string) =>
  strip === undefined ? `tab-${id}` : `${strip}-tab-${idPart(id)}`;

/**
 * The element id of a tab's panel.
 * @deprecated Use the `panel` snippet or `TabPanel`: they wire the ids themselves.
 */
export const tabPanelId = (id: string, strip?: string) =>
  strip === undefined ? `tab-panel-${id}` : `${strip}-panel-${idPart(id)}`;

/** The lists of link tabs a component of this library draws: no caller can change those. */
const ownLinks = new WeakSet<readonly TabItem[]>();

/** Marks link tabs as this library's own, so the warning below stays with an app's. */
export function ownTabLinks(tabs: TabItem[]): TabItem[] {
  ownLinks.add(tabs);
  return tabs;
}

/** Once per page load is enough: not state, nothing renders it. */
let warned = false;

/** Development only; the caller checks `DEV`. */
export function warnTabLinks(tabs: readonly TabItem[] | undefined): void {
  if (warned || !tabs || ownLinks.has(tabs) || !tabs.some((t) => t.href))
    return;
  warned = true;
  console.warn(
    'Tabs: a tab with `href` is announced as a tab that shows a panel, but it opens a page. Use links in a <nav> with aria-current="page" for pages.',
  );
}
