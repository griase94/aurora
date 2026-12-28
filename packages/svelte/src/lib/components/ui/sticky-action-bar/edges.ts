/**
 * Two behaviours every bottom-pinned surface shares.
 *
 * `aboveKeyboard` (StickyActionBar, FormFooter's sticky form, the docked
 * Dialog and ConfirmDialog, every bottom Sheet and BottomSheet): iOS Safari
 * does not resize the layout viewport for the software keyboard, so a `fixed`
 * or `sticky` bottom surface sits behind it. The visual viewport does shrink:
 * the difference is the keyboard. The action writes it to `--kb-inset` and the
 * visible height to `--vv-h`, and sets `data-keyboard` while it is open; the
 * surface's classes lift it by that much and cap its height (a URL bar
 * collapsing moves the visual viewport by far less than a keyboard, so
 * anything under 120px is ignored). A pinch-zoom also shrinks the visual
 * viewport (height = innerHeight / scale) without any keyboard, so while the
 * page is zoomed the last state is kept instead of read as a keyboard.
 * Inside a sheet or a docked dialog the surface ends at the keyboard already,
 * so a footer pinned in one is not lifted again.
 *
 * `scrollEdge` (the bars, the Dialog and Sheet footers, `stickyFooter`):
 * `data-scrolled` (a fade or a raised edge, by the surface's classes) is set
 * only while the surface is pinned
 * (fixed or sticky) and content continues under it; at the end of the
 * content, or once the surface stands in the flow (StickyActionBar's
 * `desktop="static"` row from md), it lies flat. The scroller is the nearest
 * scrolling ancestor, or the one passed in, for a footer whose scroller is a
 * sibling (`use:scrollEdge={el}`). A pinned surface that covers the bottom of
 * its own scroller (a sticky footer inside it, a fixed bar over the page)
 * also gives that scroller `scroll-padding-bottom`, so a field that takes
 * focus while tabbing down scrolls clear of it (WCAG 2.4.11). A footer that
 * sits after its scroller (the documented Sheet and Dialog layout) covers
 * nothing and needs no clearance. A bar at the window's foot also publishes
 * its height as `--au-pinned-foot-h`, for the toast stack.
 */
import { DEV } from "esm-env";

const KEYBOARD_MIN_PX = 120;

/** Surfaces that end where the keyboard starts: what is pinned inside one stands above it already. */
const ON_KEYBOARD = '[data-slot="sheet-content"], [data-slot="dialog-content"]:not([data-presentation="fullscreen"])';

export function aboveKeyboard(node: HTMLElement) {
  const vv = typeof window !== "undefined" ? window.visualViewport : null;
  if (!vv) return {};
  const update = (resized: boolean) => {
    if (vv.scale > 1.01) return;
    const inset = window.innerHeight - vv.height * vv.scale - vv.offsetTop;
    const open = inset > KEYBOARD_MIN_PX && !node.parentElement?.closest(ON_KEYBOARD);
    const opens = open && !node.hasAttribute("data-keyboard");
    node.style.setProperty("--kb-inset", open ? `${Math.round(inset)}px` : "0px");
    if (open) node.style.setProperty("--vv-h", `${Math.round(vv.height)}px`);
    else node.style.removeProperty("--vv-h");
    node.toggleAttribute("data-keyboard", open);
    // The node is lower from here on: the field that opened the keyboard may
    // stand behind its footer now. A pan of the visual viewport can cross the
    // threshold too, but then the person is looking somewhere else.
    const field = document.activeElement;
    if (resized && opens && node.contains(field)) field?.scrollIntoView?.({ block: "nearest" });
  };
  const onResize = () => update(true);
  const onPan = () => update(false);
  vv.addEventListener("resize", onResize);
  vv.addEventListener("scroll", onPan);
  update(true);
  return {
    destroy() {
      vv.removeEventListener("resize", onResize);
      vv.removeEventListener("scroll", onPan);
    },
  };
}

const OVERLAY_ROOT = '[data-slot="dialog-content"], [data-slot="sheet-content"]';
// Candidates for an overlay's own scroller, checked by computed style.
const SCROLLER_HINT = '[class*="overflow-y-auto"], [class*="overflow-auto"], [class*="overflow-y-scroll"]';

function scrolls(el: Element): boolean {
  const oy = getComputedStyle(el).overflowY;
  return oy === "auto" || oy === "scroll";
}

