<!-- The dusk line. One live scene rendered twice: Day under, Night over it,
     clipped at a draggable seam. Both halves read one state. The seam rests
     in the gutter the layout leaves between cards (vertical on a wide plate,
     horizontal on a phone), so at rest it never crosses a text box. It
     settles in once from the edge; under reduced motion it starts in place.
     Dragging changes clip-path only: no layout, 60 fps.

     What a released drag does is an option (`release`, ws.ts): it stays
     where it was let go (A); it springs to the nearest place that crosses no
     card, no control and no text (B: every card's whole box, every control
     and every word, 8 px each way, are taken; the candidates are rest, the
     two plate edges and any other gutter wide enough to hold it, and a
     release anywhere between the two cards' facing sides is rest); it snaps to a gap while dragging when one is
     near (C); it always springs home to rest (D); or it springs to a clear
     place only within reach (48 px) and otherwise stays where it was let go
     (E). The keys always move it freely in steps; Enter or Space brings it
     back to rest. The knob stays whole inside the plate while the line keeps
     its true position.

     Moving it without a drag (WCAG 2.5.7) is the tap option (`single`): none (A), a tap on the
     plate lands it as a release there would (B), a tap on the knob cycles
     rest, all Night, all Day (C), two step buttons under the plate (D), or a
     tap by thirds: the left third all Night, the middle rest, the right
     third all Day (E). A focused Day control under the Night half gets its
     ring drawn above the clip, so focus is never hidden. -->
<script lang="ts">
  import { onMount, type Snippet } from "svelte";
  import Sun from "@lucide/svelte/icons/sun";
  import Moon from "@lucide/svelte/icons/moon";
  import { ui } from "../route.svelte";
  import { t } from "../i18n/strings";
  import { ws } from "../ws";

  let {
    scene,
    narrowAt = 760,
    xray = false,
    demoRelease,
    demoTap,
  }: {
    scene: Snippet<[boolean, boolean]>;
    narrowAt?: number;
    xray?: boolean;
    /** A frame of the release options: once settled, act as if a drag was let go here (% of the width). */
    demoRelease?: number;
    /** A frame of the tap options: once settled, act as if the plate (B, E), the knob (C) or "More Night" (D) was tapped here (% of the width). */
    demoTap?: number;
  } = $props();

  let box: HTMLDivElement | undefined = $state();
  let day: HTMLDivElement | undefined = $state();
  let w = $state(0);
  let h = $state(0);
  // The seam is vertical at every width: on a phone the scene is two columns
  // (HeroScene compact), so Day and Night sit side by side above the fold.
  const narrow = $derived(!!w && w < narrowAt);
  const orient = "x" as "x" | "y";
  let pos = $state(100);
  let rest = $state(50);
  /** The knob's centre from the plate's top, px; null is the middle. */
  let knobY = $state<number | null>(null);
  let settled = $state(false);
  let dragging = $state(false);
  /**
   * A drag, a tap, a key or a demo moved the seam off its rest: a later
   * measure updates the rest but leaves the seam where it was put. Under
   * Reduce Motion the settle ends at once, the demo release ran, and the
   * measure that followed snapped every option back to the gap.
   */
  let moved = false;
  const release = $derived(ws("WS-6"));
  const single = $derived(ws("WS-9"));
  /** A clear stretch must be this wide (px) to hold the seam. */
  const MIN_GAP_PX = 12;
  /** Half the knob (44 px) plus its ring: words this close to the seam at the knob's height are covered. */
  const KNOB_HALF_PX = 24;
  /** Released this close (px) to the plate's edge, the seam goes all the way. */
  const EDGE_PX = 24;
  /** A card's side is an obstacle this far (px) each way: the seam never leaves a sliver of a card. */
  const CARD_EDGE_PX = 8;
  /** Release E: how far (px) a release may travel to a clear place; farther, it stays. */
  const REACH_PX = 48;
  /** The cards of the scene: their whole boxes are obstacles. */
  const CARDS = 'article, [data-slot="stat-tile"], [data-slot="callout"]';
  /** Controls and chips: a seam across one cuts a thing a reader acts on or reads as one. */
  const CONTROLS = 'button, a[href], input, select, textarea, [role="button"], [data-slot$="chip"], [data-slot="badge"]';

  /**
   * The stretches of the plate a vertical seam can stand in, in % of its
   * width: the complement of every card's whole box and every control's box,
   * 8 px each way (a seam inside a card splits its padding and its buttons
   * between the themes), and of every text line's box (Day half, plus the
   * two theme labels), padded by 8 px, or by the knob's half width where a
   * line sits at the knob's height (the knob would cover it). Measured on
   * demand.
   */
  function clearSpans(): [number, number][] {
    if (!box || !day) return [[0, 100]];
    const c = box.getBoundingClientRect();
    const mid = c.top + (knobY ?? c.height / 2);
    const taken: [number, number][] = [];
    const add = (r: DOMRect) => {
      if (r.width < 0.5 || r.height < 0.5) return;
      const pad = r.bottom > mid - KNOB_HALF_PX && r.top < mid + KNOB_HALF_PX ? KNOB_HALF_PX : 8;
      taken.push([((r.left - pad - c.left) / c.width) * 100, ((r.right + pad - c.left) / c.width) * 100]);
    };
    const walk = document.createTreeWalker(day, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.textContent?.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
    });
    const range = document.createRange();
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) add(r);
    }
    for (const el of box.querySelectorAll<HTMLElement>(".sc-twin-label")) add(el.getBoundingClientRect());
    for (const el of day.querySelectorAll<HTMLElement>(`${CARDS}, ${CONTROLS}`)) {
      const r = el.getBoundingClientRect();
      if (r.width < 0.5) continue;
      taken.push([((r.left - CARD_EDGE_PX - c.left) / c.width) * 100, ((r.right + CARD_EDGE_PX - c.left) / c.width) * 100]);
    }
    taken.sort((a, b) => a[0] - b[0]);
    const free: [number, number][] = [];
    let at = 0;
    for (const [a, b] of taken) {
      if (a > at) free.push([at, Math.min(a, 100)]);
      at = Math.max(at, b);
      if (at >= 100) break;
    }
    if (at < 100) free.push([at, 100]);
    return free.filter(([a, b]) => b - a > 0.05);
  }

  /** The clear stretches wide enough to hold the seam. */
  function holdSpans(): [number, number][] {
    const width = box?.clientWidth ?? 0;
    return clearSpans().filter(([a, b]) => ((b - a) / 100) * width >= MIN_GAP_PX);
  }

  /**
   * True when `v` lies between the two cards' facing sides (their 8 px bands
   * included): that is the gutter rest stands in, however narrow it is (the
   * phone plate's gutter is 12 to 16 px, all of it inside the bands).
   */
  function inRestGutter(v: number): boolean {
    if (!box || !day) return false;
    const c = box.getBoundingClientRect();
    const a = day.querySelector("[data-dusk-a]")?.getBoundingClientRect();
    const b = day.querySelector("[data-dusk-b]")?.getBoundingClientRect();
    if (!a || !b) return false;
    const x = c.left + (v / 100) * c.width;
    return x >= a.right - CARD_EDGE_PX && x <= b.left + CARD_EDGE_PX;
  }

  /**
   * Release B's landing, and tap B's: the nearest clean place to `v`.
   * The candidates are rest, the two plate edges (all Night, all Day) and
   * every other gutter wide enough to hold the seam; a stretch that touches
   * an edge counts as that edge, so the seam never rests on a sliver of the
   * plate's margin. A release in the rest gutter is rest; within EDGE_PX of
   * an edge, that edge. `reach` (release E) caps how far it may travel:
   * farther, it stays at `v`.
   */
  function springTarget(v: number, reach = Infinity): number {
    const width = box?.clientWidth ?? 0;
    if (!width) return rest;
    const px = (v / 100) * width;
    if (px <= EDGE_PX) return 0;
    if (width - px <= EDGE_PX) return 100;
    if (inRestGutter(v)) return rest;
    const inner = holdSpans().filter(([a, b]) => a > 0.05 && b < 99.95);
    const hit = nearestClear(v, inner);
    // A landing in the gutter rest stands in is rest itself, not its edge.
    const home = inner.find(([a, b]) => a <= rest && rest <= b);
    if (home && home[0] <= hit.at && hit.at <= home[1]) hit.at = rest;
    let best = { at: rest, dist: Math.abs(rest - v) };
    for (const at of [0, 100]) if (Math.abs(at - v) < best.dist) best = { at, dist: Math.abs(at - v) };
    if (hit.dist < best.dist) best = hit;
    if ((best.dist / 100) * width > reach) return v;
    return best.at;
  }

  /** Tap E: a tap by thirds, all Night, rest or all Day. */
  function thirds(v: number): number {
    return v < 100 / 3 ? 0 : v > 200 / 3 ? 100 : rest;
  }

  /** The nearest position to `v` that crosses no text, kept 2 px inside its clear stretch. */
  function nearestClear(v: number, spans = clearSpans()): { at: number; dist: number } {
    const width = box?.clientWidth || 1;
    const edge = (2 / width) * 100;
    let best = { at: v, dist: Infinity };
    for (const [a, b] of spans) {
      const m = Math.min(edge, (b - a) / 2);
      const at = Math.max(a + m, Math.min(b - m, v));
      const dist = Math.abs(at - v);
      if (dist < best.dist) best = { at, dist };
    }
    return best;
  }

  let springRaf = 0;
  /** Release B: a short, critically damped spring to `to`; a jump under reduced motion. */
  function springTo(to: number) {
    cancelAnimationFrame(springRaf);
    if (ui.reduced || ui.instant || Math.abs(to - pos) < 0.05) {
      pos = to;
      return;
    }
    let x = pos;
    let vel = 0;
    let last = performance.now();
    const k = 420;
    const d = 2 * Math.sqrt(k);
    const step = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      vel += (-k * (x - to) - d * vel) * dt;
      x += vel * dt;
      pos = x;
      if (Math.abs(x - to) > 0.02 || Math.abs(vel) > 0.5) springRaf = requestAnimationFrame(step);
      else pos = to;
    };
    springRaf = requestAnimationFrame(step);
  }

  function measureRest() {
    if (!box || !day) return;
    const c = box.getBoundingClientRect();
    const a = day.querySelector("[data-dusk-a]")?.getBoundingClientRect();
    const b = day.querySelector("[data-dusk-b]")?.getBoundingClientRect();
    if (!a || !b) return;
    rest =
      orient === "x"
        ? (((a.right + b.left) / 2 - c.left) / c.width) * 100
        : (((a.bottom + b.top) / 2 - c.top) / c.height) * 100;
    knobY = knobRow(c, (rest / 100) * c.width);
    if (settled && !dragging && !moved) pos = rest;
  }

  /**
   * The knob's height on the plate: the middle, or the nearest row to it
   * where the knob at rest covers no word. On the phone plate the gutter is
   * 12 to 16 px, so the 44 px knob reaches 14 to 16 px into both cards and
   * covered "Stand heute" at the middle (320 to 375).
   */
  function knobRow(c: DOMRect, restX: number): number | null {
    if (!day) return null;
    const rects: DOMRect[] = [];
    const walk = document.createTreeWalker(day, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.textContent?.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
    });
    const range = document.createRange();
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) rects.push(r);
    }
    const x0 = c.left + restX - KNOB_HALF_PX;
    const x1 = c.left + restX + KNOB_HALF_PX;
    const free = (y: number) =>
      !rects.some((r) => r.right > x0 && r.left < x1 && r.bottom > c.top + y - KNOB_HALF_PX && r.top < c.top + y + KNOB_HALF_PX);
    const mid = c.height / 2;
    if (free(mid)) return null;
    for (let d = 4; d < c.height / 2 - KNOB_HALF_PX; d += 4)
      for (const y of [mid + d, mid - d]) if (y > KNOB_HALF_PX + 8 && y < c.height - KNOB_HALF_PX - 8 && free(y)) return y;
    return null;
  }

  function settle() {
    measureRest();
    if (ui.reduced || ui.instant) {
      pos = rest;
      settled = true;
      return;
    }
    const from = 100;
    const t0 = performance.now();
    const dur = 1300;
    // The stage ease: a quick start and a long, soft landing.
    const ease = (x: number) => 1 - Math.pow(1 - x, 4);
    const step = (now: number) => {
      // A key, a tap or a drag during the settle wins: it set `settled`.
      if (dragging || settled) return;
      const k = Math.min(1, (now - t0) / dur);
      pos = from + (rest - from) * ease(k);
      if (k < 1) requestAnimationFrame(step);
      else settled = true;
    };
    requestAnimationFrame(step);
  }

  onMount(() => {
    const ro = new ResizeObserver(() => {
      w = box?.clientWidth ?? 0;
      h = box?.clientHeight ?? 0;
      requestAnimationFrame(measureRest);
    });
    if (box) ro.observe(box);
    w = box?.clientWidth ?? 0;
    h = box?.clientHeight ?? 0;
    // Wait for fonts so the gutter is measured on the real layout.
    const go = () => requestAnimationFrame(() => requestAnimationFrame(settle));
    if (document.fonts?.status === "loaded") go();
    else if (document.fonts) void document.fonts.ready.then(go);
    else go();
    return () => {
      ro.disconnect();
      cancelAnimationFrame(springRaf);
    };
  });

  let demoDone = false;
  $effect(() => {
    if (!settled || demoRelease === undefined || demoDone) return;
    demoDone = true;
    moved = true;
    const at = Math.max(0, Math.min(100, demoRelease));
    if (release === "B" || release === "E") {
      pos = at;
      requestAnimationFrame(() => springTo(springTarget(at, release === "E" ? REACH_PX : Infinity)));
    } else if (release === "D") {
      pos = at;
      requestAnimationFrame(() => springTo(rest));
    } else if (release === "C") {
      const n = nearestClear(at);
      pos = box && (n.dist / 100) * box.clientWidth <= MAGNET_PX ? n.at : at;
    } else pos = at;
  });

  let tapDone = false;
  $effect(() => {
    if (!settled || demoTap === undefined || tapDone) return;
    tapDone = true;
    moved = true;
    const at = Math.max(0, Math.min(100, demoTap));
    requestAnimationFrame(() => {
      if (single === "B") tapTo(at);
      else if (single === "E") springTo(thirds(at));
      else if (single === "C") cycle();
      else if (single === "D") stepBy(-10);
    });
  });

  /** Release C: the clear stretches, measured once per drag (the plate does not move under it). */
  let dragSpans: [number, number][] | null = null;
  /** Release C: how close a gap must be to pull the seam in, in px. */
  const MAGNET_PX = 28;

  function toPos(e: PointerEvent) {
    if (!box) return;
    const c = box.getBoundingClientRect();
    const v = orient === "x" ? ((e.clientX - c.left) / c.width) * 100 : ((e.clientY - c.top) / c.height) * 100;
    let p = Math.max(0, Math.min(100, v));
    if (release === "C" && dragSpans) {
      const n = nearestClear(p, dragSpans);
      if ((n.dist / 100) * c.width <= MAGNET_PX) p = n.at;
    }
    pos = p;
  }
  function down(e: PointerEvent) {
    cancelAnimationFrame(springRaf);
    dragging = true;
    settled = true;
    moved = true;
    dragSpans = release === "C" ? clearSpans() : null;
    // Read before the capture: once captured, pointerup's target is the strip.
    const onKnob = !!(e.target as Element).closest("[role=slider]");
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    // A press on the knob itself is a tap until it moves (under tap C a tap cycles).
    if (!onKnob) toPos(e);
    downAt = { x: e.clientX, y: e.clientY, moved: false, onKnob };
  }
  let downAt: { x: number; y: number; moved: boolean; onKnob: boolean } | null = null;
  function move(e: PointerEvent) {
    if (!dragging) return;
    if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 4) downAt.moved = true;
    if (!downAt || downAt.moved) toPos(e);
  }
  function up() {
    if (!dragging) return;
    dragging = false;
    dragSpans = null;
    const knobTap = !!downAt && !downAt.moved && downAt.onKnob;
    downAt = null;
    // A press on the knob that never moved is a tap, not a release: under
    // tap C it cycles; otherwise the seam stays where it is (a tap at
    // rest moved it 10 px into Anna's card at 768 and 1024).
    if (knobTap) {
      if (single === "C") cycle();
      return;
    }
    land();
  }
  /** Where a released drag goes (the release option). */
  function land() {
    if (release === "B") springTo(springTarget(pos));
    else if (release === "E") springTo(springTarget(pos, REACH_PX));
    else if (release === "D") springTo(rest);
  }
  /** Tap C: rest → all Night → all Day → rest. */
  function cycle() {
    cancelAnimationFrame(springRaf);
    settled = true;
    moved = true;
    const atRest = Math.abs(pos - rest) < 0.5;
    springTo(atRest ? 0 : pos < 0.5 ? 100 : rest);
  }
  /**
   * Tap B: a tap on the plate's ground (not on a control) lands the seam as
   * a drag let go at that point would: the edge, home and card-side rules of
   * springTarget, so a tap next to an edge reaches all Day or all Night.
   * Under release A it goes to the tap point itself.
   */
  function tapTo(v: number) {
    cancelAnimationFrame(springRaf);
    settled = true;
    moved = true;
    if (release === "A") pos = v;
    else springTo(springTarget(v, release === "E" ? REACH_PX : Infinity));
  }
  /** Tap B and E: a tap or click on the plate's ground. */
  function plateTap(e: MouseEvent) {
    if ((single !== "B" && single !== "E") || !box || e.defaultPrevented) return;
    const target = e.target as Element;
    if (target.closest("button, a, input, select, textarea, [role=slider], [data-seam]")) return;
    const c = box.getBoundingClientRect();
    const v = Math.max(0, Math.min(100, ((e.clientX - c.left) / c.width) * 100));
    if (single === "E") {
      cancelAnimationFrame(springRaf);
      settled = true;
      moved = true;
      springTo(thirds(v));
    } else tapTo(v);
  }
  /** Tap D: one step of the keyboard's Shift+arrow, from a button. */
  function stepBy(d: number) {
    cancelAnimationFrame(springRaf);
    settled = true;
    moved = true;
    springTo(Math.max(0, Math.min(100, pos + d)));
  }

  // The knob is clamped inside the plate (22 px is half its 44 px); the line
  // and the clip keep the true position.
  const knobShift = $derived.by(() => {
    if (!w) return 0;
    const at = (pos / 100) * w;
    return Math.max(22, Math.min(w - 22, at)) - at;
  });

  /**
   * A focused Day control the Night half covers would show no ring: the ring
   * is drawn again above the clip, at the control's box, in the kit's own
   * ring colour and offset (2 px, 2 px off).
   */
  let ring = $state<{ x: number; y: number; w: number; h: number; r: string } | null>(null);
  function onFocusIn(e: FocusEvent) {
    const el = e.target as HTMLElement;
    if (!box || !day || !day.contains(el) || !el.matches(":focus-visible")) {
      ring = null;
      return;
    }
    const c = box.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    ring = { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height, r: getComputedStyle(el).borderRadius };
  }
  const ringCovered = $derived(!!ring && !!w && ring.x + ring.w > (pos / 100) * w);
  function key(e: KeyboardEvent) {
    const step = e.shiftKey ? 10 : 2;
    let v = pos;
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") v -= step;
    else if (e.key === "ArrowRight" || e.key === "ArrowDown") v += step;
    else if (e.key === "Home") v = 0;
    else if (e.key === "End") v = 100;
    else if (e.key === "Enter" || e.key === " ") v = rest;
    else return;
    e.preventDefault();
    cancelAnimationFrame(springRaf);
    settled = true;
    moved = true;
    pos = Math.max(0, Math.min(100, v));
  }

  const clip = $derived(orient === "x" ? `inset(0 0 0 ${pos}%)` : `inset(${pos}% 0 0 0)`);
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div
  bind:this={box}
  class="sc-edge relative isolate overflow-hidden rounded-(--radius-stage) shadow-(--elev-1-drop) ring-1 ring-(--sc-chrome-edge)"
  onclick={plateTap}
  onfocusin={onFocusIn}
  onfocusout={() => (ring = null)}
  data-dusk
  data-single={single}
  data-orient={orient}
  data-seam-pos={pos.toFixed(2)}
  data-seam-rest={rest.toFixed(2)}
  data-settled={settled ? "1" : "0"}
  data-seam-release={release}
