import Root, { type DialogProps } from "./dialog.svelte";
import Trigger, { type DialogTriggerProps } from "./dialog-trigger.svelte";
import Portal, { type DialogPortalProps } from "./dialog-portal.svelte";
import Title, { type DialogTitleProps } from "./dialog-title.svelte";
import Footer, { type DialogFooterProps } from "./dialog-footer.svelte";
import Header, { type DialogHeaderProps } from "./dialog-header.svelte";
import Body, { type DialogBodyProps } from "./dialog-body.svelte";
import Overlay, { type DialogOverlayProps } from "./dialog-overlay.svelte";
import Content, {
  type DialogContentProps,
  type DialogPlacement,
  type DialogPresentation,
  type DialogSize,
} from "./dialog-content.svelte";
import Description, { type DialogDescriptionProps } from "./dialog-description.svelte";
import Close, { type DialogCloseProps } from "./dialog-close.svelte";
import { DOCKED_CANCEL } from "./docked-cancel.js";

export {
  Root,
  Trigger,
  Title,
  Portal,
  Footer,
  Header,
  Body,
  Overlay,
  Content,
  Description,
  Close,
  //
  Root as Dialog,
  Trigger as DialogTrigger,
  Title as DialogTitle,
  Portal as DialogPortal,
  Footer as DialogFooter,
  Header as DialogHeader,
  Body as DialogBody,
  Overlay as DialogOverlay,
  Content as DialogContent,
  Description as DialogDescription,
  Close as DialogClose,
};

/** @deprecated since 0.13, remove in 0.14: Dialog.Footer applies the docked Cancel's ground itself. */
export { DOCKED_CANCEL };

export type {
  DialogProps,
  DialogTriggerProps,
  DialogTitleProps,
  DialogPortalProps,
  DialogFooterProps,
  DialogHeaderProps,
  DialogBodyProps,
  DialogOverlayProps,
  DialogContentProps,
  DialogDescriptionProps,
  DialogCloseProps,
  DialogSize,
  DialogPresentation,
  DialogPlacement,
};
