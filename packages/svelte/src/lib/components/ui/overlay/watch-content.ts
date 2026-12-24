/**
 * Calls `update` whenever a scroll region may have started or stopped to
 * overflow: its box changed, a child's did, or a child came or went. The box
 * alone does not tell: the Body of a side sheet fills the sheet from the start,
 * so text that arrives later moves nothing but the children.
 */
export function watchContent(region: HTMLElement, update: () => void): () => void {
  const sizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
  const observe = () => {
    sizes?.disconnect();
    sizes?.observe(region);
    for (const child of region.children) sizes?.observe(child);
  };
  observe();
  const children =
    typeof MutationObserver === "undefined"
      ? null
      : new MutationObserver(() => {
          observe();
          update();
        });
  children?.observe(region, { childList: true });
  return () => {
    sizes?.disconnect();
    children?.disconnect();
  };
}
