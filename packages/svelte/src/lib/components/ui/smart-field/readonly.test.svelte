<script lang="ts">
	// Test harness (not exported from the kit): one read-only smart field of
	// each kind, with a value that would make it speak if it were editable
	// (a typo, a bank, a weekday, a PLZ whose Ort does not match).
	import { FieldGroup } from '../field-group/index.js';
	import { EmailField } from '../email-field/index.js';
	import { IbanField } from '../iban-field/index.js';
	import { MoneyField } from '../money-field/index.js';
	import SmartDateField from '../date-field/SmartDateField.svelte';
	import { PostcodeCity } from '../postcode-city/index.js';
	import { fixtureResolver } from '../postcode-city/postcode-fixture.js';
	import { demoResolveBank } from '../iban-field/demo-banks.js';

	let {
		kind,
		readonly = true
	}: { kind: 'email' | 'iban' | 'money' | 'date' | 'postcode'; readonly?: boolean } = $props();
</script>

<form onsubmit={(e) => e.preventDefault()}>
	{#if kind === 'postcode'}
		<PostcodeCity
			idPrefix="ro"
			postcode="80331"
			city="Hamburg"
			{readonly}
			resolvePostcode={fixtureResolver}
		/>
	{:else}
		<FieldGroup label="Wert" for="ro">
			{#snippet children({ describedBy, invalid })}
				{#if kind === 'email'}
					<EmailField id="ro" name="ro" value="julia.berger@gmial.com" pointer="fine" {readonly} {describedBy} {invalid} />
				{:else if kind === 'iban'}
					<IbanField id="ro" value="DE89370400440532013000" resolveBank={demoResolveBank(0)} {readonly} {describedBy} {invalid} />
				{:else if kind === 'money'}
					<MoneyField id="ro" cents={1250} {readonly} {describedBy} {invalid} />
				{:else}
					<SmartDateField id="ro" name="ro" label="Wert" value="2026-09-15" today="2026-09-30" {readonly} {describedBy} {invalid} />
				{/if}
			{/snippet}
		</FieldGroup>
	{/if}
	<button type="button" data-testid="elsewhere">anderswo</button>
</form>
