import { getContext, setContext } from "svelte";
import { useAurora } from "../_shared/aurora-context.js";

/**
 * Where a phone row (below 30rem) puts its status and amount.
 *
 *  - `compact`: the amount beside the name, the status at the end of the meta's
 *    last line, or under it where it does not fit. In a row under 20rem (a
 *    small phone, large text) as `regular`.
 *  - `status-first`: the amount as in `compact`; the status leads the facts'
 *    line, at the start edge under the name, and the facts follow it and wrap
 *    between two facts. It has one place in every row.
 *  - `regular`: on a line of their own under the meta.
 *
 * Set per row with EntityRow's `phoneLayout`, per list with EntityList's, or
 * app-wide with the context's `entityRowPhoneLayout` (`provideAurora`,
 * `AuroraRoot`); the nearest one wins. The row carries it as
 * `data-phone-layout` in the server's HTML, and a container query does the
 * rest (styles/row-phone.css), so status and amount do not move on hydration.
 */
export type EntityRowPhoneLayout = "compact" | "status-first" | "regular";

/**
 * The library default, used where neither the row, its list nor the context
 * names one.
 * @default "compact"
 */
export const ENTITY_ROW_PHONE_LAYOUT: EntityRowPhoneLayout = "compact";

/**
 * How long a name's longest word is, in the steps row-phone.css asks for, or
 * undefined for a word that fits beside the amount on any phone row. The row
 * writes it as `data-long-word` in the server's HTML. A hyphen of the word's
 * own ends it: the name may wrap there anyway.
 */
export function longWord(name: string): "13" | "16" | "20" | undefined {
  const letters = Math.max(...name.split(/[\s-]+/).map((w) => w.length));
  if (letters >= 20) return "20";
  if (letters >= 16) return "16";
  return letters >= 13 ? "13" : undefined;
}

type Named = () => EntityRowPhoneLayout | undefined;
const LIST_KEY = Symbol("entity-list-phone-layout");

/** What an EntityList names for the rows (and placeholder rows) inside it. */
export function setListPhoneLayout(named: Named): void {
  setContext(LIST_KEY, named);
}

/**
 * The phone layout in effect where it is called: `own`, else the surrounding
 * EntityList's, else the app's, else `compact`. For an app's own row on the
 * row grid; call it while the component initialises and write the result as
 * `data-phone-layout` on the `data-slot="entity-row-grid"` element, whose
 * title, meta and trail stand in a `data-slot="entity-row-body"`. A trail with
 * facts before it carries `data-after-facts`: under `status-first` a status in
 * plain words has the facts' dot after it then, and a status without an amount
 * stands under the name.
 */
export function useEntityRowPhoneLayout(
  own?: Named,
): () => EntityRowPhoneLayout {
  const list = getContext<Named | undefined>(LIST_KEY);
  const aurora = useAurora();
  return () =>
    own?.() ??
    list?.() ??
    aurora.entityRowPhoneLayout ??
    ENTITY_ROW_PHONE_LAYOUT;
}
