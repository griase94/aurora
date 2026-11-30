<!-- The status marks, drawn: one stroke, one size, currentColor, the same on
     every OS. They were Unicode glyphs (✓ ◐ ! ○), and the half circle fell
     back to whatever system font had one, so its weight and baseline changed
     per machine (and per CI baseline). Shape carries the meaning; the colour
     comes from the caller. -->
<script lang="ts">
  import type { Mark } from "../meta";
  let { mark, class: cls = "size-4" }: { mark: Mark; class?: string } = $props();
</script>

<svg viewBox="0 0 16 16" class="shrink-0 {cls}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-mark-icon={mark}>
  {#if mark === "stable"}
    <circle cx="8" cy="8" r="6.2" />
    <path d="M5.3 8.2l1.9 1.9 3.6-3.8" />
  {:else if mark === "unreviewed"}
    <circle cx="8" cy="8" r="6.2" />
    <path d="M8 1.8a6.2 6.2 0 0 0 0 12.4z" fill="currentColor" stroke="none" />
  {:else if mark === "gap"}
    <circle cx="8" cy="8" r="6.2" />
    <path d="M8 4.8v3.8" />
    <circle cx="8" cy="11.1" r="0.35" fill="currentColor" />
  {:else if mark === "deprecated"}
    <circle cx="8" cy="8" r="6.2" />
    <path d="M3.7 12.3l8.6-8.6" />
  {:else}
    <circle cx="8" cy="8" r="6.2" stroke-dasharray="2.2 2.1" />
  {/if}
</svg>
