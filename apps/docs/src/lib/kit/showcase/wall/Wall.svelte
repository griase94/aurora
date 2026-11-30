<!-- The wall: a dense grid with scale variation. The pieces with the most to
     show (the charts, the timeline, the review in use) get the big tiles;
     the rest sit at 1×1. A 1×1 cell is at least a specimen's natural width
     (360 px), so most tiles show at or near 100 % and nothing drops under the
     11 px floor.

     Placement is script (pack.ts): the big tiles spread over the list, the
     first free cell is always filled next, and the wall renders in that order, so
     what the eye reads, the Tab key and a screen reader all follow one order
     and no column runs empty. Below two cells it is a flow layout, where a
     tile takes its specimen's height: one column on a phone, two from about
     640 px of wall (tablet portrait). How many columns it may grow to on a
     wide screen is WS-12; how much of it a phone shows at first is WS-10.
     Whatever has no entry yet closes the wall as a quiet list, and a
     deprecated alias sits in a quiet row after it with its successor, never
     as a tile beside the pieces it was replaced by. -->
<script lang="ts">
  import { onMount, tick } from "svelte";
  import Tile from "./Tile.svelte";
  import PatternTile from "./PatternTile.svelte";
  import { pack, spread, type Shape } from "./pack";
  import { STUBS, statusFor, type IndexItem } from "../meta";
  import { loadEntry } from "../registry";
  import { t } from "../i18n/strings";
  import { ws } from "../ws";
  import StatusMark from "../shell/StatusMark.svelte";
  import { INTERNAL } from "../public";

  let {
    items,
    onopen,
    pattern = true,
    stubs = true,
    phoneLimit = 0,
    expandable = false,
    flat = false,
    preload = 6,
  }: {
    items: IndexItem[];
    onopen: (id: string) => void;
    pattern?: boolean;
    stubs?: boolean;
    /** On a phone, show this many tiles (0: all). */
    phoneLimit?: number;
    /** With a phone limit: a button shows the rest in place (WS-10 B). */
    expandable?: boolean;
    /**
     * One row per tile (Home's curated wall): from three columns a big tile
     * spans two columns, never two rows; at two columns, and for a tall
     * tile, it takes one cell. So a tile is about its specimen's height plus
     * the wash, not a 470 px hero around a 160 px chart (1280). Its rows
     * are 2 rem taller than the full wall's, so a signature specimen in one
     * row keeps its text at the 11 px floor.
     */
    flat?: boolean;
    /**
     * How many entries load before the wall paints (no shift on a cold
     * load). The grouped wall (#/all) gives its first family 6 and the rest
     * 0: ten families preloading six each fetched 60 entries at once.
     */
    preload?: number;
  } = $props();

  const CELL = 360;
  const GAP = 12;
  /** WS-12: how many columns the wall may grow to. */
  const maxCols = $derived(ws("WS-12") === "C" ? 5 : ws("WS-12") === "B" ? 4 : 3);
  /** On #/all's wide column the wall keeps to the width its column cap fills. */
  const capW = $derived(ws("WS-12") === "A" ? "72rem" : ws("WS-12") === "B" ? "98rem" : undefined);
  let wallW = $state(0);
  const cols = $derived(wallW <= 0 ? 0 : Math.max(1, Math.min(maxCols, Math.floor((wallW + GAP) / (CELL + GAP)))));
  /** One flow column on a phone; two from 640 px of wall, before two cells fit. */
  const mode = $derived<"flow1" | "flow2" | "grid">(cols >= 2 ? "grid" : wallW >= 640 ? "flow2" : "flow1");
  const columns = $derived(mode === "grid" ? cols : mode === "flow2" ? 2 : 1);

  type Cell = IndexItem | "pattern";
  const shapeOf = (i: Cell): Shape => {
    const s = (i === "pattern" ? "pattern" : (i.meta?.tileShape ?? (i.meta?.signature ? "hero" : ""))) as Shape;
    if (!flat || s === "") return s;
    if (columns >= 3) return s === "tall" ? "" : "wide";
    // Two columns: a cell narrower than ~88 % of the specimen's own width
    // scales its text under the floor (SaldoVerlauf at 9 px, 1180), so that
    // tile takes the row instead.
    const meta = i === "pattern" ? undefined : i.meta;
    const natural = meta?.tileWidth ?? (meta?.stage?.width === "wide" ? 520 : meta?.stage?.width === "narrow" ? 320 : 360);
    const cellW = (wallW - GAP * (columns - 1)) / Math.max(1, columns);
    return columns === 2 && s !== "tall" && cellW < natural * 0.88 ? "wide" : "";
  };
  const shown = $derived(items.filter((i) => !i.meta?.deprecated));
  const gone = $derived(items.filter((i) => i.meta?.deprecated));
  const list = $derived<Cell[]>(pattern ? [...shown.slice(0, 7), "pattern", ...shown.slice(7)] : shown);
  const placed = $derived(columns ? pack(spread(list, shapeOf), shapeOf, columns, mode === "grid" ? undefined : () => 1, mode === "flow2", mode === "grid" && !flat) : []);

  let expanded = $state(false);
  const limit = $derived(mode === "flow1" && phoneLimit && !expanded ? phoneLimit : 0);

  // The first tiles load before the wall paints, so they arrive at their real
  // height and nothing below them shifts on a cold load (CLS 0.13 at 390).
  let ready = $state(false);
  onMount(() => {
    const first = items.filter((i) => !i.meta?.deprecated).slice(0, preload).map((i) => loadEntry(i.id).catch(() => undefined));
    void Promise.all(first).finally(() => (ready = true));
  });
  const key = (c: Cell) => (c === "pattern" ? "pattern" : c.id);
