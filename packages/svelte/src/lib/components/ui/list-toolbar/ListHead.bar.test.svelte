<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { ListHeadSelection } from './selection.js';

	/** What the stand-in bar reads: the head's own fields plus a commit. */
	export interface BarProps extends ListHeadSelection {
		commitLabel: string;
		onCommit: () => void;
		/** What is missing while `count` is 0. */
		gateText: string;
		/** The bar stands in the flow, as a StickyActionBar does from a 48rem window. */
		inFlow?: boolean;
		/** The bar draws its exit, count and „all“ box; left out, in the flow only. */
		says?: boolean;
		/** The step from the visible rows to every match, when the page passes one. */
		scope?: Snippet;
	}
</script>

<script lang="ts">
	/**
	 * A neutral selection bar for ListHead's tests: the smallest thing that
	 * honours the `selectionBar` contract (receive the whole selection, draw
	 * a count, the „all" box, an exit and ONE commit). The head's own phone
	 * selection head carries the `selection-*` testids; this bar carries the
	 * `bar-*` ones. A real product bar is tested where the product lives.
	 */
	import { allOpenMixed } from './selection.js';

	let props: BarProps = $props();
	const says = $derived(props.says ?? !!props.inFlow);
	const mixed = $derived(allOpenMixed(props));
	const eur = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
</script>

<!-- No stylesheet here: the phone's foot says itself that it is fixed to the window. -->
<div data-testid="selection-bar" data-slot="sticky-action-bar" style:position={props.inFlow ? undefined : 'fixed'}>
	<button type="button" data-testid="bar-cancel" style:display={says ? undefined : 'none'} onclick={props.onExit}>x</button>
	<span data-testid="bar-count" style:display={says ? undefined : 'none'}>
		{props.count} ausgewählt{#if props.sumCents !== undefined} · {eur.format(props.sumCents / 100)}{/if}
	</span>
	<label style:display={says ? undefined : 'none'}>
		<input
			type="checkbox"
			data-testid="bar-all-open"
			checked={props.allOpenChecked}
			indeterminate={mixed}
			disabled={props.allOpenDisabled}
			onchange={props.onToggleAllOpen}
		/>
		{props.allOpenLabel}
	</label>
	{#if props.scope}{@render props.scope()}{/if}
	<button
		type="button"
		data-testid="bar-commit"
		aria-disabled={props.count === 0}
		onclick={() => {
			if (props.count > 0) props.onCommit();
		}}
	>
		{props.commitLabel}
	</button>
	{#if props.count === 0}<span data-testid="bar-gate">{props.gateText}</span>{/if}
</div>