/**
 * The scroller an edge reflects: the nearest scrolling ancestor; inside an
 * overlay, or a `position: fixed` shell of its own (EntryFormShell), that
 * does not scroll itself, its scroll region (marked `data-scroll-region`,
 * else its first scrolling descendant), because the page behind a modal
 * surface is never the answer. Outside both: the page.
 */
function scrollParent(node: HTMLElement): HTMLElement | null | "none" {
  for (let el = node.parentElement; el; el = el.parentElement) {
    if (scrolls(el)) return el;
    const overlay = el.matches(OVERLAY_ROOT);
    if (overlay || getComputedStyle(el).position === "fixed") {
      const marked = el.querySelector<HTMLElement>("[data-scroll-region]");
      if (marked) return marked;
      for (const c of el.querySelectorAll<HTMLElement>(SCROLLER_HINT)) if (scrolls(c)) return c;
      if (DEV && !overlay)
        console.warn(
          "scrollEdge: this surface sits in a fixed shell without a scroll region; mark the region with data-scroll-region or pass it in.",
          node,
        );
      return "none";
    }
  }
  return null;
}

/** The scroller's visible bottom edge in viewport px, and the scale an entrance transform applies to it. */
function scrollerBox(scroller: HTMLElement | null) {
  if (!scroller) return { bottom: window.innerHeight, height: window.innerHeight, pad: 0, k: 1 };
  const s = scroller.getBoundingClientRect();
  const k = scroller.offsetHeight > 0 && s.height > 0 ? s.height / scroller.offsetHeight : 1;
  return {
    bottom: s.top + (scroller.clientTop + scroller.clientHeight) * k,
    height: scroller.clientHeight,
    pad: (parseFloat(getComputedStyle(scroller).paddingBottom) || 0) * k,
    k,
  };
}

/**
 * Whether the surface is pinned over content right now. Fixed: always. In
 * the flow (`static`, a desktop row): never. Sticky after its scroller (the
 * Sheet and EntryFormShell footers): pinned by the layout. Sticky inside its
 * scroller: only while it is actually stuck at its inset; resting in the
 * flow at the end of the content (above the scroller's bottom padding) it
 * is part of the page, with no edge and nothing to clear.
 */
function pinned(node: HTMLElement, scroller: HTMLElement | null): boolean {
  const cs = getComputedStyle(node);
  if (cs.position === "fixed") return true;
  if (cs.position !== "sticky") return false;
  if (scroller && !scroller.contains(node)) return true;
  const box = scrollerBox(scroller);
  const inset = (parseFloat(cs.bottom) || 0) * box.k;
  return node.getBoundingClientRect().bottom >= box.bottom - box.pad - inset - 1.5;
}

/**
 * How many px of the scroller's visible bottom a pinned surface covers: 0
 * when it is not pinned (a `static` bar on desktop, a hidden one, a sticky
 * footer resting in the flow), never more than half the visible height (a
 * surface standing mid-screen is not a footer), which with the keyboard open
 * is the height above it. `isPinned` passes in a reading the caller already
 * made.
 */
export function coveredBottom(
  node: HTMLElement,
  scroller: HTMLElement | null,
  isPinned = pinned(node, scroller),
): number {
  if (!isPinned) return 0;
  const r = node.getBoundingClientRect();
  if (r.height === 0) return 0;
  const box = scrollerBox(scroller);
  const covered = Math.round(box.bottom - r.top);
  const keyboard = node.hasAttribute("data-keyboard")
    ? parseFloat(node.style.getPropertyValue("--kb-inset")) || 0
    : 0;
  return Math.max(0, Math.min(covered, Math.round((box.height + keyboard) / 2)));
}

// Two pinned surfaces can share one scroller (a StickyActionBar over the page
// and a sticky FormFooter): each claims its clearance, the scroller keeps the
// largest, and its own value comes back when the last claim is gone.
type Claims = { prev: string; by: Map<HTMLElement, number> };
const CLAIMS = new WeakMap<HTMLElement, Claims>();

function claim(holder: HTMLElement, node: HTMLElement, px: number) {
  let c = CLAIMS.get(holder);
  if (!c) {
    if (px <= 0) return;
    c = { prev: holder.style.scrollPaddingBottom, by: new Map() };
    CLAIMS.set(holder, c);
  }
  if (px > 0) c.by.set(node, px);
  else c.by.delete(node);
  if (c.by.size === 0) {
    holder.style.scrollPaddingBottom = c.prev;
    CLAIMS.delete(holder);
    return;
  }
  holder.style.scrollPaddingBottom = `${Math.max(...c.by.values()) + 8}px`;
}

