<script lang="ts">
	/** Harness for the compact density — three cards, optional meter + fold. */
	import { StatCard, StatCardStrip } from './index.js';

	let {
		density = 'compact',
		collapsible = false,
		withMeter = false,
		withSummary = false
	}: {
		density?: 'card' | 'compact';
		collapsible?: boolean;
		withMeter?: boolean;
		withSummary?: boolean;
	} = $props();
</script>

{#snippet meterSnippet()}<div data-testid="meter-content">Meter</div>{/snippet}
{#snippet summarySnippet()}<span data-testid="summary-content">Summe 12,00 €</span>{/snippet}

<StatCardStrip
	{density}
	{collapsible}
	label="Kennzahlen"
	meter={withMeter ? meterSnippet : undefined}
	summary={withSummary ? summarySnippet : undefined}
>
	<StatCard label="Summe" format="money" value="12,00 €" sub="2026" />
	<StatCard label="Anzahl" format="count" value="3" />
	<StatCard label="Offen" format="count" value="0" empty />
</StatCardStrip>
