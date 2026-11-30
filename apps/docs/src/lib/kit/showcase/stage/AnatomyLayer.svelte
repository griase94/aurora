<!-- Anatomy: numbered pins on the parts the entry names, placed by the
     Handbuch's own rule (apps/docs/src/lib/kit/handbuch/pin.ts + pin-dom.ts): an ink
     tag, off the part's words, clear of every other pin and small mark, with
     a forced-colours outline. One rule for both sites. A part whose text is
     right-aligned (an amount) is pinned from its inline end, where the value
     is. In a frame the pins wait for the overlay's entrance to finish and
     follow the frame's size; a pin outside the frame's viewport is not
     reported as drawn (the legend claimed pins nobody could see). -->
<script lang="ts">
  import type { AnatomyPin } from "../contract";
  import { PIN_CLASS, PIN_REACH, SMALL_PART, candidatesFor, placePins, type Rect } from "../../handbuch/pin";
  import { boxOf, isTextLike, linesOf, painted } from "../../handbuch/pin-dom";
  let {
    root,
    on,
    pins,
    tick = 0,
    ondrawn,
    portals = false,
  }: {
    root: HTMLElement | undefined;
    on: boolean;
    pins: AnatomyPin[];
    tick?: unknown;
    /** The parts drawn, or null while the layer is off (nothing measured). */
    ondrawn?: (parts: number[] | null) => void;
    /** In a frame, an overlay's parts portal to <body>: look there too. */
    portals?: boolean;
  } = $props();
  let layer: HTMLDivElement | undefined = $state();
  let spots = $state<{ n: number; x: number; y: number }[]>([]);
  function measure() {
    if (!on || !root || !layer) {
      spots = [];
      ondrawn?.(null);
      return;
    }
    const base = layer.getBoundingClientRect();
    const spec = root.querySelector("[data-specimen]:not([inert] *)") ?? root;
    const local = (r: DOMRect): Rect => ({ left: r.left - base.left, top: r.top - base.top, right: r.right - base.left, bottom: r.bottom - base.top });
    // A text run's box reaches past its glyphs; a tag grazing those 2px is beside the words.
    const words = (r: DOMRect): Rect => {
      const l = local(r);
      return { ...l, top: l.top + 2, bottom: l.bottom - 2 };
    };
    // eslint-disable-next-line svelte/prefer-svelte-reactivity -- built and read inside one measure() call, never state
    const nodes = new Map<number, Element>();
    for (const p of pins) {
      // The first match a reader sees: an sr-only copy of a figure (a
      // money value's spoken twin) is 1 px at the card's corner, and its
      // pin floated there (StatCard's value pin 70 px above the card).
      const seen = (x: Element) => {
        const b = x.getBoundingClientRect();
        return b.width > 1 && b.height > 1;
      };
      const all = [...spec.querySelectorAll(p.selector)];
      const el = all.find(seen) ?? all[0] ?? (portals ? [...document.body.querySelectorAll(p.selector)].find((x) => (!root.contains(x) || spec.contains(x)) && seen(x)) : null);
      if (el && !layer.contains(el)) nodes.set(p.n, el);
    }
    const items: { n: number; candidates: { x: number; y: number }[]; ownText: Rect[] }[] = [];
    for (const [n, node] of nodes) {
      const r = boxOf(node);
      if (!r) continue;
      const own = linesOf(node);
      const line = own[0];
      const lineRight = line
        ? Math.max(...own.filter((l) => Math.abs(l.top + l.height / 2 - (line.top + line.height / 2)) < line.height / 2).map((l) => l.right))
        : 0;
      const align = getComputedStyle(node).textAlign;
      const fromEnd = align === "right" || align === "end";
      const cx0 = r.left - base.left;
      // Mirrored across the part: the rule's start-side spots become end-side ones.
      const mirror = (c: { x: number; y: number }) => (fromEnd ? { x: cx0 + r.width - (c.x - cx0), y: c.y } : c);
      // A part that fills the frame (a scrim) takes its pin inside its own
      // top-left corner: every spot the rule offers lies off-screen (the
      // scrim's pin was never drawn, and the legend called it absent).
      const fills = r.width >= base.width * 0.9 && r.height >= innerHeight * 0.9;
      const inner = fills ? [{ x: Math.max(r.left, 0) - base.left + 28, y: Math.max(r.top, 0) - base.top + 28 }] : [];
      // In an overlay frame, a part inside the surface keeps its pin on the
      // surface: a spot above it sat on the ghost page under the scrim and
      // read as a pin on the page (BottomSheet's grabber).
      const surface = portals ? node.closest('[role="dialog"], [role="menu"], [data-slot$="-content"]') : null;
      const sr = surface && surface !== node ? surface.getBoundingClientRect() : null;
      const onSurface = (c: { x: number; y: number }) =>
        !sr || (c.x + base.left >= sr.left + 4 && c.x + base.left <= sr.right - 4 && c.y + base.top >= sr.top + 4 && c.y + base.top <= sr.bottom - 4);
      items.push({
        n,
        ownText: own.map(words),
        candidates: [...inner, ...candidatesFor({
          left: r.left - base.left,
          top: r.top - base.top,
          width: r.width,
          height: r.height,
          textLike: isTextLike(node),
          firstLine: line && { left: line.left - base.left, top: line.top - base.top, height: line.height, width: lineRight - line.left },
          textTop: own.length > 0 ? Math.min(...own.map((l) => l.top)) - base.top : null,
          container: [...nodes.values()].some((other) => other !== node && node.contains(other)),
          unpainted: !painted(node),
        })
          .map(mirror)
          .sort((a, b) => Number(onSurface(b)) - Number(onSurface(a)))],
      });
    }
    const marks = [...spec.querySelectorAll("svg, img, input:not(.sr-only), select")]
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width > 1 && r.height > 1 && r.width < 64 && r.height < 64)
      .map(local);
    const smallParts = [...nodes.values()]
      .filter((node) => !isTextLike(node))
      .map((node) => boxOf(node))
      .filter((r): r is DOMRect => !!r && (r.width < SMALL_PART || r.height < SMALL_PART))
      .map(local);
    spots = placePins(items, [...linesOf(spec).map(words), ...marks, ...smallParts], { width: base.width, ...(portals ? { top: PIN_REACH - base.top, bottom: innerHeight - PIN_REACH - base.top } : {}) }).map(({ n, x, y }) => ({ n, x, y }));
    // Which parts this state shows, so the legend can say which it does not:
    // in a frame, only pins inside its viewport count.
    const seen = portals ? spots.filter((s) => s.y + base.top >= 0 && s.y + base.top <= innerHeight && s.x + base.left >= 0 && s.x + base.left <= innerWidth) : spots;
    ondrawn?.(seen.map((s) => s.n));
  }
  /**
   * After every finite animation that moves the parts has finished: a
   * dialog's entrance in a frame (measured mid-flight, its pins went
   * off-screen), and on the stage the specimen's zoom, a transform with a
   * transition (StatCard's pins floated 70 px above the card, Select's
   * chevron pin sat 60 px left of the chevron). An endless animation (a
   * spinner) is not waited for.
   */
  async function settled() {
    const all = portals ? (document.getAnimations?.() ?? []) : (root?.getAnimations?.({ subtree: true }) ?? []);
    const finite = all.filter((a) => {
      const end = a.effect?.getComputedTiming().endTime;
      return typeof end === "number" && Number.isFinite(end);
    });
    await Promise.all(finite.map((a) => a.finished.catch(() => undefined)));
    requestAnimationFrame(() => requestAnimationFrame(measure));
  }
  $effect(() => {
    void on;
    void tick;
    void settled();
  });
  // Re-measured when the host resizes, when the stage's zoom changes and
  // when a transition inside it ends, on the stage as in a frame.
  $effect(() => {
    const r = root;
    if (!r || !on) return;
    const again = () => void settled();
    const ro = new ResizeObserver(again);
    ro.observe(r);
    const mo = new MutationObserver(again);
    mo.observe(r, { subtree: true, attributes: true, attributeFilter: ["data-zoom", "data-state"] });
    r.addEventListener("transitionend", again);
    addEventListener("resize", again);
    return () => {
      ro.disconnect();
      mo.disconnect();
      r.removeEventListener("transitionend", again);
      removeEventListener("resize", again);
    };
  });
</script>

<div bind:this={layer} class="pointer-events-none absolute inset-0 z-10" aria-hidden="true">
  {#each spots as s (s.n)}
    <span class="{PIN_CLASS} absolute -translate-x-1/2 -translate-y-1/2" style:left="{s.x}px" style:top="{s.y}px" data-kit-pin={s.n}>{s.n}</span>
  {/each}
</div>
