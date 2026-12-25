<script lang="ts">
	// Test harness (not exported from the kit): every field that checks what it is
	// given, in one form, with what the page holds of each.
	import { provideAurora } from '../_shared/aurora-context.js';
	import { DateField } from '../date-field/index.js';
	import { EmailField } from '../email-field/index.js';
	import { Fieldset } from '../fieldset/index.js';
	import { FieldGroup } from '../field-group/index.js';
	import { AmountField } from '../hero-field/index.js';
	import { IbanField } from '../iban-field/index.js';
	import { MoneyField } from '../money-field/index.js';
	import { PostcodeCity, type ResolvePostcode } from '../postcode-city/index.js';

	let {
		start = {},
		disabled = false,
		required = false,
		inDisabledGroup = false,
		closes = false,
		resolvePostcode,
		onreset
	}: {
		start?: Partial<Record<'money' | 'amount' | 'day' | 'mask' | 'email' | 'iban' | 'plz' | 'ort', string>>;
		disabled?: boolean;
		required?: boolean;
		/** All fields in a `Fieldset` that is disabled, none of them by itself. */
		inDisabledGroup?: boolean;
		/** The form goes away in its own reset listener, as a dialog that closes does. */
		closes?: boolean;
		resolvePostcode?: ResolvePostcode;
		/** A caller's own reset listener; what it returns goes into the money field. */
		onreset?: () => number | null;
	} = $props();

	provideAurora(() => ({ locale: 'de-DE', currency: 'EUR', today: () => '2026-09-30' }));

	// svelte-ignore state_referenced_locally
	let cents = $state<number | null>(start.money ? Number(start.money) : null);
	// svelte-ignore state_referenced_locally
	let day = $state(start.day ?? '');
	// svelte-ignore state_referenced_locally
	let mask = $state(start.mask ?? '');
	// svelte-ignore state_referenced_locally
	let email = $state(start.email ?? '');
	// svelte-ignore state_referenced_locally
	let iban = $state(start.iban ?? '');
	// svelte-ignore state_referenced_locally
	let plz = $state(start.plz ?? '');
	// svelte-ignore state_referenced_locally
	let ort = $state(start.ort ?? '');
	let open = $state(true);
</script>

{#snippet fields()}
	<FieldGroup label="Betrag" for="money">
		<MoneyField id="money" name="money" bind:cents {disabled} {required} />
	</FieldGroup>
	<FieldGroup label="Summe" for="amount">
		<AmountField id="amount" name="amount" size="field" value={start.amount ?? ''} {disabled} />
	</FieldGroup>
	<FieldGroup label="Tag" for="day">
		<DateField id="day" name="day" bind:value={day} {disabled} />
	</FieldGroup>
	<FieldGroup label="Frist" for="mask">
		<DateField id="mask" name="mask" engine="mask" bind:value={mask} {disabled} />
	</FieldGroup>
	<FieldGroup label="E-Mail" for="email">
		<EmailField id="email" name="email" bind:value={email} {disabled} />
	</FieldGroup>
	<FieldGroup label="IBAN" for="iban">
		<IbanField id="iban" name="iban" bind:value={iban} {disabled} />
	</FieldGroup>
	<PostcodeCity idPrefix="home" postcodeName="plz" cityName="ort" bind:postcode={plz} bind:city={ort} {resolvePostcode} {disabled} />
{/snippet}

{#if open}
	<form
		data-testid="form"
		onsubmit={(e) => e.preventDefault()}
		onreset={() => {
			if (onreset) cents = onreset();
			if (closes) open = false;
		}}
	>
		{#if inDisabledGroup}
			<Fieldset.Root disabled>
				<Fieldset.Legend>Angaben</Fieldset.Legend>
				{@render fields()}
			</Fieldset.Root>
		{:else}
			{@render fields()}
		{/if}
		<button type="submit">Speichern</button>
	</form>
{/if}
<output data-testid="held">{JSON.stringify({ money: cents, day, mask, email, iban, plz, ort })}</output>
