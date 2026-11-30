import type { ComponentProps } from "svelte";
import Root from "./sheet.svelte";
import Portal from "./sheet-portal.svelte";
import Trigger from "./sheet-trigger.svelte";
import Close from "./sheet-close.svelte";
import Overlay from "./sheet-overlay.svelte";
import Content from "./sheet-content.svelte";
import Header from "./sheet-header.svelte";
import Footer from "./sheet-footer.svelte";
import Title from "./sheet-title.svelte";
import Description from "./sheet-description.svelte";

export {
  Root,
  Close,
  Trigger,
  Portal,
  Overlay,
  Content,
  Header,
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
  Footer as SheetFooter,
  Title as SheetTitle,
  Description as SheetDescription,
};

export type SheetProps = ComponentProps<typeof Root>;
export type SheetCloseProps = ComponentProps<typeof Close>;
export type SheetTriggerProps = ComponentProps<typeof Trigger>;
export type SheetPortalProps = ComponentProps<typeof Portal>;
export type SheetOverlayProps = ComponentProps<typeof Overlay>;
export type SheetContentProps = ComponentProps<typeof Content>;
export type SheetHeaderProps = ComponentProps<typeof Header>;
export type SheetFooterProps = ComponentProps<typeof Footer>;
export type SheetTitleProps = ComponentProps<typeof Title>;
export type SheetDescriptionProps = ComponentProps<typeof Description>;
