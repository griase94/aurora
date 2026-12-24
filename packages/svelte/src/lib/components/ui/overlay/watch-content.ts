/**
 * Calls `update` whenever a scroll region may have started or stopped to
 * overflow: its box changed, a child's did, a child came or went, or a text in
 * it changed. The box alone does not tell: the Body of a side sheet fills the
 * sheet from the start, so text that arrives later moves nothing but the
 * content.
 */
export function watchContent(region: HTMLElement, update: () => void): () => void {
  const sizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
  sizes?.observe(region);
  for (const child of region.children) sizes?.observe(child);
  const content =
    typeof MutationObserver === "undefined"
      ? null
      : new MutationObserver((changes) => {
          for (const { target, addedNodes, removedNodes } of changes) {
            if (target !== region) continue;
            for (const node of removedNodes) if (node instanceof Element) sizes?.unobserve(node);
            for (const node of addedNodes) if (node instanceof Element) sizes?.observe(node);
          }
          update();
        });
  content?.observe(region, { childList: true, characterData: true, subtree: true });
  return () => {
    sizes?.disconnect();
    content?.disconnect();
  };
}
