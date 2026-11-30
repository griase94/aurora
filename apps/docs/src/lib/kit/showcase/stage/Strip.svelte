<!-- The strip under the stage: the same live specimen once per value of one
     control. Each cell is a door: pressing it sets that value on the stage
     above. The specimens are for looking (inert); the door is one real
     button laid over each cell, so nothing interactive nests in another.

     One layout and one zoom for the whole strip (cells at 59 %, 66 %
     and 100 % side by side, a half-width cell beside a full-width one, a
     card painting over its cell's border). The strip measures every
     specimen at its own width, then takes the most columns where all of
     them read at or above the 11 px floor; a column count that divides the
     values evenly wins (four values are 4 or 2 × 2, never 3 + 1), and a
     prime count lays out in balanced rows with the short row centred. Every
     cell is the same width, every card fills its row's height, and the
     zoom, when there is one, is said once in the strip's header. -->
<script lang="ts">
  import { tick } from "svelte";
  import type { Args, ShowcaseEntry } from "../contract";
  import { t } from "../i18n/strings";

  let {
    entry,
    args,
    prop,
    values,
    onpick,
  }: {
    entry: ShowcaseEntry;
    args: Args;
    prop: string;
    values: (string | boolean)[];
    onpick: (v: string | boolean) => void;
  } = $props();

  const label = (v: string | boolean) => (typeof v === "boolean" ? `${prop}: ${v ? t("strip.on") : t("strip.off")}` : v);

  const FLOOR_PX = 11;
  /** The row gap (gap-2) and a card's side padding (px-3, both sides), px. */
  const GAP = 8;
  const PAD = 24;
  const spec = $derived(entry.strip || undefined);
  /** The width a cell asks for (strip.minWidth, else 150 px): a wrapping specimen is laid out by it, never zoomed. */
  const minCell = $derived.by(() => {
    const m = /^([\d.]+)(rem|px)$/.exec(spec?.minWidth ?? "");
    return m ? Number(m[1]) * (m[2] === "rem" ? 16 : 1) : 150;
  });

  let list: HTMLUListElement | undefined = $state();
  let rowW = $state(0);
  /** The layout in force: columns and the one zoom every cell is shown at. */
  let cols = $state(1);
  let zoom = $state(1);

  /** The smallest font size among the visible text of a specimen (layout px). */
  function smallestText(root: HTMLElement): number {
    let min = Infinity;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!n.textContent?.trim() || !el || el.closest(".sr-only, .sc-sr")) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      min = Math.min(min, parseFloat(getComputedStyle(el).fontSize));
    }
    return min;
  }

  /**
   * Column counts to try, best first: the divisors of n from the widest
   * down (6 is 6, 3 or 2), then balanced rows for a count no divisor fits
   * (5 is 3 + 2 or 2 + 2 + 1, never 4 + 1), then one column.
   */
  function candidates(n: number): number[] {
    const out: number[] = [];
    for (let c = n; c >= 2; c--) if (n % c === 0) out.push(c);
    for (let rows = 2; rows <= n; rows++) {
      const c = Math.ceil(n / rows);
      if (c >= 2 && !out.includes(c)) out.push(c);
    }
    out.push(1);
    return out;
  }

  let busy = false;
  async function layout() {
    if (!list || busy || !rowW) return;
    busy = true;
    const inners = [...list.querySelectorAll<HTMLElement>("[data-strip-inner]")];
    for (const el of inners) el.style.zoom = "";
    await tick();
    const natural = inners.map((el) => el.scrollWidth);
    const small = Math.min(...inners.map(smallestText));
    const cellW = (c: number) => (rowW - (c - 1) * GAP) / c - PAD;
    const zoomAt = (w: number) => Math.min(1, ...natural.map((nw) => (nw > w + 1 ? Math.floor((w / nw) * 100) / 100 : 1)));
    let pick = 1;
    let z = 1;
    for (const c of candidates(values.length)) {
      const w = cellW(c);
      if (w + PAD < minCell && c > 1) continue;
      if (spec?.wrap) {
        pick = c;
        break;
      }
      const zc = zoomAt(w);
      if (!Number.isFinite(small) || zc * small >= FLOOR_PX - 0.25) {
        pick = c;
        z = zc;
        break;
      }
    }
    if (pick === 1 && !spec?.wrap) {
      // One column and still too wide: zoom down to the floor, no further.
      const zc = zoomAt(cellW(1));
      z = Number.isFinite(small) ? Math.max(zc, Math.min(1, Math.ceil((FLOOR_PX / small) * 100) / 100)) : zc;
    }
    cols = pick;
    zoom = z;
    for (const el of inners) el.style.zoom = z !== 1 ? String(z) : "";
    busy = false;
  }

  $effect(() => {
    void rowW;
    void args;
    void values;
    void layout();
  });

  /** U+202F before %: the zoom figure never parts from its unit ("95 / %"). */
  const pct = (z: number) => `${Math.round(z * 100)}\u202f%`;
  /** A cell's width in a row of `cols`: equal everywhere, a short last row centred. */
  const basis = $derived(`calc((100% - ${(cols - 1) * GAP}px) / ${cols})`);
</script>

<div class="border-t border-(--sc-chrome-edge) bg-(--sc-chrome-sunk)/60 px-3 py-3 sm:px-4" data-strip={prop} data-strip-cols={cols} data-strip-zoom={zoom} data-chrome>
  <p class="px-1 pb-2 text-meta text-ink-500">
    <span class="sc-mono text-ink-700">{prop}</span> · {t("strip.hint")}{#if zoom < 1}{" "}<span class="sc-num whitespace-nowrap" data-strip-zoom-note>·&nbsp;{t("strip.zoom", { p: pct(zoom) })}</span>{/if}
  </p>
  <ul class="flex flex-wrap justify-center gap-2" bind:this={list} bind:clientWidth={rowW}>
    {#each values as v (String(v))}
      {@const on = args[prop] === v || (v === false && !args[prop])}
      <li class="relative flex min-w-0" style:flex-basis={basis} style:max-width={basis} data-strip-li>
        <div
          class="sc-ground-card flex h-full min-h-[4.5rem] w-full min-w-0 flex-col items-center justify-between gap-2 overflow-hidden rounded-xl px-3 pt-3 pb-2 ring-1 transition-shadow duration-(--sc-dur-quick) {on
            ? 'ring-2 ring-ink-900'
            : 'ring-(--sc-chrome-edge)'}"
          data-strip-cell
        >
          <div class="flex w-full min-w-0 flex-1 items-center justify-center" inert aria-hidden="true" data-specimen="{entry.id}-strip" lang="de">
            <!-- Every line keeps to one line, so a narrow door zooms the
                 specimen (and the header says so) instead of breaking
                 "Offene / Auslagen" in any specimen; a
                 timeline may wrap. -->
            <div class="flex max-w-none justify-center {spec?.wrap ? 'w-full [&_[data-slot=button]]:whitespace-nowrap' : 'w-max [&_*]:whitespace-nowrap'}" data-strip-inner>{@render entry.playground({ ...args, [prop]: v })}</div>
          </div>
          <span class="sc-mono text-micro leading-tight whitespace-nowrap {on ? 'font-semibold text-ink-900' : 'text-ink-500'}">{label(v)}</span>
        </div>
        <button
          type="button"
          class="absolute inset-0 rounded-xl"
          aria-pressed={on}
          aria-label={t("strip.pick", { prop, v: label(v) })}
          onclick={() => onpick(v)}
        ></button>
      </li>
    {/each}
  </ul>
</div>
