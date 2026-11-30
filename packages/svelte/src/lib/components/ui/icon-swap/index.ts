import type { ComponentProps } from "svelte";
import Root, { iconSwapVariants, type IconSwapSize } from "./IconSwap.svelte";

export { Root, Root as IconSwap, iconSwapVariants, type IconSwapSize };
export type IconSwapProps = ComponentProps<typeof Root>;
