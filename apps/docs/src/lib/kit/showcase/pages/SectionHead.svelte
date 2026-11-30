<!-- No section number: on component pages it counted only the sections an
     entry fills, so "02 Accessibility" here was "04" there and meant nothing.
     One clear tier under the h1: an h2 is 24 to 28 px, an h3 keeps the
     21 px title size, so the two never read as the same step. -->
<script lang="ts">
  let { id, title, lede = "", level = 2 }: { id: string; title: string; lede?: string; level?: 2 | 3 } = $props();
</script>

<div class="flex flex-col gap-2 border-t border-(--sc-chrome-edge) pt-6">
  <div class="flex items-baseline gap-3">
    <svelte:element this={"h" + level} {id} class="font-semibold text-ink-900 {level === 2 ? 'text-display leading-8 tracking-[-0.02em] sm:text-[1.75rem] sm:leading-9' : 'text-title leading-7 tracking-[-0.015em]'}">{title}</svelte:element>
  </div>
  {#if lede}<p class="sc-prose max-w-[68ch] text-lead leading-6 text-ink-700">{lede}</p>{/if}
</div>
