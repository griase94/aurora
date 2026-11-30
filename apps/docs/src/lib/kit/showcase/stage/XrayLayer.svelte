<!-- X-ray: each live component gets a dashed outline and a <Name> tag. Tags
     sit OUTSIDE the component's box, placed round it until they collide with
     nothing: no other component, no other tag and no line of text anywhere in
     the scene (the plate's theme labels included). A tag is measured with
     the font it is drawn in, not estimated. A small component may carry its
     tag on its own bottom edge. When nothing round its component is free,
     the tag moves to the nearest free spot of the scene and a leader line
     points back, 8 px clear of every other component and tag; no later tag
     sits on an earlier leader. On the dusk plate a tag stays in its own
     component's half, off the seam (geometry.ts, tested). -->
<script lang="ts">
  import { t } from "../i18n/strings";
  import { unionRect, placeLabelFree, nearestFreeSpot, edgePoint, edgeSlots, grow, overlaps, segmentHits, type Box } from "./geometry";

  let {
    root,
    on,
    tick = 0,
    portals = false,
  }: {
    root: HTMLElement | undefined;
    on: boolean;
    tick?: unknown;
    /** In an overlay's frame: the entry's tag outlines the portalled surface, not its trigger under the scrim. */
    portals?: boolean;
  } = $props();
  type Item = { name: string; box: Box; label: Box; leader?: { x1: number; y1: number; x2: number; y2: number } };
  /** The suffix that marks a stand-in's tag (its width is counted with the name). */
  const STAND_IN = " stand-in";
  let items = $state<Item[]>([]);
  let layer: HTMLDivElement | undefined = $state();
  let probe: HTMLSpanElement | undefined = $state();

  let ctx: CanvasRenderingContext2D | null = null;
  /** The tag's width in its own font (sc-mono 11 px) plus its 6 px side padding. */
  function labelWidth(name: string): number {
    if (probe) {
      ctx ??= document.createElement("canvas").getContext("2d");
      if (ctx) {
        const cs = getComputedStyle(probe);
        ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        return Math.ceil(ctx.measureText(`<${name}>`).width + 12);
      }
    }
    return Math.ceil(name.length * 6.8 + 14);
  }

  /** Every line box of text in the scene, as obstacles, relative to the layer. */
  function textBoxes(base: DOMRect): Box[] {
    if (!root) return [];
    const out: Box[] = [];
    const scene = root.closest("[data-dusk]") ?? root;
    const walk = document.createTreeWalker(scene, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.textContent?.trim() && !n.parentElement?.closest("[data-xray-layer]") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
    });
    const range = document.createRange();
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement;
      if (el && el.closest("[data-dusk-night]")) continue;
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) if (r.width > 0.5 && r.height > 0.5) out.push({ x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height });
    }
    // A pill or chip is an obstacle as a whole, not only its letters: a tag
    // touching the Beiträge pill's tint read as part of it.
    const seen = new WeakSet<Element>();
    const walk2 = document.createTreeWalker(scene, NodeFilter.SHOW_TEXT);
    for (let n = walk2.nextNode(); n; n = walk2.nextNode()) {
      if (!n.textContent?.trim()) continue;
      let el = n.parentElement;
      for (let k = 0; el && k < 3 && el !== scene; k++, el = el.parentElement) {
        if (seen.has(el) || el.closest("[data-dusk-night], [data-xray-layer]")) break;
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        if (r.height > 40) break;
        if (cs.backgroundColor !== "rgba(0, 0, 0, 0)" && cs.backgroundColor !== "transparent") {
          seen.add(el);
          out.push({ x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height });
          break;
        }
      }
    }
    for (const el of scene.querySelectorAll<HTMLElement>(".sc-twin-label")) {
      const r = el.getBoundingClientRect();
      out.push({ x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height });
    }
    // The dusk seam (line and knob) is an obstacle too: a tag across it was
    // cut in two by the white line, 8 px either side.
    for (const el of scene.querySelectorAll<HTMLElement>("[data-seam]")) {
      const r = el.getBoundingClientRect();
      const mid = r.left + r.width / 2;
      out.push({ x: mid - 8 - base.left, y: r.top - base.top, w: 16, h: r.height });
      const knob = el.querySelector("[role=slider]")?.getBoundingClientRect();
      if (knob) out.push({ x: knob.left - base.left - 4, y: knob.top - base.top - 4, w: knob.width + 8, h: knob.height + 8 });
    }
    return out;
  }

  function measure() {
    if (!on || !root || !layer) {
      items = [];
      return;
    }
    const base = layer.getBoundingClientRect();
    const markers = Array.from(root.querySelectorAll<HTMLElement>("[data-xr]")).filter((m) => !m.closest("[inert]") || root.hasAttribute("inert"));
    const boxes = markers
      .map((m) => {
        const r = unionRect(m);
        // A docs stand-in's tag says so: "<PageHeader> stand-in".
        const name = m.dataset["xr"]! + (m.hasAttribute("data-xr-stand-in") ? STAND_IN : "");
        return r ? { name, box: { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height } } : null;
      })
      .filter((x): x is { name: string; box: Box } => !!x && x.box.w > 0);
    if (portals && boxes.length) {
      // The overlay itself lives in <body>, outside the marker that wraps
      // its trigger: the entry's tag names the open surface (the tag sat
      // on the trigger under the scrim, and nothing showed).
      const surfaces = [...document.body.querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]')].filter(
        (el) => !root.contains(el) && el.getClientRects().length > 0,
      );
      const u = surfaces.map((el) => el.getBoundingClientRect()).reduce<DOMRect | null>((acc, r) => (acc ? new DOMRect(Math.min(acc.left, r.left), Math.min(acc.top, r.top), Math.max(acc.right, r.right) - Math.min(acc.left, r.left), Math.max(acc.bottom, r.bottom) - Math.min(acc.top, r.top)) : r), null);
      if (u) boxes[0] = { name: boxes[0]!.name, box: { x: u.left - base.left, y: u.top - base.top, w: u.width, h: u.height } };
    }
    const texts = textBoxes(base);
    const bounds = { x: 2, y: 2, w: base.width - 4, h: base.height - 4 };
    // On the dusk plate each tag stays in its component's own half.
    const seamEl = root.closest("[data-dusk]")?.querySelector<HTMLElement>("[data-seam]");
    const sr = seamEl?.getBoundingClientRect();
    const seamX = sr && sr.width ? sr.left + sr.width / 2 - base.left : null;
    const placed: Box[] = [];
    const leaders: { a: { x: number; y: number }; b: { x: number; y: number } }[] = [];
    // A tag never sits on a leader drawn before it.
    const onLeader = (c: Box) => leaders.some((l) => segmentHits(l.a, l.b, grow(c, 2), 0));
    const out: Item[] = [];
    for (const [i, b] of boxes.entries()) {
      const w = labelWidth(b.name);
      const h = 16;
      const contains = (o: Box, x: Box) => o.x <= x.x + 0.5 && o.y <= x.y + 0.5 && o.x + o.w >= x.x + x.w - 0.5 && o.y + o.h >= x.y + x.h - 0.5;
      let own = bounds;
      if (seamX !== null && seamX > 8 && seamX < base.width - 8) {
        const cx = b.box.x + b.box.w / 2;
        own = cx < seamX ? { ...bounds, w: Math.max(0, seamX - 8 - bounds.x) } : { ...bounds, x: seamX + 8, w: Math.max(0, bounds.x + bounds.w - seamX - 8) };
      }
      // A parent's box (a tile round a chip) is not an obstacle: a label
      // inside it is still outside its own component. Text always is.
      const others = boxes.filter((o, j) => j !== i && !contains(o.box, b.box)).map((o) => o.box);
      const obstacles = [...others, ...placed, ...texts.filter((tb) => !contains(b.box, tb))];
      let label = placeLabelFree(b.box, w, h, obstacles, own, onLeader);
      let leader: Item["leader"];
      if (!label && b.box.h <= 48) {
        const inside = (c: Box) => c.x >= own.x && c.y >= own.y && c.x + c.w <= own.x + own.w && c.y + c.h <= own.y + own.h;
        label = edgeSlots(b.box, w, h).find((c) => inside(c) && !obstacles.some((o) => overlaps(c, o)) && !texts.some((tb) => overlaps(c, tb)) && !onLeader(c)) ?? null;
      }
      if (!label) {
        // Leaders keep 8 px off every other component and tag, and 4 px off
        // every line of text but the component's own (the medallion's
        // leader struck through „23,80 €“); failing that, 2 px; failing
        // that, a near miss beats no tag.
        const foreignText = texts.filter((tb) => !contains(b.box, tb)).map((tb) => grow(tb, 4));
        for (const pad of [8, 2, -1]) {
          const crossing = pad < 0 ? [] : [...[...others, ...placed].map((o) => grow(o, pad)), ...foreignText];
          label = nearestFreeSpot(b.box, w, h, [...obstacles, ...texts], own, 10, crossing, onLeader);
          if (label) break;
        }
        if (label) {
          const from = { x: label.x + label.w / 2, y: label.y + label.h / 2 };
          const to = edgePoint(b.box, from);
          leader = { x1: from.x, y1: from.y, x2: to.x, y2: to.y };
          leaders.push({ a: from, b: to });
        }
      }
      if (!label) {
        // Nowhere free: the tag sits in the component's own top inset, or
        // straddles its top or bottom edge, so a box is never drawn
        // nameless (AuslageStatusChip at 320 lost its tag).
        const fits = (c: Box) => c.x >= own.x && c.y >= own.y && c.x + c.w <= own.x + own.w && c.y + c.h <= own.y + own.h && !placed.some((o) => overlaps(c, o));
        const left = Math.min(b.box.x, own.x + own.w - w);
        label = [
          ...(b.box.w >= w + 8 && b.box.h >= h + 8 ? [{ x: b.box.x + 4, y: b.box.y + 4, w, h }] : []),
          { x: left, y: b.box.y - h / 2, w, h },
          { x: left, y: b.box.y + b.box.h - h / 2, w, h },
        ].find(fits) ?? null;
      }
      if (!label) continue;
      placed.push(label);
      out.push({ ...b, label, ...(leader ? { leader } : {}) });
    }
    items = out;
  }

  // Settled once per change: a spring moves the seam for a few frames, and
  // one measure after it lands is enough.
  let pending = 0;
  $effect(() => {
    void on;
    void tick;
    void root;
    clearTimeout(pending);
    pending = window.setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(measure)), 60);
    return () => clearTimeout(pending);
  });
  $effect(() => {
    const r = root;
    if (!r) return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(r);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  });
