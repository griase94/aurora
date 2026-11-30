import type { ComponentProps } from "svelte";
import CopyAnnouncer from "./CopyAnnouncer.svelte";

export { default as CopyField, type CopyFieldProps } from "./CopyField.svelte";
export { CopyAnnouncer };
export type CopyAnnouncerProps = ComponentProps<typeof CopyAnnouncer>;
