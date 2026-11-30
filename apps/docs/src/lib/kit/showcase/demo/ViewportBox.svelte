<!-- A page-sized box for a wall tile: the transform makes it the containing
     block of anything position: fixed inside (a docked bar, a shell's top
     bar), so a whole-page component sits in the tile instead of the
     viewport. Breakpoints still read the real viewport; pick the width the
     component should be seen at on a desktop wall. On a phone wall the box
     takes the tile's width edge to edge, and the phone layout shows; the
     tile sets --vb-grow there, because a phone layout is taller. A box with
     `phoneFit` and no fixed bar inside takes its content's height there
     instead (the tile also sets --vb-fit: auto): a list whose rows wrap by a
     line more on another machine's fonts is never clipped at a fixed edge. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  let { width, height, phoneFit = false, children }: { width: number; height: number; phoneFit?: boolean; children: Snippet } = $props();
</script>

<div
  class="relative overflow-hidden rounded-surface bg-background [transform:translateZ(0)]"
  style:width="min({width}px, 100%)"
  style:height={phoneFit ? `var(--vb-fit, calc(${height}px * var(--vb-grow, 1)))` : `calc(${height}px * var(--vb-grow, 1))`}
  data-viewport-box
  style:--stage-banner-h="0px"
>
  {@render children()}
</div>
