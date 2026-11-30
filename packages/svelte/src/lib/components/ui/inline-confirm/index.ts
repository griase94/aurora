/** `@aurora/svelte/inline-confirm`: a confirm that unfolds in place. */
import type { ComponentProps } from "svelte";
import InlineConfirm, { INLINE_CONFIRM_LOOK } from "./InlineConfirm.svelte";

export { InlineConfirm, INLINE_CONFIRM_LOOK };
export type InlineConfirmProps = ComponentProps<typeof InlineConfirm>;
