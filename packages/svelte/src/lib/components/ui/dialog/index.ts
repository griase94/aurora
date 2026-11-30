import type { ComponentProps } from "svelte";
import Root from "./dialog.svelte";
import Portal from "./dialog-portal.svelte";
import Title from "./dialog-title.svelte";
import Footer, { DOCKED_CANCEL } from "./dialog-footer.svelte";
import Header from "./dialog-header.svelte";
import Overlay from "./dialog-overlay.svelte";
import Content from "./dialog-content.svelte";
import Description from "./dialog-description.svelte";
import Close from "./dialog-close.svelte";

export {
  Root,
  Title,
  Portal,
  Footer,
  Header,
  Overlay,
  Content,
  Description,
  Close,
  //
  Root as Dialog,
  Title as DialogTitle,
  Portal as DialogPortal,
  Footer as DialogFooter,
  Header as DialogHeader,
  Overlay as DialogOverlay,
  Content as DialogContent,
  Description as DialogDescription,
  Close as DialogClose,
};

/** The docked Abbrechen of a phone dialog footer: its class, for a footer built by hand. */
export { DOCKED_CANCEL };

export type DialogProps = ComponentProps<typeof Root>;
export type DialogTitleProps = ComponentProps<typeof Title>;
export type DialogPortalProps = ComponentProps<typeof Portal>;
export type DialogFooterProps = ComponentProps<typeof Footer>;
export type DialogHeaderProps = ComponentProps<typeof Header>;
export type DialogOverlayProps = ComponentProps<typeof Overlay>;
export type DialogContentProps = ComponentProps<typeof Content>;
export type DialogDescriptionProps = ComponentProps<typeof Description>;
export type DialogCloseProps = ComponentProps<typeof Close>;
