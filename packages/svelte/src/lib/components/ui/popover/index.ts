import type { ComponentProps } from "svelte";
import Root from "./popover.svelte";
import Content from "./popover-content.svelte";
import Trigger from "./popover-trigger.svelte";
import Portal from "./popover-portal.svelte";

export {
  Root,
  Content,
  Trigger,
  Portal,
  //
  Root as Popover,
  Content as PopoverContent,
  Trigger as PopoverTrigger,
  Portal as PopoverPortal,
};

export type PopoverProps = ComponentProps<typeof Root>;
export type PopoverContentProps = ComponentProps<typeof Content>;
export type PopoverTriggerProps = ComponentProps<typeof Trigger>;
export type PopoverPortalProps = ComponentProps<typeof Portal>;
