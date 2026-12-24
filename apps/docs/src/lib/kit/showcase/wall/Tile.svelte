<!-- A wall tile: a live specimen at its natural width, scaled to fit the tile
     and never below a legible floor.

     The specimen is laid out at its entry's tileWidth (360 px by default) and
     grows while anything inside truncates or spills, so a tile shows the
     whole component, never an ellipsis or a cut edge. The tile then scales
     it down to fit; when that would put its smallest text under 11 px, the
     entry's `poster` (its dense variant) takes the tile instead. Any scale
     under 90 % is said on the tile ("scaled · 72 %"); 92 % is not news.

     The specimen box is a containing block in every mode (contain: layout
     paint), so a fixed or sticky part (a sticky action bar, a banner) stays
     inside its tile instead of pinning itself over the wall. What the
     specimen paints is centred in the wash, not its layout box, so a chip
     laid out in a 360 px box no longer hugs the box's left edge.

     Where the tile keeps its own height (the grid), the specimen is no anchor
     for the browser's scroll anchoring (overflow-anchor: none): it is
     centred, so its top moves by half of what it grows, and the browser would
     scroll the page by as much. In a flow layout the tile grows with it, and
     anchoring inside it keeps what is being read in place.

     The specimen is imported when the tile nears the screen, so the wall
     costs the first load nothing. The tile is one button; the specimen
     inside is inert and aria-hidden, so its headings and controls are not a
     second page for a screen reader. -->
<script module lang="ts">
  /**
   * What a tile's fit solved, kept across its specimen leaving and returning to
   * the screen: the same cell at the same width and language fits the same
   * way, so a tile scrolled back into view is set, not solved again.
   */
  type Fit = { layoutW: number; scale: number; poster: boolean; dx: number; effective: number; page: boolean };
  // eslint-disable-next-line svelte/prefer-svelte-reactivity -- a plain cache, never rendered from
  const SOLVED = new Map<string, Fit>();
</script>