</script>

<div bind:this={layer} class="pointer-events-none absolute inset-0 z-10" aria-hidden="true" data-xray-layer={on ? "on" : "off"}>
  <span bind:this={probe} class="sc-mono invisible absolute text-micro">&lt;X&gt;</span>
  {#if on}
    <svg class="absolute inset-0 h-full w-full overflow-visible">
      {#each items as it, i (i)}
        {#if it.leader}<line x1={it.leader.x1} y1={it.leader.y1} x2={it.leader.x2} y2={it.leader.y2} stroke="var(--sc-measure)" stroke-width="1" stroke-dasharray="2 2" />{/if}
      {/each}
    </svg>
    {#each items as it, i (i)}
      <div
        class="absolute rounded-[3px] border border-dashed border-(--sc-measure)"
        style:left="{it.box.x - 3}px"
        style:top="{it.box.y - 3}px"
        style:width="{it.box.w + 6}px"
        style:height="{it.box.h + 6}px"
        data-xr-box={it.name}
      ></div>
      <div
        class="sc-mono absolute flex items-center rounded-[4px] bg-(--sc-measure) px-1.5 text-micro leading-[16px] whitespace-nowrap text-(--sc-on-measure)"
        style:left="{it.label.x}px"
        style:top="{it.label.y}px"
        style:height="{it.label.h}px"
        data-xr-label={it.name}
        data-xr-leader={it.leader ? "" : undefined}
      >
        &lt;{it.name.replace(STAND_IN, "")}&gt;{#if it.name.endsWith(STAND_IN)}&nbsp;{t("xray.standIn")}{/if}
      </div>
    {/each}
  {/if}
</div>