// Every bar at the window's foot, with the height it takes there. The
// document root carries the tallest as `--au-pinned-foot-h`: the toast stack
// stands above it.
const FOOT = new Map<HTMLElement, number>();

function publishFoot(node: HTMLElement, px: number) {
  if ((FOOT.get(node) ?? 0) === px) return;
  if (px > 0) FOOT.set(node, px);
  else FOOT.delete(node);
  const root = document.documentElement.style;
  if (FOOT.size > 0) root.setProperty("--au-pinned-foot-h", `${Math.max(...FOOT.values())}px`);
  else root.removeProperty("--au-pinned-foot-h");
}

/** What fits under a bar at the window's foot (px): a tab bar, the gap below a page drawn as a sheet, the page's own end. */
const FOOT_GAP = 96;

/**
 * From the window's bottom edge up to the top of a bar at the window's foot,
 * what stands below the bar included. `stays`: the bar is pinned, or rests at
 * the end of the page; one that is only passing by with the content would take
 * the stack along. 0 for a bar in the flow, in an overlay (the toasts keep
 * clear of that by themselves), further up or taller than half the window, and
 * for a SelectionBar's dock, which stays in the page while closed and publishes
 * its own height. The keyboard's height comes off again: the stack adds it.
 */
function footHeight(node: HTMLElement, stays: boolean): number {
  if (!stays) return 0;
  if (node.dataset.slot === "selection-dock" || node.closest(OVERLAY_ROOT)) return 0;
  if (!["fixed", "sticky"].includes(getComputedStyle(node).position)) return 0;
  const { top, bottom, height } = node.getBoundingClientRect();
  const foot = window.innerHeight - (parseFloat(node.style.getPropertyValue("--kb-inset")) || 0);
  if (height === 0 || top >= foot || foot - bottom > FOOT_GAP) return 0;
  const px = Math.round(foot - top);
  return px <= window.innerHeight / 2 ? px : 0;
}

export function scrollEdge(node: HTMLElement, scroller?: HTMLElement | null) {
  if (typeof window === "undefined") return {};
  let teardown = () => {};
  const setup = (explicit?: HTMLElement | null) => {
    teardown();
    const found = explicit ?? scrollParent(node);
    if (found === "none") {
      node.toggleAttribute("data-scrolled", false);
      teardown = () => {};
      return;
    }
    const parent = found;
    const target: HTMLElement | Window = parent ?? window;
    const holder = parent ?? document.documentElement;
    let clearance = -1;
    const update = () => {
      const below = parent
        ? parent.scrollTop + parent.clientHeight < parent.scrollHeight - 2
        : window.scrollY + window.innerHeight < document.documentElement.scrollHeight - 2;
      const isPinned = pinned(node, parent);
      node.toggleAttribute("data-scrolled", below && isPinned);
      publishFoot(node, footHeight(node, isPinned || !below));
      const next = coveredBottom(node, parent, isPinned);
      if (next === clearance) return;
      clearance = next;
      claim(holder, node, next);
    };
    target.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    // The on-screen keyboard moves the bar (`aboveKeyboard`), and nothing else tells.
    const viewport = window.visualViewport;
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    // Content that grows or shrinks (a field appears, a list loads) changes
    // the answer without a scroll: the scroller's children are watched for
    // size, and children added later join the watch.
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    ro?.observe(parent ?? document.documentElement);
    if (parent) for (const child of parent.children) ro?.observe(child);
    const mo =
      parent && typeof MutationObserver !== "undefined"
        ? new MutationObserver((records) => {
            for (const r of records)
              for (const n of r.addedNodes) if (n instanceof Element) ro?.observe(n);
            update();
          })
        : null;
    mo?.observe(parent as HTMLElement, { childList: true });
    update();
    ro?.observe(node, { box: "border-box" });
    teardown = () => {
      target.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      ro?.disconnect();
      mo?.disconnect();
      publishFoot(node, 0);
      claim(holder, node, 0);
    };
  };
  setup(scroller);
  return {
    update(next?: HTMLElement | null) {
      setup(next);
    },
    destroy() {
      teardown();
    },
  };
}

