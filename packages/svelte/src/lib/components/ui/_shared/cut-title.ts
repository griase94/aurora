import type { Attachment } from "svelte/attachments";

/**
 * The whole text as a tooltip, only while the element really cuts it. Looked
 * at when the pointer arrives, so it needs no observer and follows every
 * resize. Put it on the element that truncates, never on the control around
 * it: a `title` on a button that already has a name is read as a second one.
 */
export function cutTitle(text: string): Attachment<HTMLElement> {
  return (node) => {
    const look = () => {
      if (node.scrollWidth > node.clientWidth) node.title = text;
      else node.removeAttribute("title");
    };
    node.addEventListener("pointerenter", look);
    return () => node.removeEventListener("pointerenter", look);
  };
}
