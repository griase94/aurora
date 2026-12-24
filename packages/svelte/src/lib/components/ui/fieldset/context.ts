/**
 * What Fieldset.Root shares with its Legend and with the code below it.
 */
import { getContext, hasContext, setContext } from "svelte";
import type { Snippet } from "svelte";

/** The nearest Fieldset's state, for a later section index (its id and error count). */
export interface FieldsetState {
  /** The fieldset's id (the root's `id`, else generated): a section index links to it. */
  readonly id: string;
  readonly variant: "group" | "section";
  /** Fields inside that are invalid now (client state). */
  readonly invalidCount: number;
}

/** What the Legend reads from the Root. Internal. */
export interface FieldsetContext extends FieldsetState {
  readonly headingLevel: 2 | 3 | 4 | 5 | 6;
  /** How a section's heading looks. */
  readonly heading: "title" | "caps" | "lead";
  readonly invalid: boolean;
  /** The line shows an error, with an icon of its own. */
  readonly saysError: boolean;
  readonly required: boolean;
  /** The group's own line (description and error): the Legend renders it after itself, else the Root after its children. */
  readonly line: Snippet;
  /** A Legend says it is there (it renders the line); call during its initialisation. */
  legend(): void;
}

const KEY = Symbol.for("aurora.fieldset");

/** Provide a Fieldset.Root's context. Internal. */
export function setFieldsetContext(ctx: FieldsetContext): void {
  setContext(KEY, ctx);
}

/** The nearest Fieldset.Root's context, or undefined. Internal. */
export function getFieldsetContext(): FieldsetContext | undefined {
  return hasContext(KEY) ? getContext<FieldsetContext>(KEY) : undefined;
}

/** The nearest Fieldset's state, or null outside one. Call during component initialisation. */
export function useFieldset(): FieldsetState | null {
  return getFieldsetContext() ?? null;
}
