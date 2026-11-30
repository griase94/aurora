<script lang="ts">
	import FieldGroup from './FieldGroup.svelte';
	import { Input } from '../input/index.js';
	import { ErrorSummary } from '../field-messages/index.js';

	let {
		required = false,
		optional = false,
		hint = undefined,
		error = undefined,
		withSummary = false,
		lineRows = undefined
	}: {
		required?: boolean;
		optional?: boolean;
		hint?: string;
		error?: string;
		withSummary?: boolean;
		lineRows?: number;
	} = $props();
</script>

{#snippet group()}
	<FieldGroup label="Bezeichnung" for="fg-test" {required} {optional} {hint} {error} {lineRows}>
		{#snippet children({ describedBy, invalid })}
			<Input
				id="fg-test"
				name="bezeichnung"
				{required}
				aria-describedby={describedBy}
				aria-invalid={invalid}
			/>
		{/snippet}
	</FieldGroup>
{/snippet}

{#if withSummary}
	<form>
		<ErrorSummary items={[]} />
		{@render group()}
	</form>
{:else}
	{@render group()}
{/if}
