/**
 * What a list's parts ask for their phone form (`formBy`). The rule stands in
 * styles/list-variants.css, the containers in list-forms.css. A list head hands
 * its answer to the parts inside it; the server has it too, so nothing changes
 * when the page comes alive.
 */
import { getContext, setContext } from "svelte";

/**
 * `"window"`: the phone form in a window under 48rem, and in a part under 34rem.
 * `"width"`: the part's own 34rem alone, so a small tablet has the wide form.
 */
export type FormBy = "window" | "width";

const KEY = Symbol("aurora-form-by");

/** The list head's side: its parts follow `read`. */
export function shareFormBy(read: () => FormBy): void {
  setContext(KEY, read);
}

/** A part's side: its own value, else the list head's around it, else the window. */
export function useFormBy(own: () => FormBy | undefined): () => FormBy {
  const head = getContext<(() => FormBy) | undefined>(KEY);
  return () => own() ?? head?.() ?? "window";
}
