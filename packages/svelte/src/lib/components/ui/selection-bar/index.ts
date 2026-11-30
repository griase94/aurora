import type { ComponentProps } from "svelte";
import SelectionBar, {
  selectionBarVariants,
  type SelectionBarPlacement,
  type SelectAllModel,
} from "./SelectionBar.svelte";
import SelectionBarMessagesProvider from "./SelectionBarMessagesProvider.svelte";

export {
  SelectionBar,
  SelectionBarMessagesProvider,
  selectionBarVariants,
  type SelectionBarPlacement,
  type SelectAllModel,
};
export type SelectionBarProps = ComponentProps<typeof SelectionBar>;
export type SelectionBarMessagesProviderProps = ComponentProps<
  typeof SelectionBarMessagesProvider
>;
export {
  selectionBarMessagesEn,
  getSelectionBarMessages,
  setSelectionBarMessages,
  type SelectionBarMessages,
} from "./messages.js";
