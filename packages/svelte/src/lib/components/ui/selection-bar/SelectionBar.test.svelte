<script lang="ts">
	/** Test harness: a product that provides a pack above its bars. */
	import SelectionBar from './SelectionBar.svelte';
	import { setSelectionBarMessages, type SelectionBarMessages } from './messages.js';

	let {
		pack,
		exitLabel
	}: { pack: Partial<SelectionBarMessages>; exitLabel?: string } = $props();

	// svelte-ignore state_referenced_locally
	setSelectionBarMessages(pack);
</script>

<SelectionBar count={3} commitLabel="Commit" oncommit={() => {}} onexit={() => {}} {exitLabel} />