/** The nearest `position: fixed` element at or above `el`. */
function fixedAncestor(el: Element | null): HTMLElement | null {
  for (let e = el; e; e = e.parentElement) {
    if (e instanceof HTMLElement && getComputedStyle(e).position === "fixed") return e;
  }
  return null;
}

/** Everything at a point of the window, front to back; nothing where the document cannot say (a DOM in a test). */
const hits = (x: number, y: number): Element[] => document.elementsFromPoint?.(x, y) ?? [];

/** Where a stuck footer sits in its own scroller, and what of it is another's to clear. */
interface RestPlace {
  /** Its `bottom`: below 0 over padding no bar needs, above 0 over a bar the padding does not clear. */
  offset: number;
  /** It sits on a fixed bar, so the home indicator is that bar's to clear. */
  bar: boolean;
  /** How far something of that bar (a raised action) stands above its edge. */
  lift: number;
}

/**
 * Where a sticky footer inside a scroller of its own comes to rest. A sticky
 * box stops at the scroller's padding edge, so without help the page scrolls
 * through the padding strip below the footer, or a bar taller than the padding
 * lies over its buttons. `offset` puts the stuck footer, at its own height:
 *
 * - onto the top of a fixed bottom bar (the tab bar) that ends where the
 *   scroller ends, whatever the shell pads its <main> by;
 * - with no such bar, onto the scroller's bottom edge: the padding is the
 *   consumer's own spacing.
 *
 * In both cases nothing scrolls below the footer and no empty band stands under
 * its buttons; at the end of the content it rests in the flow, above the
 * padding. All 0 for a footer after its scroller (a flex sibling). The bar is
 * found by hit-testing the scroller's bottom edge: a bar with
 * `pointer-events: none`, or one taller than half the scroller, is not seen,
 * and the footer then drops to the edge, behind such a bar.
 */
export function restPlaceOf(node: HTMLElement, scroller: HTMLElement): RestPlace {
  if (!scroller.contains(node)) return { offset: 0, bar: false, lift: 0 };
  const pad = parseFloat(getComputedStyle(scroller).paddingBottom) || 0;
  const s = scroller.getBoundingClientRect();
  const bottom = s.top + scroller.clientTop + scroller.clientHeight;
  const r = node.getBoundingClientRect();
  const bars = new Map<HTMLElement, number>();
  const columns = [r.left + 8, (r.left + r.right) / 2, r.right - 8];
  for (const x of columns)
    for (const hit of hits(x, bottom - 1)) {
      const chrome = fixedAncestor(hit);
      if (!chrome || chrome.contains(scroller) || node.contains(chrome)) continue;
      // Chrome is a bar along the bottom edge, not a full-screen layer (a
      // toast host, a scrim) that happens to be fixed over the same point, and
      // it ends with this scroller: a box in the page that scrolls past the
      // window's own tab bar does not rest on it.
      const c = chrome.getBoundingClientRect();
      if (c.height > scroller.clientHeight / 2 || Math.abs(c.bottom - bottom) > 1.5) continue;
      bars.set(chrome, c.top);
    }
  if (!bars.size) return { offset: -Math.round(pad) || 0, bar: false, lift: 0 };
  const top = Math.min(...bars.values());
  let lift = 0;
  for (const x of columns)
    for (const hit of hits(x, top - 2)) {
      const chrome = fixedAncestor(hit);
      if (chrome && bars.has(chrome)) lift = Math.max(lift, top - hit.getBoundingClientRect().top);
    }
  return { offset: Math.round(bottom - top - pad) || 0, bar: true, lift: Math.round(lift) };
}

/**
 * Both behaviours a bottom-pinned footer of your own needs, in one action:
 * `use:stickyFooter` beside the STICKY_FOOTER classes (FormFooter.svelte).
 * The classes pin it; this lifts it onto the iOS keyboard, sets
 * `data-scrolled` while the form continues under it (the classes let the form
 * fade into the footer then), gives the scroller its clearance and
 * sets `--sticky-bottom`, `--sticky-safe` and `--sticky-lift` (restPlaceOf),
 * which the classes read to sit the footer on the tab bar, or flush on the
 * scroller's bottom edge where no bar is, and `--sticky-edge`, that edge, from
 * which the keyboard is counted. In a page that scrolls as a whole it
 * sets none of them: there the classes read what AppShell publishes about its
 * bar. A unit test fails a STICKY_FOOTER that comes
 * without it. Pass the scroller when it is a sibling the footer cannot find.
 */
