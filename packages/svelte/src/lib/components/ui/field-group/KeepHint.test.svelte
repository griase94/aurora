<script lang="ts">
	/** Test harness: a hint that stays beside the error, per kind of field and app-wide. */
	import { untrack } from 'svelte';
	import { provideAurora } from '../_shared/aurora-context.js';
	import { DateField } from '../date-field/index.js';
	import * as Field from '../field/index.js';
	import { Input } from '../input/index.js';
	import { MoneyField } from '../money-field/index.js';
	import { PostcodeCity } from '../postcode-city/index.js';
	import { TimeField } from '../time-field/index.js';
	import FieldGroup from './FieldGroup.svelte';

	let {
		kind = 'plain',
		app = undefined,
		keepHint = undefined,
		error = undefined,
		townError = undefined,
		groupError = undefined,
		lineRows = undefined,
		asSnippet = false,
		required = false,
		hint = 'As printed on the letter.'
	}: {
		kind?: 'plain' | 'field' | 'money' | 'money-group' | 'mask-date' | 'pair' | 'time';
		app?: boolean;
		keepHint?: boolean;
		error?: string;
		/** The town's error of the pair. */
		townError?: string;
		/** An error of the group around a field that has one of its own. */
		groupError?: string;
		lineRows?: number;
		/** The hint as markup. */
		asSnippet?: boolean;
		required?: boolean;
		hint?: string;
	} = $props();
	provideAurora(untrack(() => (app === undefined ? {} : { keepHint: app })));
</script>

{#snippet markup()}<span>{hint}</span>{/snippet}

{#if kind === 'plain'}
	<FieldGroup label="Name" for="kh" hint={asSnippet ? markup : hint} {keepHint} {error} {lineRows}>
		{#snippet children({ describedBy, invalid })}
			<Input id="kh" {required} aria-describedby={describedBy} aria-invalid={invalid} />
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
	<FieldGroup label="Amount" for="kh" hint={asSnippet ? markup : hint} {keepHint} error={groupError}>
		<MoneyField id="kh" {error} />
	</FieldGroup>
{:else if kind === 'time'}
	<TimeField id="kh" aria-label="Time" {hint} {keepHint} {error} />
{:else if kind === 'mask-date'}
	<FieldGroup label="Date" for="kh" {hint} {keepHint} {lineRows} error={groupError}>
		{#snippet children({ describedBy, invalid })}
			<DateField id="kh" engine="mask" aria-describedby={describedBy} aria-invalid={invalid} />
		{/snippet}
	</FieldGroup>
{:else}
	<PostcodeCity
		idPrefix="kh"
		hints={{ postcode: hint, city: 'Without the district.' }}
		{keepHint}
		errors={{ postcode: error, city: townError }}
	/>
{/if}
