<script lang="ts">
	// Test harness (not exported from the kit): a Beleg form with one smart
	// date inside a FieldGroup, a second field to leave to, and a submit
	// button. The submit handler hands the posted FormData to the test.
	import { Button } from '../button/index.js';
	import { FieldGroup } from '../field-group/index.js';
	import SmartDateField, { type SmartDateFieldProps } from './SmartDateField.svelte';

	let {
		field = {},
		hint = 'Das Datum auf dem Kassenzettel.',
		onsubmit
	}: {
		field?: Partial<SmartDateFieldProps>;
		/** The group's hint; '' for none. */
		hint?: string;
		onsubmit?: (data: FormData) => void;
	} = $props();

	let iso = $state('');
	// `value` is $bindable: seeded from the test's props, read back below.
	// svelte-ignore state_referenced_locally
	let bound = $state(field.value ?? '');
	// svelte-ignore state_referenced_locally
	const { value: _seed, ...rest } = field;
</script>

<form
	onsubmit={(e) => {
		e.preventDefault();
		onsubmit?.(new FormData(e.currentTarget));
	}}
>
	<FieldGroup label="Belegdatum" for="beleg" {hint}>
		{#snippet children({ describedBy, invalid })}
			<SmartDateField
				id="beleg"
				name="datum"
				label="Belegdatum"
				today="2026-09-30"
				{describedBy}
				{invalid}
				onchange={(v) => (iso = v)}
				bind:value={bound}
				{...rest}
			/>
		{/snippet}
	</FieldGroup>
	<input data-testid="other" aria-label="Zweck" />
	<output data-testid="iso">{iso}</output>
	<output data-testid="bound">{bound}</output>
	<Button type="button" chargeFor="beleg" data-testid="charged">Laden</Button>
	<button type="submit">Weiter</button>
	<button type="button" data-testid="restore" onclick={() => (bound = field.value ?? '')}>zurück auf den Stand</button>
</form>