>
  <div bind:this={day} data-theme="aurora" data-kit-theme="day" class="sc-ground-wash px-4 max-[24rem]:px-3 pt-12 pb-5 sm:px-8 sm:pt-14 sm:pb-8 [@media(max-height:880px)_and_(min-width:64rem)]:pt-12 [@media(max-height:880px)_and_(min-width:64rem)]:pb-6" data-dusk-day data-specimen="plate-day">
    {@render scene(narrow, false)}
  </div>
  <div
    data-theme="aurora"
    data-kit-theme="night"
    class="dark sc-ground-wash pointer-events-none absolute inset-0 px-4 max-[24rem]:px-3 pt-12 pb-5 sm:px-8 sm:pt-14 sm:pb-8 [@media(max-height:880px)_and_(min-width:64rem)]:pt-12 [@media(max-height:880px)_and_(min-width:64rem)]:pb-6"
    style:clip-path={clip}
    aria-hidden="true"
    inert
    data-dusk-night
    data-specimen="plate-night"
  >
    {@render scene(narrow, true)}
  </div>

  <!-- Theme labels, one per half; a half under 3 % of the plate drops its
       label, so all Night never wears a "Light" pill on Night ground. -->
  <span data-theme="aurora" data-kit-theme="day" data-twin-label="day" class:opacity-0={pos < 3} class="sc-twin-label absolute top-4 left-4 transition-opacity duration-(--sc-dur-quick) inline-flex items-center gap-1.5 rounded-full bg-card/85 px-2.5 py-1 text-meta font-semibold text-ink-700 shadow-(--elev-1-drop)">
    <Sun class="size-3.5" aria-hidden="true" />{t("scene.day")}
  </span>
  <span
    data-theme="aurora"
    data-kit-theme="night"
    data-twin-label="night"
    class:opacity-0={pos > 97}
    class="dark sc-twin-label absolute transition-opacity duration-(--sc-dur-quick) inline-flex items-center gap-1.5 rounded-full bg-card/85 px-2.5 py-1 text-meta font-semibold text-ink-700 shadow-(--elev-1-drop) {orient ===
    'x'
      ? 'top-4 right-4'
      : 'bottom-4 left-4'}"
  >
    <Moon class="size-3.5" aria-hidden="true" />{t("scene.night")}
  </span>

  <!-- The seam: a hairline, a wide invisible grab strip, and a knob. -->
  <div
    class="absolute z-20 {orient === 'x' ? 'top-0 bottom-0 left-0 w-8 cursor-ew-resize touch-pan-y' : 'top-0 right-0 left-0 h-8 cursor-ns-resize touch-pan-x'}"
    style:transform={orient === "x" ? `translateX(${(pos / 100) * w - 16}px)` : `translateY(${(pos / 100) * h - 16}px)`}
    role="presentation"
    onpointerdown={down}
    onpointermove={move}
    onpointerup={() => up()}
    onpointercancel={() => up()}
    data-seam
  >
    <span
      class="sc-seam-line absolute bg-white shadow-[0_0_0_1px_rgb(26_17_38/0.14),0_0_18px_rgb(255_255_255/0.5)] {orient === 'x'
        ? 'top-0 bottom-0 left-1/2 w-[2px] -translate-x-1/2'
        : 'top-1/2 right-0 left-0 h-[2px] -translate-y-1/2'}"
      aria-hidden="true"
    ></span>
    <button
      type="button"
      role="slider"
      aria-label={t("home.seam")}
      aria-orientation={orient === "x" ? "horizontal" : "vertical"}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pos)}
      aria-valuetext={t("home.seam.value", { day: Math.round(pos), night: 100 - Math.round(pos) })}
      onkeydown={key}
      data-chrome
      data-own-outline
      style:margin-left={orient === "x" ? `${knobShift}px` : undefined}
      style:top={orient === "x" && knobY !== null ? `${knobY - 22}px` : undefined}
      class="sc-knob absolute grid size-11 place-items-center rounded-full bg-white text-[#1a1126] shadow-[0_0_0_1px_rgb(26_17_38/0.16),0_6px_18px_-4px_rgb(26_17_38/0.35)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(color:--sc-knob-ring) focus-visible:outline-solid focus-visible:shadow-[0_0_0_6px_#fff,0_6px_18px_-4px_rgb(26_17_38/0.35)] {orient ===
      'x'
        ? 'top-[calc(50%-22px)] left-1/2 -translate-x-1/2'
        : 'top-1/2 left-[calc(50%-22px)] -translate-y-1/2'} {dragging ? 'scale-95' : ''} transition-transform duration-(--sc-dur-quick)"
    >
      <span class="flex items-center gap-0.5 {orient === 'y' ? 'flex-col' : ''}" aria-hidden="true">
        <Sun class="size-3.5" /><Moon class="size-3.5" />
      </span>
    </button>
  </div>
  {#if ring && ringCovered}
    <!-- Drawn over the Night half, so in Night's ring colour (inline: the
         chrome's ink outline rule must not win). -->
    <span
      class="dark pointer-events-none absolute z-30 outline-2 outline-offset-2 outline-solid"
      style:outline-color="var(--ring)"
      data-theme="aurora"
      data-kit-theme="night"
      style:left="{ring.x}px"
      style:top="{ring.y}px"
      style:width="{ring.w}px"
      style:height="{ring.h}px"
      style:border-radius={ring.r}
      aria-hidden="true"
      data-focus-echo
    ></span>
  {/if}
  <!-- X-ray loads the first time it is switched on. -->
  {#if xray}{#await import("../stage/XrayLayer.svelte") then { default: XrayLayer }}<XrayLayer root={day} on={xray} tick={(settled && !dragging ? pos.toFixed(1) : "moving") + ui.theme} />{/await}{/if}
</div>
{#if single === "D"}
  <div class="mt-2 flex flex-wrap items-center gap-2" data-chrome data-seam-steps>
    <button type="button" class="sc-edge inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-body font-semibold text-ink-900 ring-1 ring-(--sc-chrome-edge) hover:bg-secondary [@media(pointer:coarse)]:min-h-11" onclick={() => stepBy(-10)}><Moon class="size-4" aria-hidden="true" />{t("home.seam.more", { theme: t("scene.night") })}</button>
    <button type="button" class="sc-edge inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-body font-semibold text-ink-900 ring-1 ring-(--sc-chrome-edge) hover:bg-secondary [@media(pointer:coarse)]:min-h-11" onclick={() => stepBy(10)}><Sun class="size-4" aria-hidden="true" />{t("home.seam.more", { theme: t("scene.day") })}</button>
    <button type="button" class="inline-flex min-h-10 items-center rounded-lg px-3 text-body font-medium text-ink-700 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900 [@media(pointer:coarse)]:min-h-11" onclick={() => springTo(rest)}>{t("home.seam.rest")}</button>
  </div>
{/if}
