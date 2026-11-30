import type { ComponentProps } from "svelte";
import CloseButton, { CLOSE_PLACEMENT } from "./CloseButton.svelte";

export { CloseButton, CloseButton as Root, CLOSE_PLACEMENT };
export type CloseButtonProps = ComponentProps<typeof CloseButton>;