export function stickyFooter(node: HTMLElement, scroller?: HTMLElement | null) {
  // A marker the phone tab bar reads to step its FAB aside while a form
  // footer is docked (the pink + sat under the invoice submit).
  node.setAttribute("data-sticky-footer", "");
  const kb = aboveKeyboard(node) as { destroy?: () => void };
  let explicit = scroller;
  let frame = 0;
  let watched: HTMLElement | null = null;
  let scrolled = false;
  let edge: { update?: (next?: HTMLElement | null) => void; destroy?: () => void } | undefined;
  /** What this action wrote: a value the page put on the footer itself stays. */
  const written = new Set<string>();
  const set = (name: string, value: string | null) => {
    if (value !== null) {
      written.add(name);
      node.style.setProperty(name, value);
    } else if (written.delete(name)) node.style.removeProperty(name);
  };
  const rest = () => {
    if (typeof window === "undefined") return;
    const found = explicit ?? scrollParent(node);
    const el = found === "none" ? null : found;
    const at = el && restPlaceOf(node, el);
    // AppShell's main as the scroller: its bar is a row under it, never over it,
    // and only its tokens say that it is there and how far its action stands up.
    const main = el?.matches('[data-slot="app-shell-main"]');
    set("--sticky-bottom", found ? `${at?.offset ?? 0}px` : null);
    // The keyboard covers the bar and the padding alike: over it the footer counts from the scroller's own edge.
    const pad = el?.contains(node) ? Math.round(parseFloat(getComputedStyle(el).paddingBottom) || 0) : 0;
    set("--sticky-edge", found ? `${-pad || 0}px` : null);
    set(
      "--sticky-safe",
      !found
        ? null
        : at?.bar
          ? "0px"
          : main
            ? "calc(env(safe-area-inset-bottom, 0px) - var(--tabbar-h, 0px))"
            : "env(safe-area-inset-bottom, 0px)",
    );
    set("--sticky-lift", !found ? null : main ? "var(--fab-overhang, 0px)" : `${at?.lift ?? 0}px`);
    // Pinned on the lower edge of the app shell's main, the footer covers a piece of that edge.
    node.toggleAttribute("data-on-main", !!main);
    watch(el);
  };
  // Chrome that mounts late (after the one re-read below) or a shell that
  // changes its padding is caught when the scroller resizes, or at the
  // first scroll, the moment the footer starts to stick.
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => rest()) : null;
  // A bar outside the window cannot be hit: a scroller further down the page is
  // read again when its bottom edge has come in, clear of the window's lower
  // edge. The root reaches far up, so all of the scroller is in it from then on,
  // however it came: step by step, or in one jump of the page.
  const io =
    typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver((seen) => seen.some((s) => s.isIntersecting) && rest(), {
          root: node.ownerDocument,
          rootMargin: "1000000px 0px -1% 0px",
          threshold: 0.999,
        })
      : null;
  const onScroll = () => {
    if (scrolled) return;
    scrolled = true;
    rest();
  };
  const watch = (el: HTMLElement | null) => {
    if (el === watched) return;
    if (watched) {
      ro?.unobserve(watched);
      io?.unobserve(watched);
      watched.removeEventListener("scroll", onScroll);
    }
    watched = el;
    if (el) {
      ro?.observe(el);
      io?.observe(el);
      el.addEventListener("scroll", onScroll, { passive: true });
    }
    // Another scroller than before (a sheet in a low window scrolls as one,
    // turned upright its Body does): the fade and the clearance follow it.
    edge?.update?.(explicit);
  };
  rest();
  // The chrome may mount in the same tick as the form: read once more after layout.
  if (typeof window !== "undefined") {
    frame = requestAnimationFrame(rest);
    window.addEventListener("resize", rest);
  }
  edge = scrollEdge(node, scroller);
  return {
    update(next?: HTMLElement | null) {
      explicit = next;
      scrolled = false;
      rest();
      edge?.update?.(next);
    },
    destroy() {
      kb.destroy?.();
      edge?.destroy?.();
      edge = undefined;
      watch(null);
      ro?.disconnect();
      io?.disconnect();
      if (typeof window !== "undefined") {
        cancelAnimationFrame(frame);
        window.removeEventListener("resize", rest);
      }
      for (const name of [...written]) set(name, null);
      node.removeAttribute("data-on-main");
    },
  };
}
