import Root, { type SheetProps } from "./sheet.svelte";
import Portal, { type SheetPortalProps } from "./sheet-portal.svelte";
import Trigger, { type SheetTriggerProps } from "./sheet-trigger.svelte";
import Close, { type SheetCloseProps } from "./sheet-close.svelte";
import Overlay, { type SheetOverlayProps } from "./sheet-overlay.svelte";
import Content, { type SheetContentProps } from "./sheet-content.svelte";
import Header, { type SheetHeaderProps } from "./sheet-header.svelte";
import Body, { type SheetBodyProps } from "./sheet-body.svelte";
import Footer, { type SheetFooterProps } from "./sheet-footer.svelte";
import Title, { type SheetTitleProps } from "./sheet-title.svelte";
import Description, { type SheetDescriptionProps } from "./sheet-description.svelte";
import type { SheetLegacySide, SheetSide, SheetSize } from "./side.js";

export {
  Root,
  Close,
  Trigger,
  Portal,
  Overlay,
  Content,
  Header,
  Body,
  Footer,
  Title,
  Description,
  //
  Root as Sheet,
  Close as SheetClose,
  Trigger as SheetTrigger,
  Portal as SheetPortal,
  Overlay as SheetOverlay,
  Content as SheetContent,
  Header as SheetHeader,
  Body as SheetBody,
  Footer as SheetFooter,
  Title as SheetTitle,
  Description as SheetDescription,
};

export type {
  SheetProps,
  SheetCloseProps,
  SheetTriggerProps,
  SheetPortalProps,
  SheetOverlayProps,
  SheetContentProps,
  SheetHeaderProps,
  SheetBodyProps,
  SheetFooterProps,
  SheetTitleProps,
  SheetDescriptionProps,
  SheetSide,
  SheetSize,
  SheetLegacySide,
};
