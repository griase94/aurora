<script lang="ts">
	/**
	 * Harness for ListHead. Every slot is optional on the component, so each one
	 * is switchable here — a test that asks „is row 1 absent without a lens"
	 * has to be able to build a head without one.
	 *
	 * The two-carrier snippets record their placement in a `data-placement`
	 * attribute rather than in a captured array: the DOM is what the head
	 * actually produced, and an assertion against it cannot pass because a
	 * side effect happened to run.
	 */
	import ListHead from './ListHead.svelte';
	import type { ListHeadState, ListHeadSearch, ListHeadView } from './ListHead.svelte';
	// A neutral bar: the head docks whatever bar it is given (a product's own is tested where it lives).
	import StandInBar, { type BarProps } from './ListHead.bar.test.svelte';
	import type { ToolbarAction } from './tiers.js';

	let {
		title = 'Ausgaben',
		withTitle = true,
		eyebrow,
		withMeta = true,
		withPrimary = true,
		withKpi = false,
		withLens = false,
		lensFrom,
		withFilter = false,
		withSort = false,
		search,
		view,
		selection = null,
		actions = [],
		state = null,
		rail = false,
		primaryPlacement,
		sticky,
		pinAt
	}: {
		title?: string;
		withTitle?: boolean;
		eyebrow?: string;
		withMeta?: boolean;
		withPrimary?: boolean;
		withKpi?: boolean;
		withLens?: boolean;
		lensFrom?: 'row' | 'own';
		withFilter?: boolean;
		withSort?: boolean;
		search?: ListHeadSearch;
		view?: ListHeadView;
		selection?: BarProps | null;
		actions?: ToolbarAction[];
		state?: ListHeadState | null;
		rail?: boolean;
		primaryPlacement?: 'row' | 'square';
		sticky?: boolean;
		pinAt?: 'under-bar' | 'bar';
	} = $props();
</script>

{#snippet metaSnippet()}<span data-testid="meta-content">3 Buchungen</span>{/snippet}
{#snippet primarySnippet()}<button type="button" data-testid="primary-content">Neu</button>{/snippet}
{#snippet kpiSnippet()}<div data-testid="kpi-content">Kennzahlen</div>{/snippet}
{#snippet lensSnippet()}<div data-testid="lens-content">Linse</div>{/snippet}
{#snippet filterSnippet(placement: 'row' | 'bar')}
	<div data-testid="filter-carrier" data-placement={placement}>Filter</div>
{/snippet}
{#snippet sortSnippet(placement: 'row' | 'bar')}
	<div data-testid="sort-carrier" data-placement={placement}>Sortieren</div>
{/snippet}

<ListHead
	title={withTitle ? title : undefined}
	{eyebrow}
	{search}
	{view}
	{selection}
	selectionBar={StandInBar}
	{actions}
	{state}
	{rail}
	meta={withMeta ? metaSnippet : undefined}
	primary={withPrimary ? primarySnippet : undefined}
	{primaryPlacement}
	{sticky}
	{pinAt}
	kpi={withKpi ? kpiSnippet : undefined}
	lens={withLens ? lensSnippet : undefined}
	{lensFrom}
	filter={withFilter ? filterSnippet : undefined}
	sort={withSort ? sortSnippet : undefined}
>
	<div data-testid="list-content">Die Liste</div>
</ListHead>
