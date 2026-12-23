import Root, { type PopoverProps } from "./popover.svelte";
import Content from "./popover-content.svelte";
import Trigger, { type PopoverTriggerProps } from "./popover-trigger.svelte";
import Portal, { type PopoverPortalProps } from "./popover-portal.svelte";
import Header, { type PopoverHeaderProps } from "./popover-header.svelte";
import Title, { type PopoverTitleProps } from "./popover-title.svelte";
import Description, { type PopoverDescriptionProps } from "./popover-description.svelte";
import Body, { type PopoverBodyProps } from "./popover-body.svelte";
import Footer, { type PopoverFooterProps } from "./popover-footer.svelte";
import Close, { type PopoverCloseProps } from "./popover-close.svelte";

export {
  Root,
  Trigger,
  Content,
  Header,
  Title,
  Description,
  Body,
  Footer,
  Close,
  Portal,
  //
  Root as Popover,
  Trigger as PopoverTrigger,
  Content as PopoverContent,
  Header as PopoverHeader,
  Title as PopoverTitle,
  Description as PopoverDescription,
  Body as PopoverBody,
  Footer as PopoverFooter,
  Close as PopoverClose,
  Portal as PopoverPortal,
};

export type {
  PopoverContentProps,
  PopoverLayerBehavior,
  PopoverLegacySide,
  PopoverMeasurable,
  PopoverPresentation,
  PopoverSide,
  PopoverSize,
} from "./types.js";
export type {
  PopoverProps,
  PopoverTriggerProps,
  PopoverPortalProps,
  PopoverHeaderProps,
  PopoverTitleProps,
  PopoverDescriptionProps,
  PopoverBodyProps,
  PopoverFooterProps,
  PopoverCloseProps,
};