<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { defaultArgs, type ShowcaseEntry } from "../contract";
  import { L, t } from "../i18n/strings";
  import { statusFor, type IndexItem } from "../meta";
  import { loadEntry, loadedEntry } from "../registry";
  import StatusBadge from "../shell/StatusBadge.svelte";
  import { tileGround } from "../ws";
  import { ui } from "../route.svelte";
  import { keep, loading, schedule, scheduleMount } from "./work";
  import { truncatedText, spill, clippedBelow, paintedSpan, midWordBreak } from "./overflow";

  let {
    item,
    onopen,
    compact = false,
    flow = false,
    span = 1,
  }: { item: IndexItem; onopen: (id: string) => void; compact?: boolean; flow?: boolean; span?: number } = $props();
  const meta = $derived(item.meta!);
  const s = $derived(statusFor(item.file, true));
  let entry = $state<ShowcaseEntry | undefined>(untrack(() => loadedEntry(item.id)));
  /**
   * QA mode (`#/all?qa=1`, and the dev server): every tile stays mounted and
   * says what it found cut, truncated or broken mid-word (data-cut, data-trunc,
   * data-midword), which the sweep reads. A visitor never pays for either.
   */
  const qa = $derived(import.meta.env.DEV || ui.query["qa"] === "1");
  /**
   * The tile's specimen is mounted. Always false at first, even when its code
   * is loaded (a Back to the wall, or a hover that warmed the route): the
   * mount observer and the paced queue (work.ts) decide, nearest first, a
   * screenful per frame in one flush, so a wall of loaded tiles is never
   * mounted in one task.
   */
  let near = $state(false);
  /** The box's height while the specimen is away, so a flowing wall does not jump. */
  let holdH = $state(0);
  let tile: HTMLButtonElement | undefined = $state();
  let area: HTMLDivElement | undefined = $state();
  let inner: HTMLDivElement | undefined = $state();
  let scale = $state(1);
  /** The poster (dense variant) has taken the tile: the full one fell below the floor. */
  let poster = $state(false);
  /** The smallest text, as it lands on screen after scaling (px). */
  let effective = $state(0);
  /** The wall's legibility floor: no specimen text renders smaller. */
  const FLOOR_PX = 11;
  const natural = $derived(meta.tileWidth ?? (meta.stage?.width === "wide" ? 520 : meta.stage?.width === "narrow" ? 320 : 360));
  /**
   * The width the specimen is laid out at. It starts at the natural width
   * and grows while anything inside truncates or spills, so a tile never
   * shows an ellipsis or a cut edge: it shows the whole component, scaled.
   */
  let layoutW = $state(0);
  /** Shift (layout px) that puts the painted content in the middle of the box. */
  let dx = $state(0);
  /** Something inside is cut at an edge or spills after every grow: the sweep fails on it. */
  let cut = $state("");
  /** Text still shortened by the component's own ellipsis (a phone's designed truncation). */
  let trunc = $state("");
  /** A word broken across two lines: the sweep fails on it. */
  let midword = $state("");
  /** The specimen is a whole page in a ViewportBox: on a phone it fills the tile edge to edge. */
  let page = $state(false);
  let grown = 0;
  let reflowed = 0;

  const MAX_W = 1180;

  /** The smallest font size among the specimen's visible text, in layout px. */
  function smallestText(root: HTMLElement): number {
    let min = Infinity;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent?.trim()) continue;
      const el = n.parentElement;
      if (!el || el.closest(".sr-only, .sc-sr, [data-sr-twin]")) continue;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || cs.clipPath === "inset(50%)") continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      min = Math.min(min, parseFloat(cs.fontSize));
    }
    return min;
  }

  /** The key a solved fit is kept under: the cell, the shape it was solved for, and the language. */
  function fitKey(): string {
    return [item.id, area?.clientWidth, area?.clientHeight, flow ? "f" : "g", compact ? "c" : "", span, ui.lang].join("|");
  }
  let settledKey = "";
  /** The specimen's own unscaled box when the fit settled; "" until the first report after a cached fit. */
  let settledBox = "";
  let triedCell = false;
  /**
   * A fit pass changed the layout and wants another: what the tile reports now
   * (the text size, the cut) is a step on the way, not a verdict. A tile the
   * wall gives up in that state must not keep the step as if it were one.
   */
  let restless = false;
  const boxOf = () => (inner ? `${inner.offsetWidth}x${inner.offsetHeight}` : "");
  /**
   * The specimen's own box reported a size: when a settled fit was solved for
   * another one (a late font, async data, a transition grew it), the shortcut
   * and the cached solve are void and the tile is fitted again.
   */
  function specimenResized() {
    if (!settledKey) return;
    const box = boxOf();
    if (!settledBox) settledBox = box;
    else if (box !== settledBox) {
      SOLVED.delete(settledKey);
      settledKey = "";
      settledBox = "";
    }
  }
  /** The fit is solved: remember it for the next time this tile comes near. */
  function settled() {
    const key = fitKey();
    settledKey = key;
    settledBox = boxOf();
    restless = false;
    SOLVED.set(key, { layoutW, scale, poster, dx, effective, page });
  }

  function fit() {
    if (!area || !inner || !near || !entry) return;
    // A tile hidden behind "Show the rest" has no width to fit into.
    if (!area.clientWidth) return;
    restless = true;
    const key = fitKey();
    if (key === settledKey) return;
    const hit = SOLVED.get(key);
    if (hit) {
      ({ layoutW, scale, poster, dx, effective, page } = hit);
      settledKey = key;
      restless = false;
      // The specimen lays out at the cached width next: its box is read at the first report.
      settledBox = "";
      return;
    }
    if (flow) {
      // The tile takes the specimen's height and the column's width. A
      // fixed-width box (a whole page) or content that still spills or
      // truncates at that width is laid out wider and zoomed down to fit,
      // the same grow-then-scale as the grid. Measured unzoomed: under its
      // own zoom the specimen lays out wider, overflows again by its
      // min-content, and the scale ratcheted down on every resize.
      const cs = getComputedStyle(area);
      const aw = area.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const zoom = inner.style.zoom;
      inner.style.zoom = "";
      const iw = Math.max(inner.scrollWidth, inner.offsetWidth);
      if (entry && grown < 12 && (layoutW || aw) < MAX_W) {
        const out = spill(inner);
        if (out > 1 || truncatedText(inner) || midWordBreak(inner)) {
          // Never grown past the width where the smallest text would land
          // under the floor once zoomed back: a phone shows the phone
          // layout, and what is still cut there is said (data-cut).
          const small = smallestText(inner);
          const cap = Number.isFinite(small) ? Math.floor((aw * small) / FLOOR_PX) : MAX_W;
          // A spill grows by what spills; a cut word or an ellipsis has no
          // measure of its own, so it grows in 40 px steps.
          const next = Math.min(MAX_W, cap, Math.max(layoutW || aw, iw) + (out > 1 ? Math.ceil(out) + 2 : 40));
          if (next > (layoutW || aw) + 1) {
            grown++;
            layoutW = next;
            inner.style.zoom = zoom;
            return;
          }
        }
      }
      inner.style.zoom = zoom;
      const w = Math.max(iw, layoutW);
      scale = w > aw + 1 ? aw / w : 1;
      // Text size matters only where the tile is scaled (the floor), or for the sweep.
      const small = scale < 0.995 || qa ? smallestText(inner) : Infinity;
      effective = Number.isFinite(small) ? small * scale : 0;
      if (effective && scale < 0.995 && effective < FLOOR_PX - 0.25 && entry?.poster && !poster) {
        poster = true;
        layoutW = 0;
        grown = 0;
        return;
      }
      judge();
      settled();
      return;
    }
    const aw = area.clientWidth - 32;
    const ah = area.clientHeight - 40;
    const iw = inner.offsetWidth;
    const ih = inner.offsetHeight;
    if (!iw || !ih) return;
    // A 1×1 cell holds 330 px at 1440: lay the specimen out at the cell's
    // width, not at 360 and scaled to 92 %; it grows again if it spills.
    // A tile three or more columns wide (the packer grew it into a gap) lays
    // its specimen out at the tile's width: a page header or a bar set at
    // 500 px in an 1,100 px tile read as a stripe of nothing.
    if (!layoutW) layoutW = compact ? Math.max(280, Math.min(natural, Math.floor(aw))) : span >= 3 ? Math.max(natural, Math.min(MAX_W, Math.floor(aw))) : natural;
    if (entry && grown < 12 && iw < MAX_W) {
      const out = spill(inner);
      const cutBy = truncatedText(inner);
      if (out > 1 || cutBy || midWordBreak(inner)) {
        // A spill grows by what spills; a cut word or an ellipsis has no
        // measure of its own and grows in 40 px steps (which can let a row
        // reflow into fewer lines). Where a full step would land the smallest
        // text under the floor once scaled into the cell, an ellipsis grows
        // by the width it is short of instead: a chip cut by two pixels took
        // 40 and was then scaled to 10.4 px.
        let step = 40;
        if (out <= 1 && cutBy && getComputedStyle(cutBy).textOverflow === "ellipsis") {
          const small = smallestText(inner);
          const cap = Number.isFinite(small) ? Math.floor((aw * small) / FLOOR_PX) : MAX_W;
          if (Math.max(layoutW, iw) + step > cap) step = Math.min(step, Math.max(4, Math.ceil(cutBy.scrollWidth - cutBy.clientWidth) + 2));
        }
        grown++;
        layoutW = Math.min(MAX_W, Math.max(layoutW, iw) + (out > 1 ? Math.ceil(out) + 2 : step));
        return;
      }
    }
    scale = Math.min(1, aw / iw, ah / ih);
    const small = scale < 0.995 || qa ? smallestText(inner) : Infinity;
    effective = Number.isFinite(small) ? small * scale : 0;
    judge();
    // A grid tile left scaled is tried once at its cell's own width: it grew or
    // reflowed while something was still moving (a segmented control's
    // indicator sliding in) and may fit there now. The probe is synchronous and
    // restored, so nothing paints.
    if (!triedCell && scale < 0.995) {
      triedCell = true;
      if (tryCell()) return;
    }
    // Only scaling is judged: a component's own small print at 100 % is its design.
    if (!effective || scale >= 0.995 || effective >= FLOOR_PX - 0.25) return settled();
    let changed = false;
    if (entry?.poster && !poster) {
      // The dense variant exists for exactly this: swap it in and fit again.
      poster = true;
      layoutW = natural;
      grown = 0;
      changed = true;
    } else if (!reflowed && aw / iw <= ah / ih) {
      // No poster, and the width is what shrinks the text: lay the specimen
      // out narrower, at the width where its smallest text lands on the
      // floor, and let it reflow (its container queries take over).
      const w = Math.max(240, Math.floor((aw * small) / FLOOR_PX));
      reflowed = 1;
      if (w < iw) {
        layoutW = w;
        grown = 0;
        changed = true;
      }
    }
    // Nothing left to try: what is measured now is the verdict, even below the floor.
    if (!changed) restless = false;
  }

  /** True when the specimen fits at the cell's own width, which it is then laid out at. */
  function tryCell(): boolean {
    if (flow || !area || !inner || scale >= 0.995) return false;
    const aw = Math.floor(area.clientWidth - 32);
    const ah = area.clientHeight - 40;
    if (aw >= layoutW - 1 || aw < 240) return false;
    const was = inner.style.width;
    inner.style.width = `${aw}px`;
    const fits = spill(inner) <= 1 && !truncatedText(inner) && !midWordBreak(inner) && inner.offsetWidth <= aw + 1 && inner.offsetHeight <= ah;
    inner.style.width = was;
    if (fits) {
      layoutW = aw;
      grown = 12;
    }
    return fits;
  }

  /** Centre what the specimen paints, and say what is still cut. */
  function judge() {
    if (!inner) return;
    const span = paintedSpan(inner);
    const box = inner.offsetWidth;
    if (span && box && span.right - span.left < box * 0.9) {
      // Measured against the box, which moves with its own shift.
      const shift = Math.round(box / 2 - (span.left + span.right) / 2);
      if (Math.abs(shift - dx) > 1) dx = shift;
    } else if (span) dx = 0;
    page = !!inner.querySelector(":scope > [data-viewport-box]");
    if (!qa) return;
    const words = (el: HTMLElement | null) => el?.textContent?.trim().slice(0, 40) ?? "";
    cut = words(clippedBelow(inner)) || (spill(inner) > 2 ? "spill" : "");
    trunc = words(truncatedText(inner));
    midword = words(midWordBreak(inner));
  }

  /** Fit work is paced (work.ts): a time slice per frame, nearest tile first, however many ask. */
  let cancelFit: (() => void) | undefined;
  /** A mount is queued (or its code is loading): the observer asks no second time. */
  let mounting: (() => void) | undefined;
  /** The tile is inside the mount margin (the mount observer's last word); a queued mount for a tile that left it is not worth the work. */
  let wanted = false;
  /** Unregisters this tile from the wall's element budget (work.ts keep). */
  let unkeep: (() => void) | undefined;
  /** The wall's element budget asked this far tile to give its specimen up. */
  function drop() {
    unkeep?.();
    unkeep = undefined;
    if (!near) return;
    holdH = flow ? (tile?.offsetHeight ?? 0) : 0;
    near = false;
    if (restless) {
      effective = 0;
      cut = trunc = midword = "";
    }
    settledKey = "";
    settledBox = "";
    triedCell = false;
  }
  function request() {
    if (cancelFit) return;
    const j = () => {
      cancelFit = undefined;
      fit();
    };
    cancelFit = schedule(j, tile);
  }

  onMount(() => {
    const ro = new ResizeObserver((records) => {
      if (records.some((r) => r.target === inner)) specimenResized();
      request();
    });
    if (area) ro.observe(area);
    if (inner) ro.observe(inner);
    // A part that slides in (a toast's entry) moves without resizing
    // anything, so the cut judged mid-slide would stand: judge again once
    // a transition or an animation inside has ended.
    let settle = 0;
    const again = () => {
      cancelAnimationFrame(settle);
      settle = requestAnimationFrame(() => {
        judge();
        // A verdict under the floor taken while something moved (rows
        // sliding in made the specimen taller, so it was scaled for a height
        // it no longer has) is taken again now that it rests.
        if (near && effective && scale < 0.995 && effective < FLOOR_PX - 0.25) request();
      });
    };
    inner?.addEventListener("transitionend", again);
    inner?.addEventListener("animationend", again);
    // Near the screen the specimen is loaded and mounted; far from it, only the
    // box stays. 1600 px ahead: a flick of 6000 px a second must not outrun the
    // paced mounts (a 900 px lead left a screen of empty tiles for 0.5 s). A
    // specimen goes only when the document holds more elements than its budget
    // (work.ts trim), the farthest first, never on distance alone: a wall
    // scrolled back and forth would mount and drop the same tiles, and the way
    // back up would pay for them again. The QA sweep keeps every tile.
    let mountIo: IntersectionObserver | undefined;
    if (tile) {
      mountIo = new IntersectionObserver(
        (xs) => {
          // The last entry is the current state of the tile.
          wanted = xs.at(-1)?.isIntersecting ?? false;
          if (!wanted || near || mounting) return;
          // The paced queue (work.ts): the specimen's code has run by then;
          // the nearest tiles mount together and the queue flushes once.
          const mount = () => {
            mounting = scheduleMount(() => {
              mounting = undefined;
              // Scrolled past while it waited: not worth a mount.
              if (!wanted) return;
              near = true;
              if (!qa && tile) unkeep = keep(tile, drop, inner);
            }, tile);
          };
          if (entry) mount();
          else {
            mounting = () => {};
            // A failed chunk load clears the claim, so the next time the tile
            // meets the observer it asks again instead of staying empty.
            loading(loadEntry(item.id)).then(
              (e) => ((entry = e), mount()),
              () => (mounting = undefined),
            );
          }
        },
        { rootMargin: qa ? "2000px 0px" : "1600px 0px" },
      );
      mountIo.observe(tile);
    }
    return () => {
      cancelAnimationFrame(settle);
      cancelFit?.();
      mounting?.();
      inner?.removeEventListener("transitionend", again);
      inner?.removeEventListener("animationend", again);
      ro.disconnect();
      mountIo?.disconnect();
      unkeep?.();
    };
  });
  // What is mounted, the poster swap and the layout mode each ask for a fit:
  // the trigger is one key built from them, read and compared here.
  const fitTrigger = $derived(`${!!entry}|${near}|${poster}|${flow}`);
  let requestedFor = "";
  $effect(() => {
    const key = fitTrigger;
    if (key === requestedFor) return;
    requestedFor = key;
    request();
  });
