import EntityRow, {
  type EntityRowProps,
  type EntityRowVariant,
} from "./EntityRow.svelte";
import EntityList, {
  type EntityListProps,
  type EntityListVariant,
} from "./EntityList.svelte";
import RowActionsMenu, {
  KEBAB_TRIGGER,
  type RowActionsMenuProps,
} from "./RowActionsMenu.svelte";

export {
  EntityRow,
  EntityList,
  RowActionsMenu,
  KEBAB_TRIGGER,
  type EntityRowProps,
  type EntityRowVariant,
  type EntityListProps,
  type EntityListVariant,
  type RowActionsMenuProps,
};
// The fit engine's registration, for a product row that measures its own
// title and meta like EntityRow does (TransactionRow).
export { registerRowFit } from "./row-fit.js";
// The same for its phone layout: status and amount beside the name and the
// meta where they fit.
export {
  ENTITY_ROW_PHONE_LAYOUT,
  registerPhoneRow,
  type EntityRowPhoneLayout,
} from "./phone-row.js";
