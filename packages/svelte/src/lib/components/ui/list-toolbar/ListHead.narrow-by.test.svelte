<script lang="ts">
	/** A head with a strip, a nested head with one, and a strip alone: who follows whom. */
	import StatCard from '../stat-card/StatCard.svelte';
	import StatCardStrip from '../stat-card/StatCardStrip.svelte';
	import ListHead from './ListHead.svelte';

	let { head, strip, inner }: { head?: 'window'; strip?: 'window'; inner?: 'window' } = $props();
</script>

{#snippet card()}<StatCard label="Open" value="3" format="count" />{/snippet}
{#snippet kpi()}<StatCardStrip narrowBy={strip} children={card} />{/snippet}
{#snippet innerKpi()}<StatCardStrip density="compact" children={card} />{/snippet}

<ListHead title="Invoices" narrowBy={head} {kpi}>
	<ListHead title="Lines" narrowBy={inner} kpi={innerKpi}><p>Rows</p></ListHead>
</ListHead>
<div data-testid="alone"><StatCardStrip children={card} /></div>
