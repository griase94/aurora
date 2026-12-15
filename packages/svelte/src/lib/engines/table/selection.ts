/**
 * Selection as set math over row keys. Every function takes the current
 * selection as a `ReadonlySet<K>` and returns a new `Set<K>`; nothing is
 * changed in place. Each respects the `SelectionMode`: `none` changes
 * nothing, `single` keeps at most one enabled key. A disabled row is never
 * added or removed by these functions: a disabled key already in the
 * selection stays, also where a key replaces the selection, so `single`
 * mode may hold it beside the one enabled key.
 *
 * Selecting every row a query matches, beyond the loaded page, is not set
 * math: the component keeps that as the `allMatching` flag of a
 * `TableSelection` (see `types.ts`).
 */
import type { SelectionMode } from "../collection/index.js";

/** Whether a row's selection is locked. Default: no row is. */
export type IsDisabled<K extends string> = (key: K) => boolean;

const never = () => false;

/** The disabled keys of a selection (they never change), plus `key`. */
function lockedWith<K extends string>(
  selection: ReadonlySet<K>,
  key: K,
  isDisabled: IsDisabled<K>,
): Set<K> {
  const next = new Set<K>();
  for (const k of selection) if (isDisabled(k)) next.add(k);
  return next.add(key);
}

/** What the header checkbox shows for the rows on the page. */
export type HeaderState = "none" | "some" | "all";

/**
 * Adds the key, or takes it out when it is selected. In `single` mode the
 * key replaces the enabled keys of the selection.
 */
export function toggle<K extends string>(
  selection: ReadonlySet<K>,
  key: K,
  isDisabled: IsDisabled<K> = never,
  mode: SelectionMode = "multiple",
): Set<K> {
  if (mode === "none" || isDisabled(key)) return new Set(selection);
  if (selection.has(key)) {
    const next = new Set(selection);
    next.delete(key);
    return next;
  }
  if (mode === "single") return lockedWith(selection, key, isDisabled);
  return new Set(selection).add(key);
}

/**
 * The key alone, replacing the enabled keys of the selection (a plain click
 * on a row); disabled keys stay.
 */
export function selectSingle<K extends string>(
  selection: ReadonlySet<K>,
  key: K,
  isDisabled: IsDisabled<K> = never,
  mode: SelectionMode = "multiple",
): Set<K> {
  if (mode === "none" || isDisabled(key)) return new Set(selection);
  return lockedWith(selection, key, isDisabled);
}

/**
 * Adds every enabled key from `anchor` to `target`, both included, in the
 * current row order (`orderedKeys`), in either direction. An anchor that is
 * not in the order (it was filtered away) makes the range the target alone.
 * In `single` mode the target replaces the enabled keys of the selection.
 */
export function selectRange<K extends string>(
  selection: ReadonlySet<K>,
  anchor: K,
  target: K,
  orderedKeys: readonly K[],
  isDisabled: IsDisabled<K> = never,
  mode: SelectionMode = "multiple",
): Set<K> {
  if (mode !== "multiple")
    return selectSingle(selection, target, isDisabled, mode);
  const to = orderedKeys.indexOf(target);
  if (to < 0) return new Set(selection);
  const at = orderedKeys.indexOf(anchor);
  const from = at < 0 ? to : at;
  const next = new Set(selection);
  for (let i = Math.min(from, to); i <= Math.max(from, to); i++) {
    const key = orderedKeys[i]!;
    if (!isDisabled(key)) next.add(key);
  }
  return next;
}

/** Adds every enabled key of the page. Only in `multiple` mode. */
export function selectPage<K extends string>(
  selection: ReadonlySet<K>,
  pageKeys: readonly K[],
  isDisabled: IsDisabled<K> = never,
  mode: SelectionMode = "multiple",
): Set<K> {
  const next = new Set(selection);
  if (mode !== "multiple") return next;
  for (const key of pageKeys) if (!isDisabled(key)) next.add(key);
  return next;
}

/**
 * Takes every enabled key of the page out; keys on other pages stay. A
 * disabled row keeps its state.
 */
export function clearPage<K extends string>(
  selection: ReadonlySet<K>,
  pageKeys: readonly K[],
  isDisabled: IsDisabled<K> = never,
  mode: SelectionMode = "multiple",
): Set<K> {
  const next = new Set(selection);
  if (mode === "none") return next;
  for (const key of pageKeys) if (!isDisabled(key)) next.delete(key);
  return next;
}

/**
 * The header checkbox over the enabled rows of the page: `all` when every
 * one is selected, `some` when a part is, `none` otherwise (and for a page
 * without enabled rows). Disabled rows do not count.
 */
export function headerState<K extends string>(
  selection: ReadonlySet<K>,
  pageKeys: readonly K[],
  isDisabled: IsDisabled<K> = never,
): HeaderState {
  let enabled = 0;
  let selected = 0;
  for (const key of pageKeys) {
    if (isDisabled(key)) continue;
    enabled++;
    if (selection.has(key)) selected++;
  }
  if (selected === 0) return "none";
  return selected === enabled ? "all" : "some";
}
