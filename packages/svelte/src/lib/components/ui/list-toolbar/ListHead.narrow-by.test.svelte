<script lang="ts">
	/** A head with a strip, a nested head and the lines that can stand alone: who follows whom. */
	import type { NarrowBy } from '../_shared/narrow-by.js';
	import StatCard from '../stat-card/StatCard.svelte';
	import StatCardStrip from '../stat-card/StatCardStrip.svelte';
	import ListHead from './ListHead.svelte';
	import ListStateLine from './ListStateLine.svelte';

	let { head, strip, inner }: { head?: NarrowBy; strip?: NarrowBy; inner?: NarrowBy } = $props();
</script>

{#snippet kpi()}
	<StatCardStrip narrowBy={strip}><StatCard label="Open" value="3" format="count" /></StatCardStrip>
{/snippet}

<ListHead title="Invoices" narrowBy={head} {kpi}>
	<ListStateLine resultCount={1} totalCount={2} onReset={() => {}} />
	<ListHead title="Lines" narrowBy={inner}>
		<div data-testid="inner"><ListStateLine resultCount={1} totalCount={2} onReset={() => {}} /></div>
	</ListHead>
</ListHead>
<div data-testid="alone"><ListStateLine resultCount={1} totalCount={2} onReset={() => {}} /></div>
