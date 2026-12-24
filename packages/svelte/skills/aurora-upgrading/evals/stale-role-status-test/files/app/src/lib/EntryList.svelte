<script lang="ts">
  import { EmptyState } from "@aurora/svelte/empty-state";

  let { entries }: { entries: { id: string; title: string }[] } = $props();
  let search = $state("");
  const shown = $derived(
    entries.filter((e) => e.title.toLowerCase().includes(search.toLowerCase())),
  );
</script>

<label>Search <input type="search" bind:value={search} /></label>

{#if entries.length === 0}
  <EmptyState headingLevel={2} title="No entries yet" />
{:else if shown.length === 0}
  <EmptyState
    headingLevel={2}
    title="No matching entries"
    description="Try another word."
  />
{:else}
  <ul>
    {#each shown as entry (entry.id)}<li>{entry.title}</li>{/each}
  </ul>
{/if}
