<script lang="ts">
	/** Test harness: a hint that stays beside the error, per kind of field and app-wide. */
	import { untrack } from 'svelte';
	import { provideAurora } from '../_shared/aurora-context.js';
	import { DateField } from '../date-field/index.js';
	import { Field } from '../field/index.js';
	import { Input } from '../input/index.js';
	import { MoneyField } from '../money-field/index.js';
	import { PostcodeCity } from '../postcode-city/index.js';
	import FieldGroup from './FieldGroup.svelte';

	let {
		kind = 'plain',
		app = undefined,
		keepHint = undefined,
		error = undefined,
		hint = 'As printed on the letter.'
	}: {
		kind?: 'plain' | 'field' | 'money' | 'money-group' | 'mask-date' | 'pair';
		app?: boolean;
		keepHint?: boolean;
		error?: string;
		hint?: string;
	} = $props();
	provideAurora(untrack(() => (app === undefined ? {} : { keepHint: app })));
</script>

{#if kind === 'plain'}
	<FieldGroup label="Name" for="kh" {hint} {keepHint} {error}>
		{#snippet children({ describedBy, invalid })}
			<Input id="kh" aria-describedby={describedBy} aria-invalid={invalid} />
		{/snippet}
	</FieldGroup>
{:else if kind === 'field'}
	<Field.Root for="kh" description={hint} keepDescription={keepHint} {error}>
		<Field.Label>Name</Field.Label>
		<Input />
	</Field.Root>
{:else if kind === 'money'}
	<MoneyField id="kh" label="Amount" {hint} {keepHint} {error} />
{:else if kind === 'money-group'}
	<FieldGroup label="Amount" for="kh" {hint} {keepHint}>
		<MoneyField id="kh" {error} />
	</FieldGroup>
{:else if kind === 'mask-date'}
	<FieldGroup label="Date" for="kh" {hint} {keepHint}>
		{#snippet children({ describedBy, invalid })}
			<DateField id="kh" engine="mask" aria-describedby={describedBy} aria-invalid={invalid} />
		{/snippet}
	</FieldGroup>
{:else}
	<PostcodeCity
		idPrefix="kh"
		hints={{ postcode: hint, city: 'Without the district.' }}
		{keepHint}
		errors={{ postcode: error }}
	/>
{/if}
