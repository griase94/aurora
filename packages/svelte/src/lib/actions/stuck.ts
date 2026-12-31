import {
  scrollParent,
  stickyLine,
} from "../components/ui/_shared/sticky-line.js";

/**
 * stuck — tells a `position: sticky` element when it is actually stuck.
 *
 * CSS can make an element sticky but cannot style "now it is stuck" (a
 * hairline, a shadow, a denser title). This action can: it puts a 1px
 * sentinel where the node sits in flow (before it for the top edge, after it
 * for the bottom) and watches it with an IntersectionObserver. When the
 * sentinel scrolls past the sticky edge, the node gets `data-stuck`; when it
 * comes back, the attribute goes. Style with `data-stuck:` (Tailwind) or
 * `[data-stuck]`.
 *
 *   <header class="sticky top-0 data-stuck:shadow-[…]" use:stuck>…</header>
 *   <footer class="sticky bottom-0" use:stuck={{ edge: "bottom" }}>…</footer>
 *
 * - `edge`: which edge the node sticks to: "top" (default) or "bottom".
 * - `offset`: where that edge sits, as px (number or "64px") from the scroll
 *   container's edge. Defaults to the line the node pins on: its own computed
 *   `top` / `bottom` plus the container's padding on that side (a sticky `top`
 *   counts from inside it), so it rarely needs saying. Read again when the
 *   window changes its size, because a frame's bars may come and go with it,
 *   and when the style or class of an element around it changes: a bar above
 *   may say there how high it is (`--list-head-h`).
 * - `root`: the scroll container. Defaults to the nearest scrolling ancestor
 *   (an app shell's scroll pane), else the viewport.
 * - `onchange(stuck)`: fires once per change, never on an unchanged state. If it
 *   moves the line itself (a bar that gets lower once it is stuck), leave the
 *   element's own place alone, or the two states follow each other for ever.
 *
 * The sentinel takes no space: 1px with a -1px margin in block flow, and in
 * a flex parent the negative margin also cancels the gap it adds. In a GRID
 * parent it would take a cell: give the sticky node a block wrapper (see
 * sentinelCss).
 *
 * Svelte `{#each}`: the sentinel is a sibling the template does not know
 * about. If the node is an item's first (top edge) or last (bottom edge)
 * element, a keyed reorder moves the item without it. Put the action on an
 * element whose sibling range is stable, or wrap the item.
 * Nothing runs during SSR, and without IntersectionObserver the node simply
 * never reports stuck.
 */
export interface StuckOptions {
  edge?: "top" | "bottom";
  offset?: number | string;
  root?: Element | null;
  onchange?: (stuck: boolean) => void;
}

/**
 * The sentinel must sit where the node sits IN FLOW (that position is the
 * only thing that tells "stuck" from "at rest at the edge"), yet take no
 * space. It stays in flow on purpose: an absolutely positioned sentinel
 * would not scroll with a scroll container that is not itself positioned.
 *  - block flow: 1px tall with a -1px margin, so it adds nothing.
 *  - flex: the negative margin also cancels the gap the extra item adds
 *    (row-gap in a column, column-gap in a row).
 *  - grid: it would take a cell. Keep the sticky node out of a grid parent
 *    (a block wrapper), or do not use the action there.
 */
function sentinelCss(parent: Element | null): string {
  const base = "height:1px;visibility:hidden;pointer-events:none;flex:none;";
  const cs = parent ? getComputedStyle(parent) : null;
  if (cs && /flex/.test(cs.display)) {
    const column = cs.flexDirection.startsWith("column");
    const gap = parseFloat(column ? cs.rowGap : cs.columnGap) || 0;
    return column
      ? `${base}margin-block-end:${-1 - gap}px;`
      : `${base}width:1px;margin-inline-end:${-1 - gap}px;`;
  }
  return `${base}margin-bottom:-1px;`;
}

