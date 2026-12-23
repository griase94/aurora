<script lang="ts">
	// Test harness (not exported): one group whose smart field can be replaced.
	import { FieldGroup } from './index.js';
	import { DateField, type DateQuickAt } from '../date-field/index.js';

	let {
		round = 0,
		error,
		hint,
		quickAt,
		disabled = false,
		readonly = false
	}: {
		round?: number;
		error?: string;
		hint?: string;
		quickAt?: DateQuickAt;
		disabled?: boolean;
		readonly?: boolean;
	} = $props();
</script>

<FieldGroup label="Datum" for="rekeyed" {error} {hint}>
	{#snippet children({ describedBy, invalid })}
		{#key round}
			<DateField
				id="rekeyed"
				name="datum"
				engine="smart"
				today="2026-09-30"
				quick={['today']}
				{quickAt}
				{disabled}
				{readonly}
				aria-describedby={describedBy}
				aria-invalid={invalid}
			/>
		{/key}
	{/snippet}
</FieldGroup>
