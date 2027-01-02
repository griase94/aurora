<!--
	The library's own bar in a list head: a `SelectionBar` that stands in the flow
	from a 48rem window, where its form answers to its own width. Under that the bar
	is the window's foot and the head draws the exit, so the composed bar stays.
-->
<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { DatePicker } from '@aurora/svelte/date-field';
	import { isoToDisplay } from '@aurora/svelte/date';
	import { allOpenMixed, TOOLBAR_BUTTON } from '@aurora/svelte/list-toolbar';
	import { SelectionBar } from '@aurora/svelte/selection-bar';
	import BulkBar, { type BulkBarProps } from '../stand-ins/BulkBar.svelte';

	const props: BulkBarProps = $props();
	const roomy = new MediaQuery('(width >= 48rem)', false);
</script>

{#if roomy.current}
	<SelectionBar
		count={props.count}
		selectAll={{
			checked: props.allOpenChecked,
			indeterminate: allOpenMixed(props),
			label: props.allOpenLabel,
			onchange: props.onToggleAllOpen
		}}
		commitLabel={props.commitLabel}
		commitVariant="success"
		oncommit={props.onCommit}
		onexit={props.onExit}
	>
		{#snippet gate()}{props.gateText}{/snippet}
		{#snippet extra()}
			{@render props.scope?.()}
			<DatePicker
				value={props.gezahltAm}
				pickerId="query-selection-date"
				variant="bare"
				label="Bezahlt am"
				triggerLabel="Bezahlt am {isoToDisplay(props.gezahltAm)}"
				class="{TOOLBAR_BUTTON} justify-center @max-[34rem]/sel:flex-1"
				onselect={props.onPickDate}
			>
				{#snippet trigger()}<span class="text-ink-500">Bezahlt am</span>&nbsp;<span class="font-semibold tabular-nums">{isoToDisplay(props.gezahltAm)}</span>{/snippet}
			</DatePicker>
		{/snippet}
	</SelectionBar>
{:else}
	<BulkBar {...props} />
{/if}
