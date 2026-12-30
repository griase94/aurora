import { getContext, setContext } from "svelte";
import type { HeadingLevel } from "../../../utils.js";

/** What a GroupedList says to its groups. */
export interface GroupedListContext {
  readonly headingLevel: HeadingLevel;
  readonly sticky: boolean;
  /** Where the heads pin, px from the scroller's edge; undefined until it is read. */
  readonly line: number | undefined;
}

const KEY = Symbol("grouped-list");

export function setGroupedList(context: GroupedListContext): void {
  setContext(KEY, context);
}

/** The GroupedList around a group, or undefined outside one. */
export function useGroupedList(): GroupedListContext | undefined {
  return getContext<GroupedListContext | undefined>(KEY);
}