</script>

<div bind:clientWidth={wallW} class="min-w-0" style:max-width={capW} data-wall-box data-wall-mode={mode} data-wall-cols={columns}>
  {#if ready && columns}
    <ul
      role="list"
      class="grid gap-3 {mode === 'grid' ? (flat ? 'auto-rows-[19rem]' : 'auto-rows-[17rem]') : ''}"
      style:grid-template-columns="repeat({columns}, minmax(0, 1fr))"
      data-wall
    >
      {#each placed as p, i (key(p.item))}
        {@const hide = !!limit && i >= limit}
        <li
          class="min-w-0 {hide ? 'hidden' : ''} {mode !== 'grid' && p.item === 'pattern' ? 'h-[28rem]' : ''}"
          style:grid-column="{p.col + 1} / span {p.w}"
          style:grid-row={mode === "grid" ? `${p.row + 1} / span ${p.h}` : `${p.row + 1}`}
          data-wall-cell
          data-wall-shape={p.item === "pattern" ? "pattern" : shapeOf(p.item) || "small"}
        >
          {#if p.item === "pattern"}
            <PatternTile />
          {:else}
            <!-- A big tile the packer had to fit into one cell lays out at that
                 cell's width, as a small one does. -->
            <Tile item={p.item} {onopen} compact={!shapeOf(p.item) || (mode === "grid" && p.w * p.h === 1)} flow={mode !== "grid"} span={mode === "grid" ? p.w : 1} />
          {/if}
        </li>
      {/each}
    </ul>
    {#if limit && placed.length > limit}
      {#if expandable}
        <button
          type="button"
          class="sc-edge mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl text-lead font-semibold text-ink-900 ring-1 ring-(--sc-chrome-edge) hover:bg-secondary"
          onclick={async () => {
            // Focus lands on the first tile the button revealed, so the next
            // Tab walks the new tiles instead of jumping past them.
            const first = limit;
            expanded = true;
            await tick();
            document.querySelectorAll<HTMLElement>("[data-wall] > [data-wall-cell]")[first]?.querySelector<HTMLElement>("[data-tile]")?.focus();
          }}
          data-wall-more>{t("wall.showRest", { n: placed.length - limit })}</button
        >
      {/if}
    {/if}
  {:else}
    <!-- Room for the wall while its first tiles load, so nothing below jumps. -->
    <div class="min-h-[100dvh]" aria-hidden="true"></div>
  {/if}
</div>

{#if stubs && INTERNAL && STUBS.length}
  <div class="mt-6 flex flex-col gap-3" data-wall-stubs>
    <p class="text-body font-semibold text-ink-700">{t("wall.stub")} <span class="sc-num font-normal text-ink-500">· {STUBS.length}</span></p>
    <ul class="flex flex-wrap gap-1.5">
      {#each STUBS as p (p.id)}
        <li>
          <a
            href="#/c/{p.id}"
            class="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-(--sc-chrome-sunk) px-3 text-body text-ink-700 hover:text-ink-900 [@media(pointer:coarse)]:min-h-11"
            ><StatusMark mark="none" reason={statusFor(p.file, false).reason} label={false} />{p.title}</a
          >
        </li>
      {/each}
    </ul>
  </div>
{/if}

{#if gone.length}
  <div class="mt-6 flex flex-col gap-3" data-wall-deprecated>
    <p class="text-body font-semibold text-ink-700">{t("wall.deprecated")}</p>
    <!-- Below sm each is a row: the successor on its own line under the
         struck name, not a pill wrapped into a two-line blob (390). -->
    <ul class="flex flex-wrap gap-1.5 max-sm:flex-col">
      {#each gone as g (g.id)}
        <li>
          <a
            href="#/c/{g.id}"
            class="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-(--sc-chrome-sunk) px-3 text-body text-ink-700 hover:text-ink-900 max-sm:flex max-sm:flex-wrap max-sm:gap-y-0.5 max-sm:rounded-xl max-sm:py-2 [@media(pointer:coarse)]:min-h-11"
            ><span class="line-through decoration-ink-300">{g.title}</span><span class="text-ink-500 max-sm:basis-full"><span class="max-sm:hidden" aria-hidden="true">·&nbsp;</span>{t("wall.deprecated.use", { use: g.meta?.deprecated?.use ?? "" })}</span></a
          >
        </li>
      {/each}
    </ul>
  </div>
{/if}
