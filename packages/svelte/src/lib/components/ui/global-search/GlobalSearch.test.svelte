<script lang="ts">
	import GlobalSearch, { type GlobalSearchProps } from "./GlobalSearch.svelte";

	// A page with a control before and after the search. `form` puts it into one.
	let {
		form,
		value = $bindable(""),
		open = $bindable(false),
		...props
	}: GlobalSearchProps & { form?: (e: SubmitEvent) => void } = $props();
</script>

{#snippet search()}<GlobalSearch {...props} bind:value bind:open />{/snippet}

<button type="button">Before</button>
{#if form}
	<form onsubmit={(e) => { e.preventDefault(); form(e); }}>{@render search()}<button type="submit">Go</button></form>
{:else}
	{@render search()}
{/if}
<main>Jobs</main>