</script>

<button
  bind:this={tile}
  type="button"
  onclick={() => onopen(item.id)}
  data-tile={item.id}
  data-loaded={entry ? "1" : "0"}
  data-mounted={entry && near ? "1" : "0"}
  style:min-height={!near && holdH ? `${holdH}px` : undefined}
  class="group relative flex h-full min-h-0 w-full flex-col overflow-hidden rounded-2xl bg-card text-left ring-1 ring-(--sc-chrome-edge) transition-[box-shadow,transform] duration-(--sc-dur-base) ease-(--sc-ease-work) hover:-translate-y-0.5 hover:shadow-(--elev-2-drop) hover:ring-ink-300 motion-reduce:hover:translate-y-0"
  aria-label="{item.title}. {L(meta.line)}"
>
  <!-- In one column (flow) the inset is 8 px under 352 px: a 320 screen lays
       the specimen out at 272 px, near the app's own 288, not 256. -->
  <div bind:this={area} class="{tileGround()} relative min-h-0 flex-1 overflow-hidden {flow ? (page ? '[--vb-grow:1.4] [--vb-fit:auto]' : `flex flex-col justify-center px-2 py-6 min-[22rem]:px-4 ${entry && near ? '' : 'min-h-40'}`) : '[container-type:size]'}" data-theme-surface>
    <div
      class="[contain:layout_paint] {flow ? 'flex justify-center' : 'absolute top-1/2 left-1/2 origin-center [overflow-anchor:none]'}"
      style:transform={flow ? undefined : `translate(-50%, -50%) scale(${scale})`}
      inert
      aria-hidden="true"
      data-specimen={item.id}
      style:--stage-banner-h="0px"
      data-scale={scale.toFixed(2)}
      data-text-px={effective ? effective.toFixed(1) : undefined}
      data-below-floor={effective && scale < 0.995 && effective < FLOOR_PX - 0.25 ? "" : undefined}
      data-poster={poster ? "" : undefined}
      data-cut={cut || undefined}
      data-trunc={trunc || undefined}
      data-midword={midword || undefined}
      data-dx={dx || undefined}
      lang="de"
    >
      <div
        bind:this={inner}
        class={flow ? (layoutW ? "shrink-0" : "w-full min-w-0") : "inline-block"}
        style:width={flow ? (layoutW ? `${layoutW}px` : undefined) : `${layoutW || natural}px`}
        style:zoom={flow && scale < 1 ? scale : undefined}
        style:translate={dx ? `${dx}px 0` : undefined}
        data-layout-w={layoutW || undefined}
      >
        {#if entry && near}
          {#if poster && entry.poster}{@render entry.poster()}{:else if entry.tile}{@render entry.tile()}{:else}{@render entry.playground(defaultArgs(entry))}{/if}
        {/if}
      </div>
    </div>
    {#if entry && near && scale < 0.895}
      <span class="sc-num pointer-events-none absolute right-2 bottom-1.5 rounded-full bg-card/85 px-2 py-0.5 text-micro text-ink-500" aria-hidden="true" data-tile-scaled
        >{t("wall.scaled", { p: Math.round(scale * 100) })}</span
      >
    {/if}
  </div>
  <!-- One caption height on every tile: two lines held, so stages of
       neighbouring tiles match and titles align across a row. -->
  <div class="flex items-start gap-3 px-3.5 py-3">
    <div class="flex min-w-0 flex-1 flex-col gap-0.5">
      <span class="text-lead font-semibold text-ink-900">{item.title}</span>
      <span class="line-clamp-2 min-h-[2lh] text-body text-ink-500">{L(meta.line)}</span>
    </div>
    {#if s.mark === "deprecated"}<StatusBadge mark={s.mark} />{/if}
  </div>
</button>
