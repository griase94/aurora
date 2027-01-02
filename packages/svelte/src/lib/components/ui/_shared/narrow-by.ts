/**
 * `narrowBy="window"`, the way back to the form of a list's parts by the window. Deprecated as a
 * whole: this file, `data-narrow-by` and `data-kpis-narrow-by` in list-forms.css, list-measure.css
 * and styles/list-variants.css go with the prop.
 *
 * A part hands its value to the parts inside it, a list head in its rows included; the
 * server has it too, so nothing changes when the page comes alive.
 */
import { getContext, setContext } from "svelte";

type NarrowBy = "window" | undefined;

const KEY = Symbol("aurora-narrow-by");

/** A part's own value, else that of the part around it. What stands inside follows the answer. */
export function useNarrowBy(own: () => NarrowBy): () => NarrowBy {
  const around = getContext<(() => NarrowBy) | undefined>(KEY);
  const read = () => own() ?? around?.();
  setContext(KEY, read);
  return read;
}
