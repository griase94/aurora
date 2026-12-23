<script lang="ts">
	// Test harness (not exported from the kit): the IBAN step of a refund —
	// IbanField inside a FieldGroup and a charging button, as a product uses it.
	import { Button } from '../button/index.js';
	import { FieldGroup } from '../field-group/index.js';
	import type { SmartFieldState } from '../smart-field/index.js';
	import IbanField from './IbanField.svelte';
	import type { ResolveBank } from './bank-lookup.js';
	import { ibanCharge, type IbanParsed } from './iban.js';
	import type { TimingOptions } from '../smart-field/index.js';
	import type { VerifyPayee } from './IbanField.svelte';

	let {
		countryMode = 'ghost',
		countries,
		resolveBank,
		numericKeypad,
		holderName,
		verifyPayee,
		timing,
		initial = '',
		seededCheck
	}: {
		countryMode?: 'ghost' | 'prefill';
		countries?: readonly string[];
		resolveBank?: ResolveBank;
		numericKeypad?: boolean;
		holderName?: string;
		verifyPayee?: VerifyPayee;
		timing?: Partial<TimingOptions>;
		initial?: string;
		seededCheck?: boolean;
	} = $props();

	// svelte-ignore state_referenced_locally
	let value = $state(initial);
	let s = $state<SmartFieldState<IbanParsed> | null>(null);
	let posted = $state('');
	let form = $state<HTMLFormElement>();
</script>

<form
	bind:this={form}
	onsubmit={(e) => {
		e.preventDefault();
		posted = String(new FormData(form).get('iban') ?? '');
	}}
>
	<FieldGroup label="IBAN" for="iban" hint="Für die Erstattung deiner Auslage." required>
		{#snippet children({ describedBy, invalid })}
			<IbanField
				id="iban"
				bind:value
				{countryMode}
				{countries}
				{resolveBank}
				{numericKeypad}
				{holderName}
				{verifyPayee}
				{timing}
				{seededCheck}
				required
				{describedBy}
				{invalid}
				onstate={(x) => (s = x)}
			/>
		{/snippet}
	</FieldGroup>
	<Button type="submit" data-testid="go" chargeFor="iban">Weiter</Button>
	<button type="button" data-testid="elsewhere">anderswo</button>
	<button type="button" data-testid="restore" onclick={() => (value = initial)}>zurück auf den Stand</button>
</form>
<output data-testid="value">{value}</output>
<output data-testid="verdict">{s?.verdict ?? ''}</output>
<output data-testid="progress">{s?.progress ?? ''}</output>
<output data-testid="charge">{ibanCharge(s)}</output>
<output data-testid="bank">{s?.parsed?.bank?.name ?? ''}</output>
<output data-testid="posted">{posted}</output>
