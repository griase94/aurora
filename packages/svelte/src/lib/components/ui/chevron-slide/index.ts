import type { ComponentProps } from "svelte";
import Root, { chevronSlideVariants, type ChevronSlideDir } from "./ChevronSlide.svelte";

export { Root, Root as ChevronSlide, chevronSlideVariants, type ChevronSlideDir };
export type ChevronSlideProps = ComponentProps<typeof Root>;
