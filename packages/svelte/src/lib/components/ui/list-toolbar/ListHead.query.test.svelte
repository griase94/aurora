<script lang="ts">
	/**
	 * Harness for ListHead with a list query: the real controller over
	 * the kit's 2,000 members, an in-memory URL instead of a router. The
	 * deprecated `search` and `state` props are switchable so a test can show
	 * they give way to `query`.
	 */
	import ListHead from './ListHead.svelte';
	import type { ListHeadSearch, ListHeadState } from './ListHead.svelte';
	// A neutral bar: the head docks whatever bar it is given (a product's own is tested where it lives).
	import StandInBar, { type BarProps } from './ListHead.bar.test.svelte';
	import type { SelectAllMatchingProps } from '../list-query/SelectAllMatching.svelte';
	import type { ListQueryController } from '../list-query/controller.js';
	import { LIST_QUERY_PARTS } from '../list-query/parts.js';

	let {
		controller,
		search,
		state = null,
		selection = null,
		selectAll = null,
		rail = false,
		withSort = false,
		disabled = false
	}: {
		controller: ListQueryController<unknown>;
		search?: ListHeadSearch;
		state?: ListHeadState | null;
		selection?: BarProps | null;
		selectAll?: SelectAllMatchingProps | null;
		rail?: boolean;
		withSort?: boolean;
		disabled?: boolean;
	} = $props();
</script>

{#snippet sortSnippet(placement: 'row' | 'bar')}
	<div data-testid="sort-carrier" data-placement={placement}>Sortieren</div>
{/snippet}

<ListHead
	title="Mitglieder"
	{search}
	{state}
	{selection}
	selectionBar={StandInBar}
	{selectAll}
	query={{ query: controller, parts: LIST_QUERY_PARTS, ctx: { scopeYear: 2026, today: '2026-10-28' }, rail, disabled }}
	sort={withSort ? sortSnippet : undefined}
>
	<div data-testid="list-content">Die Liste</div>
</ListHead>
