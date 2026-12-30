<script lang="ts">
	/**
	 * A facet body as the popover hosts it (a 24rem card at the menu level),
	 * holding its own value so a story is live without a list behind it.
	 */
	import { untrack, type Snippet } from 'svelte';
	import type { FacetValue } from '../../../../../../packages/svelte/src/lib/engines/query/types.js';

	interface Props {
		title: string;
		/**
		 * Draw the title as the card's heading. Off for a flag: its one row
		 * already says the words („Beleg fehlt“), as the sheet and the rail
		 * leave a flag without a heading.
		 */
		heading?: boolean;
		start?: FacetValue;
		children: Snippet<[FacetValue | undefined, (v: FacetValue | null) => void]>;
	}

	let { title, heading = true, start, children }: Props = $props();
	let value = $state<FacetValue | undefined>(untrack(() => start));
	const set = (v: FacetValue | null) => (value = v ?? undefined);
</script>

<div class="w-[min(24rem,100%)] rounded-surface bg-popover p-4 shadow-elev-3" data-slot="body-frame" data-aurora-plane="overlay">
	{#if heading}<p class="mb-3 text-body font-semibold text-ink-900">{title}</p>{/if}
	{@render children(value, set)}
</div>
