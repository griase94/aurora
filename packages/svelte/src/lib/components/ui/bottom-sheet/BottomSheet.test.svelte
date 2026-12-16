<script lang="ts">
	import BottomSheet, { type BottomSheetProps } from './BottomSheet.svelte';
	import SheetTile, { type SheetTileProps } from './SheetTile.svelte';
	import Icon from '@lucide/svelte/icons/plus';
	import { setOverlayPolicy, type OverlayPolicy } from '../overlay/policy.js';
	import * as Sheet from '../sheet/index.js';

	let {
		open = $bindable(false),
		sheet = {},
		tile,
		policy,
		nested = false,
	}: {
		open?: boolean;
		sheet?: Partial<BottomSheetProps>;
		tile?: Partial<SheetTileProps>;
		policy?: Partial<OverlayPolicy>;
		/** A plain bottom Sheet inside the BottomSheet's content. */
		nested?: boolean;
	} = $props();
	// svelte-ignore state_referenced_locally
	if (policy) setOverlayPolicy(policy);
</script>

<button type="button" data-testid="bs-opener" onclick={() => (open = true)}>Create</button>
<span data-testid="bs-state">{open ? 'open' : 'closed'}</span>

<!-- A plain button as the content by default: a tile navigates through the
     router, which only the tile tests are about. -->
<BottomSheet bind:open title="Create" data-testid="test-sheet" {...sheet}>
	{#if nested}
		<Sheet.Root open>
			<Sheet.Content side="bottom" portal={null} data-testid="nested-sheet">
				<Sheet.Title>Nested</Sheet.Title>
			</Sheet.Content>
		</Sheet.Root>
	{/if}
	{#if tile}
		<SheetTile href="/expenses/new" label="Expense" icon={Icon} data-testid="tile" {...tile} />
	{:else}
		<button type="button">Expense</button>
	{/if}
</BottomSheet>
