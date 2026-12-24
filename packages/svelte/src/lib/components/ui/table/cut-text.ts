/**
 * A cell's text that may be cut: while it is, the cell carries the whole of
 * it as its `title`, and a text cut in the middle its last characters
 * (`data-tail`, drawn by the stylesheet after the ellipsis). The markup
 * always holds the whole text, so a screen reader and a copy get all of it.
 */

/** How many characters a text cut in the middle keeps at its end. */
const TAIL = 6;

export function cutText(node: HTMLElement): () => void {
  const middle = node.dataset["cut"] === "middle";
  const text = middle ? (node.firstElementChild as HTMLElement) : node;
  const cell = node.closest<HTMLElement>("th, td");
  // A title of the caller's own, on the cell or in it, stays the one title.
  const titled = cell?.hasAttribute("title") ?? true;
  let ours = false;

  const read = () => {
    const cut =
      text.scrollWidth > node.clientWidth + 1 ||
      node.scrollHeight > node.clientHeight + 1;
    const whole = text.textContent?.trim() ?? "";
    if (middle) {
      if (cut) node.dataset["tail"] = whole.slice(-TAIL);
      else delete node.dataset["tail"];
    }
    if (!cell || titled) return;
    if (cut && !node.querySelector("[title]")) {
      cell.title = whole;
      ours = true;
    } else if (ours) {
      cell.removeAttribute("title");
      ours = false;
    }
  };

  const ro = new ResizeObserver(read);
  ro.observe(node);
  // A new text of the same size resizes nothing.
  const mo = new MutationObserver(read);
  mo.observe(text, { childList: true, characterData: true, subtree: true });
  read();
  return () => {
    ro.disconnect();
    mo.disconnect();
    if (ours) cell?.removeAttribute("title");
  };
}
