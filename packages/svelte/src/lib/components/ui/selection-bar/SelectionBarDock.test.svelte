<script lang="ts">
	/** Test harness: docks with `bind:open`, beside a control outside them. */
	import SelectionBar from './SelectionBar.svelte';

	let {
		docks = 1,
		onopen = () => {}
	}: { docks?: number; onopen?: (index: number, open: boolean) => void } = $props();

	// svelte-ignore state_referenced_locally
	const open = $state(Array.from({ length: docks }, () => true));
	$effect(() => {
		open.forEach((o, i) => onopen(i, o));
	});
</script>

<button type="button" data-testid="before">Row</button>
{#each open as _, i (i)}
	<SelectionBar
		placement="dock"
		bind:open={open[i]}
		count={2}
		commitLabel="Commit"
		oncommit={() => {}}
		onexit={() => {}}
	/>
{/each}
<button type="button" data-testid="after">Elsewhere</button>
