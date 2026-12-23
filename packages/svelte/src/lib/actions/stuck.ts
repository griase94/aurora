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
 * - `offset`: where that edge sits, as px (number or "64px"). Defaults to the
 *   node's own computed `top` / `bottom`, which is the same number the sticky
 *   rule already declares, so it rarely needs saying. Read again when the
 *   window changes its size, because a frame's bars may come and go with it.
 * - `root`: the scroll container. Defaults to the nearest scrolling ancestor
 *   (an app shell's scroll pane), else the viewport.
 * - `onchange(stuck)`: fires once per change, never on an unchanged state.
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

const SCROLLING = /(auto|scroll|overlay)/;

function scrollParent(node: Element): Element | null {
  for (let el = node.parentElement; el; el = el.parentElement) {
    if (el === document.body || el === document.documentElement) return null;
    const s = getComputedStyle(el);
    if (SCROLLING.test(s.overflowY) || SCROLLING.test(s.overflow)) return el;
  }
  return null;
}

function px(value: number | string | undefined, fallback: string): number {
  if (typeof value === "number") return value;
  const n = parseFloat(value ?? fallback);
  return Number.isFinite(n) ? n : 0;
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
  const offsetNow = () => px(opts.offset, getComputedStyle(node)[edgeOf()]);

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

    const offset = (measured = offsetNow());
    const rootMargin =
      edge === "top" ? `${-offset}px 0px 0px 0px` : `0px 0px ${-offset}px 0px`;
    const root = opts.root === undefined ? scrollParent(node) : opts.root;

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

  start();
  if (observer) window.addEventListener("resize", onresize);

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
      }
    },
    destroy() {
      if (typeof window !== "undefined")
        window.removeEventListener("resize", onresize);
      stop();
      node.removeAttribute("data-stuck");
    },
  };
}