export function stuck(node: HTMLElement, options: StuckOptions = {}) {
  let opts = options;
  let current = false;
  let observer: IntersectionObserver | null = null;
  let sentinel: HTMLElement | null = null;
  /** Where the edge was when the observer started, px. */
  let measured = 0;

  const edgeOf = () => (opts.edge === "bottom" ? "bottom" : "top");
  const rootNow = () =>
    opts.root === undefined ? scrollParent(node) : opts.root;
  function offsetNow(root = rootNow()) {
    const own =
      typeof opts.offset === "number"
        ? opts.offset
        : parseFloat(opts.offset ?? "");
    return Number.isFinite(own) ? own : stickyLine(node, edgeOf(), root);
  }

  function set(next: boolean) {
    if (next === current) return;
    current = next;
    if (next) node.setAttribute("data-stuck", "");
    else node.removeAttribute("data-stuck");
    opts.onchange?.(next);
  }

  function start() {
    if (
      typeof window === "undefined" ||
      typeof IntersectionObserver === "undefined"
    )
      return;
    const edge = edgeOf();
    sentinel = document.createElement("div");
    sentinel.setAttribute("data-stuck-sentinel", edge);
    sentinel.setAttribute("aria-hidden", "true");
    sentinel.style.cssText = sentinelCss(node.parentElement);
    if (edge === "top") node.before(sentinel);
    else node.after(sentinel);

    const root = rootNow();
    const offset = (measured = offsetNow(root));
    // Everything on the far side counts as in view, however far away: a jump (Back,
    // a link into the page) takes the sentinel from there past the edge without
    // ever showing it, and the observer reports only a change.
    const far = "1000000px";
    const rootMargin =
      edge === "top"
        ? `${-offset}px 0px ${far} 0px`
        : `${far} 0px ${-offset}px 0px`;

    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          // a detached sentinel reports a zero rect; it says nothing
          if (entry.target && !entry.target.isConnected) continue;
          const bounds = entry.rootBounds;
          if (entry.isIntersecting || !bounds) {
            set(false);
            continue;
          }
          // Out of view: stuck only when it left past the sticky edge, not
          // when it simply has not been scrolled to yet.
          const r = entry.boundingClientRect;
          // Not drawn (`display: none`): it has no place, on neither side.
          if (r.width === 0 && r.height === 0) continue;
          set(edge === "top" ? r.bottom <= bounds.top : r.top >= bounds.bottom);
        }
      },
      { root, rootMargin, threshold: 0 },
    );
    observer.observe(sentinel);
  }

  function stop() {
    observer?.disconnect();
    observer = null;
    sentinel?.remove();
    sentinel = null;
  }

  /** A new observer reports at once, so the state follows without a scroll. */
  function onresize() {
    if (!observer || offsetNow() === measured) return;
    stop();
    start();
  }

  /** Changes above that may move the line, at most once a frame. */
  let watch: MutationObserver | null = null;
  let frame = 0;
  function follow() {
    watch?.disconnect();
    watch = null;
    if (!observer || opts.offset !== undefined) return;
    if (typeof MutationObserver === "undefined") return;
    watch = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(onresize);
    });
    for (let up = node.parentElement; up; up = up.parentElement)
      watch.observe(up, {
        attributes: true,
        attributeFilter: ["style", "class"],
      });
  }

  start();
  if (observer) window.addEventListener("resize", onresize);
  follow();

  return {
    update(next: StuckOptions = {}) {
      const restart =
        next.edge !== opts.edge ||
        next.offset !== opts.offset ||
        next.root !== opts.root;
      opts = next;
      if (restart) {
        stop();
        start();
        follow();
      }
    },
    destroy() {
      watch?.disconnect();
      if (frame) cancelAnimationFrame(frame);
      if (typeof window !== "undefined")
        window.removeEventListener("resize", onresize);
      stop();
      node.removeAttribute("data-stuck");
    },
  };
}
