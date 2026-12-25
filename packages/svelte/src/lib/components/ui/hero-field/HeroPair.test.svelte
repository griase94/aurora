<script lang="ts">
	// Test harness: a Betrag and its figure date in a HeroPair, as the entry
	// forms compose them.
	import { FieldGroup } from '../field-group/index.js';
	import AmountField from './AmountField.svelte';
	import HeroPair from './HeroPair.svelte';
	import DateField from '../date-field/DateField.svelte';

	let { style = undefined }: { style?: string } = $props();
</script>

<HeroPair {style}>
	<FieldGroup label="Betrag" for="t-betrag">
		{#snippet children({ describedBy })}
			<AmountField id="t-betrag" name="betrag_cents" direction="out" sign="minus" value="42,80" aria-describedby={describedBy} />
		{/snippet}
	</FieldGroup>
	<FieldGroup label="Rechnungsdatum" for="t-datum">
		{#snippet children({ describedBy })}
			<DateField id="t-datum" size="hero" name="datum" value="2026-10-12" aria-describedby={describedBy} />
		{/snippet}
	</FieldGroup>
</HeroPair>
