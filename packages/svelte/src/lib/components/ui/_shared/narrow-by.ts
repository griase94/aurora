/**
 * What makes a list's parts narrow, so that they take the phone form (`narrowBy`). The rule stands in
 * styles/list-variants.css, the containers in list-forms.css. A list head hands
 * its answer to the parts inside it; the server has it too, so nothing changes
 * when the page comes alive.
 */
import { getContext, setContext } from "svelte";

/**
 * What makes it narrow: the window under 48rem, itself under 34rem, or `either`
 * of the two (default).
 */
export type NarrowBy = "either" | "window" | "self";

const KEY = Symbol("aurora-narrow-by");

/** The list head's side: its parts follow `read`. */
export function shareNarrowBy(read: () => NarrowBy): void {
  setContext(KEY, read);
}

/** A part's side: its own value, else the list head's around it, else the one it has alone. */
export function useNarrowBy(
  own: () => NarrowBy | undefined,
  alone: NarrowBy = "either",
): () => NarrowBy {
  const head = getContext<(() => NarrowBy) | undefined>(KEY);
  return () => own() ?? head?.() ?? alone;
}
