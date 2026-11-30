<script lang="ts">
	/** Harness for ListStateLine — every optional part switchable. */
	import ListStateLine from './ListStateLine.svelte';

	let {
		resultCount,
		totalCount,
		summaryText,
		sumLabel,
		onReset = () => {},
		onEdit,
		withChips = false
	}: {
		resultCount?: number;
		totalCount?: number;
		summaryText?: string;
		sumLabel?: string;
		onReset?: () => void;
		onEdit?: () => void;
		withChips?: boolean;
	} = $props();
</script>

{#snippet chipsSnippet()}<span data-testid="chip-content">Sphäre: Ideeller</span>{/snippet}

<ListStateLine
	{resultCount}
	{totalCount}
	{summaryText}
	{sumLabel}
	{onReset}
	{onEdit}
	chips={withChips ? chipsSnippet : undefined}
/>
