import BottomSheet, {
  type BottomSheetCloseButton,
  type BottomSheetProps,
} from "./BottomSheet.svelte";
import { useNavigateFromOverlay } from "../overlay/navigate.js";
import SheetTile, { type SheetTileProps } from "./SheetTile.svelte";

/** The same as `useNavigateFromOverlay` of `@aurora/svelte/overlay`, under its older name. */
export const useNavigateFromSheet: () => (href: string) => void = useNavigateFromOverlay;

export {
  BottomSheet,
  SheetTile,
  type BottomSheetCloseButton,
  type BottomSheetProps,
  type SheetTileProps,
};
