<!-- The wall's one pattern tile: the Auslage review in use, the kit's parts as
     one screen. It is a door to #/p/auslage-review, not a quick look. -->
<script lang="ts">
  import { onMount } from "svelte";
  import ArrowRight from "@lucide/svelte/icons/arrow-right";
  import ReviewCard from "../pages/patterns/ReviewCard.svelte";
  import { t } from "../i18n/strings";
  import { tileGround } from "../ws";

  let area: HTMLDivElement | undefined = $state();
  /**
   * The card is laid out at the tile's width (up to 42rem, where its two
   * columns have room for a name on one line) instead of a fixed 30rem
   * scaled down: at 30rem „Anna Huber" broke inside the name. The height is
   * cropped with a fade (this tile is a door, not a specimen).
   */
  let width = $state(672);
  let card: HTMLDivElement | undefined = $state();
  /** Card top inside the area: centred when it fits, else 16 px. */
  let top = $state(16);
  /** Where a card taller than the area is cut: the bottom of the last whole
   *  block that fits, so the crop never runs through a line of text. */
  let cut = $state<number | null>(null);
  const PAD = 16;
  /** The blocks a crop may end on: the card's rows, one level into a row
   *  that is taller than the room alone. An action row is never split: on a
   *  narrow tile its buttons wrap, and a cut after the first ran through the
   *  second one's edge (Ablehnen at 320); the crop ends above the row. */
  function blocks(root: Element, room: number): Element[] {
    const out: Element[] = [];
    for (const el of Array.from(root.children)) {
      const r = el.getBoundingClientRect();
      const actions = el.querySelectorAll("button, [data-slot=button]").length > 1;
      if (r.height > room && el.children.length && !actions) out.push(...blocks(el, room));
      else out.push(el);
    }
    return out;
  }
  function fit() {
    if (!area) return;
    width = Math.min(672, area.clientWidth - 40);
    requestAnimationFrame(() => {
      if (!area || !card) return;
      const room = area.clientHeight;
      const h = card.scrollHeight;
      if (h + 2 * PAD <= room) {
        top = Math.round((room - h) / 2);
        cut = null;
        return;
      }
      top = PAD;
      const avail = room - PAD - 8;
      const t0 = card.getBoundingClientRect().top;
      let best = 0;
      for (const el of blocks(card, avail)) {
        const b = el.getBoundingClientRect().bottom - t0;
        if (b <= avail && b > best) best = b;
      }
      cut = best > 0 ? Math.ceil(best) : avail;
    });
  }
  onMount(() => {
    const ro = new ResizeObserver(fit);
    if (area) ro.observe(area);
    if (card) ro.observe(card);
    fit();
    return () => ro.disconnect();
  });
</script>

<a
  href="#/p/auslage-review"
  data-tile="pattern-review"
  class="group relative flex h-full min-h-0 w-full flex-col overflow-hidden rounded-2xl bg-card ring-1 ring-(--sc-chrome-edge) transition-[box-shadow,transform] duration-(--sc-dur-base) ease-(--sc-ease-work) hover:-translate-y-0.5 hover:shadow-(--elev-2-drop) hover:ring-ink-300 motion-reduce:hover:translate-y-0"
>
  <div bind:this={area} class="{tileGround()} relative min-h-0 flex-1 overflow-hidden">
    <div
      class="absolute left-1/2 -translate-x-1/2 overflow-hidden"
      style:top="{top}px"
      style:width="{width}px"
      style:height={cut === null ? undefined : `${cut}px`}
      data-crop={cut === null ? undefined : cut}
      inert
      aria-hidden="true"
      data-specimen="pattern-review"
      lang="de"
    >
      <div bind:this={card}><ReviewCard compact /></div>
    </div>
    {#if cut !== null}
      <div class="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-(--card) to-transparent" aria-hidden="true"></div>
    {/if}
  </div>
  <div class="flex items-start gap-3 px-3.5 py-3">
    <div class="flex min-w-0 flex-1 flex-col gap-0.5">
      <span class="text-lead font-semibold text-ink-900">{t("p.review")} <span class="font-normal text-ink-500">· {t("nav.patterns")}</span></span>
      <span class="text-body leading-[1.4] text-ink-500">{t("wall.pattern.line")}</span>
    </div>
    <ArrowRight class="mt-0.5 size-4 shrink-0 text-ink-500 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
  </div>
</a>
