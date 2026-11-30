<!-- One movement of a chapter: a sticky prose column (≤ 60 ch) on the left,
     the instrument on the right, from a chapter width of 56rem (the chapter
     is a size container: next to the sidebar at 1024 and 1180 a viewport
     breakpoint left the prose 25 to 31 characters a line). Narrower,
     it reads in the order a reader needs: title, the prose that says what
     to look at, then the instrument (on a phone "The inks on the card, darkest first" came after the chips it explains). Every
     movement uses the chapter header's one grid, so the page has exactly two
     left edges; `wide` is kept for callers and changes nothing. The
     instrument slot is a size container: instruments lay out by the room they
     get (the column shrinks next to the sidebar), not by the viewport. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Layer } from "../../pages";
  import LayerBadge from "../../shell/LayerBadge.svelte";
  let { id, title, prose, children, wide = false, layer }: { id: string; title: string; prose: Snippet; children: Snippet; wide?: boolean; layer?: Layer } = $props();
</script>

<section aria-labelledby={id} class="grid grid-cols-1 gap-x-12 gap-y-4 @[56rem]:grid-cols-[minmax(0,0.62fr)_minmax(0,1.38fr)]" data-wide={wide ? "" : undefined}>
  <div class="flex flex-col gap-3 @max-[56rem]:contents @[56rem]:sticky @[56rem]:top-24 @[56rem]:self-start">
    <div class="flex flex-col items-start gap-2 @max-[56rem]:order-1">
      <h2 {id} class="text-title font-semibold text-ink-900">{title}</h2>
      {#if layer}<LayerBadge {layer} />{/if}
    </div>
    <div class="sc-prose flex flex-col gap-3 text-lead leading-7 text-pretty text-ink-700 @max-[56rem]:order-2">{@render prose()}</div>
  </div>
  <div class="@container min-w-0 @max-[56rem]:order-3" data-instrument>{@render children()}</div>
</section>
