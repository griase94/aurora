<script lang="ts">
	// Test harness: the signed hero Betrag as the entry and detail forms use
	// it, inside its FieldGroup with the sign caption as the group's hint, on
	// a touch screen („+ Betrag" in the line).
	import { FieldGroup } from '../field-group/index.js';
	import AmountField from './AmountField.svelte';
	import SignCaption from './SignCaption.svelte';

	let { value = '', touch = true }: { value?: string; touch?: boolean } = $props();
</script>

{#snippet caption()}<SignCaption direction="out" />{/snippet}

<FieldGroup label="Betrag" for="t-betrag" required hint={caption}>
	{#snippet children({ describedBy, invalid })}
		<AmountField
			id="t-betrag"
			name="betrag_cents"
			direction="out"
			sign="minus"
			required
			{touch}
			{value}
			aria-describedby={describedBy}
			aria-invalid={invalid}
		/>
	{/snippet}
</FieldGroup>
