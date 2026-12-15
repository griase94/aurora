<script lang="ts">
	// A list page in miniature: a search over a few names, and the EmptyState
	// that answers it. `live` is on only once the user has searched, so a page
	// that loads already filtered stays silent.
	import EmptyState from "./empty-state.svelte";

	let { names, query: initial = "" }: { names: string[]; query?: string } = $props();
	let query = $state((() => initial)());
	let searched = $state(false);
	const shown = $derived(names.filter((n) => n.toLowerCase().includes(query.toLowerCase())));
</script>

<input
	aria-label="Search"
	value={query}
	oninput={(e) => {
		query = e.currentTarget.value;
		searched = true;
	}}
/>
{#if shown.length}
	<ul>
		{#each shown as name (name)}<li>{name}</li>{/each}
	</ul>
{:else if names.length === 0}
	<EmptyState headingLevel={2} title="No names yet" />
{:else}
	<EmptyState headingLevel={2} variant="no-results" live={searched} onReset={() => (query = "")} />
{/if}
