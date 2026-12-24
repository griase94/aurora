/** What a DisclosureGroup and the Disclosures directly in it know of each other. */
import { getContext, setContext } from "svelte";
import type { DisclosureChevron, DisclosureVariant } from "./Disclosure.svelte";

/** One Disclosure, as its group drives it. */
export interface DisclosureMember {
  /** Its key in the group's `openKeys`. */
  key: () => string;
  shown: () => boolean;
  /** Writes its own `open`; a function binding may refuse. */
  write: (open: boolean) => void;
  /** Tells its caller how it stands now. */
  report: () => void;
  summary: () => HTMLElement | null;
}

export interface DisclosureGroupContext {
  readonly variant: DisclosureVariant;
  readonly chevron: DisclosureChevron;
  readonly single: boolean;
  /** The native `name` that keeps one member open until the script takes over. */
  readonly name: string | undefined;
  /** Whether the group's `openKeys` hold the key; `undefined` when the members keep their own state. */
  holds: (key: string) => boolean | undefined;
  /** Takes a member in; the result takes it out again. */
  add: (member: DisclosureMember) => () => void;
  /** Whether a single group has an open row already: the first one on mount stays, as with the native `name`. */
  taken: (member: DisclosureMember) => boolean;
  /** After a caller opened a member: a single group closes the others. */
  settle: () => void;
  /** A person opens or closes a member. `hold`: they pressed the row, so it stays under the pointer. */
  change: (member: DisclosureMember, open: boolean, hold: boolean) => void;
}

const KEY = Symbol("aurora.disclosure-group");

export function provideDisclosureGroup(group: DisclosureGroupContext): void {
  setContext(KEY, group);
}

/**
 * The group around the calling Disclosure. It ends here: a Disclosure inside
 * this one's content is a matter of its own and never closes its parent.
 */
export function joinDisclosureGroup(): DisclosureGroupContext | undefined {
  const group = getContext<DisclosureGroupContext | undefined>(KEY);
  setContext(KEY, undefined);
  return group;
}
