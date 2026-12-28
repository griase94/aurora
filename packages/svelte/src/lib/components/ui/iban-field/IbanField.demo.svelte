<script lang="ts">
	// Story demo (not exported from the kit): the IBAN step of an Auslage
	// refund — IbanField in a FieldGroup with the step's charging button, as a
	// product uses it — and a grid of the field's states. Every IbanField
	// switch is a prop, so each story is one line.
	import { Button } from '../button/index.js';
	import { FieldGroup } from '../field-group/index.js';
	import IbanField from './IbanField.svelte';
	import { DEMO_IBANS, demoResolveBank } from './demo-banks.js';
	import { SEPA_COUNTRIES } from './iban.js';
	import { loadIbanRegistry } from './iban.js';
	import SmartMoment from '../smart-field/SmartMoment.svelte';
	import { provideDemoLanguage } from '../_shared/demo-language.js';

	// A bank that never answers: the spinner holds still for the page.
	const slowBank = demoResolveBank(1_000_000_000);

	let {
		show = 'step',
		countryMode = 'ghost',
		sepa = true,
		numericKeypad = true,
		initial = '',
		lang = 'de',
		density,
		size = 'default',
		narrow = false,
		problemAtRest = true,
		tightGroups = false,
		bankDelay = 240,
		payee
	}: {
		show?: 'step' | 'states' | 'moments';
		countryMode?: 'ghost' | 'prefill';
		/** Product policy: only SEPA countries (the reference app pays by SEPA transfer). */
		sepa?: boolean;
		numericKeypad?: boolean;
		initial?: string;
		lang?: 'de' | 'en';
		density?: 'compact';
		size?: 'default' | 'hero';
		/** 320 px column: the overflow path (check at the edge, the input scrolls). */
		narrow?: boolean;
		problemAtRest?: boolean;
		tightGroups?: boolean;
		bankDelay?: number;
		/** Verification of Payee (reserved): a mocked answer for the holder „Marlene Haber“. */
		payee?: 'match' | 'close' | 'no-match';
	} = $props();

	// The demo's product copy is German unless `lang` says English: the
	// fields speak the same language (the kit reads no `lang` attribute).
	provideDemoLanguage(() => lang);

	const verifyPayee = $derived(
		payee
			? async () => ({ result: payee, ...(payee === 'close' ? { suggestedName: 'Marlene Haberl' } : {}) })
			: undefined
	);

	// svelte-ignore state_referenced_locally
	const resolveBank = demoResolveBank(bankDelay);
	const countries = $derived(sepa ? SEPA_COUNTRIES : undefined);
	// The SEPA sentence is product copy (core's default is domain-free).
	const messages = $derived(
		sepa
			? {
					countryNotAllowed: (cc: string) =>
						lang === 'en'
							? `SEPA IBANs only: ${cc} doesn't work here, sorry.`
							: `Nur SEPA-IBANs – ${cc} geht hier leider nicht.`
				}
			: undefined
	);

	// svelte-ignore state_referenced_locally
	let iban = $state(initial);
	let sent = $state('');
	const t = $derived(
		lang === 'en'
			? { label: 'IBAN', hint: 'Where we send your refund.', go: 'Continue', head: 'Where should the money go?' }
			: {
					label: 'IBAN',
					hint: 'Dahin überweisen wir deine Auslage.',
					go: 'Weiter',
					head: 'Wohin dürfen wir überweisen?'
				}
	);
</script>

<!-- German product copy: the demo provides the German pack (see
     provideDemoLanguage), and `lang` marks the language for screen readers. -->
{#snippet ib(id: string, o: { value?: string; size?: 'default' | 'hero'; error?: string; disabled?: boolean; readonly?: boolean; countryMode?: 'ghost' | 'prefill'; slow?: boolean; label?: string; restFit?: 'fit' | 'fade' } = {})}
	<FieldGroup label={o.label ?? 'IBAN'} for={id} hint="Dahin überweisen wir deine Auslage." error={o.error}>
		{#snippet children({ describedBy, invalid })}
			<IbanField
				{id}
				name={id}
				value={o.value}
				size={o.size ?? 'default'}
				countryMode={o.countryMode ?? 'ghost'}
				countries={SEPA_COUNTRIES}
				resolveBank={o.slow ? slowBank : resolveBank}
				{messages}
				disabled={o.disabled}
				readonly={o.readonly}
				restFit={o.restFit}
				{describedBy}
				{invalid}
			/>
		{/snippet}
	</FieldGroup>
{/snippet}

<div
	class={['flex flex-col gap-3', narrow ? 'max-w-[320px]' : show === 'step' ? 'max-w-md' : 'max-w-5xl'].join(' ')}
	{lang}
	data-aurora-density={density}
>
	{#if show === 'step'}
		<form
			class="form-rows flex flex-col"
			onsubmit={(e) => {
				e.preventDefault();
				sent = String(new FormData(e.currentTarget).get('iban') ?? '');
			}}
		>
			<p class="text-body font-semibold text-ink-900">{t.head}</p>
			<FieldGroup label={t.label} for="demo-iban" hint={t.hint} required>
				{#snippet children({ describedBy, invalid })}
					<IbanField
						id="demo-iban"
						bind:value={iban}
						{countryMode}
						{countries}
						{resolveBank}
						{numericKeypad}
						{messages}
						{size}
						{tightGroups}
						{verifyPayee}
						holderName={payee ? 'Marlene Haber' : undefined}
						timing={{ problemAtRest }}
						required
						enterkeyhint="next"
						lineRows={2}
						{describedBy}
						{invalid}
					/>
				{/snippet}
			</FieldGroup>
			<Button type="submit" size="cta" class="w-full" chargeFor="demo-iban">{t.go}</Button>
			<output data-testid="demo-sent" class="text-meta text-ink-500 tabular-nums">{sent}</output>
		</form>
	{:else if show === 'moments'}
		<!-- Stills: each field acts focused (or was left) and holds its moment. -->
		<div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,22rem),1fr))] gap-x-8 gap-y-6">
			<SmartMoment ready={loadIbanRegistry} title="Empty, focused: the places to come" how="The structure of a DE IBAN, one dot per place.">
				{@render ib('ib-m-ghost')}
			</SmartMoment>
			<SmartMoment ready={loadIbanRegistry} title="Typing: ring and countdown" how="Typed DE89 3704 0044." type="DE8937040044">
				{@render ib('ib-m-ring')}
			</SmartMoment>
			<SmartMoment ready={loadIbanRegistry} title="The bank recognised while typing" how="The bank code is whole: its name comes before the rest." type="DE2070150000001" frozen={false}>
				{@render ib('ib-m-bank')}
			</SmartMoment>
			<SmartMoment ready={loadIbanRegistry} title="Waiting for the bank" how="The spinner after 300 ms; nothing is confirmed yet." type="DE20701500000012345678">
				{@render ib('ib-m-spin', { slow: true })}
			</SmartMoment>
			<SmartMoment ready={loadIbanRegistry} title="Complete: the bank and the check" how="A valid IBAN of a known bank." type="DE20701500000012345678" frozen={false}>
				{@render ib('ib-m-check')}
			</SmartMoment>
			<SmartMoment ready={loadIbanRegistry} title="A refused letter" how="A letter in the German account part pops away; the line names the rule. The still holds the pop mid-frame, so the letter rides high." type="DE89a">
				{@render ib('ib-m-refuse')}
			</SmartMoment>
			<SmartMoment ready={loadIbanRegistry} title="Outside SEPA, said at once" how="TR: a final verdict needs no pause." type="TR33">
				{@render ib('ib-m-sepa')}
			</SmartMoment>
			<SmartMoment ready={loadIbanRegistry} title="Checksum fails: where to look" how="Two bank-code digits swapped, a pause: the groups are underlined." type={DEMO_IBANS.swappedBankCode} frozen={false}>
				{@render ib('ib-m-where')}
			</SmartMoment>
			<SmartMoment ready={loadIbanRegistry} title="Left too early" how="Typed DE89 3704 0044, then Tab: red." type="DE8937040044" leave>
				{@render ib('ib-m-leave')}
			</SmartMoment>
			<SmartMoment ready={loadIbanRegistry} title="Touch: the ABC key" how="A finger and an empty field: the key opens the letters for a country.">
				<div data-iban-touch>{@render ib('ib-m-touch')}</div>
			</SmartMoment>
			<SmartMoment ready={loadIbanRegistry} title="Hero, typing" how="size=&quot;hero&quot;: the whole IBAN at the widest size that fits." type="DE89370400440532">
				{@render ib('ib-m-hero', { size: 'hero' })}
			</SmartMoment>
		</div>
	{:else}
		<div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,22rem),1fr))] gap-x-8 gap-y-6">
			<SmartMoment title="Empty" how="Germany assumed: a ghost, never a value." focused={false}>
				{@render ib('iban-s1')}
			</SmartMoment>
			<SmartMoment title="DE prefilled, focused" how="The country is a value here: it is posted only once more follows." type="">
				{@render ib('iban-s2', { countryMode: 'prefill' })}
			</SmartMoment>
			<SmartMoment title="Valid, bank known" focused={false}>
				{@render ib('iban-s4', { value: DEMO_IBANS.sparkasse })}
			</SmartMoment>
			<SmartMoment title="Valid, bank not in the data" how="A question, never a block." focused={false}>
				{@render ib('iban-s3', { value: DEMO_IBANS.unknownBank })}
			</SmartMoment>
			<SmartMoment title="Checksum fails, bank known" focused={false}>
				{@render ib('iban-s5', { value: DEMO_IBANS.wrongDigit })}
			</SmartMoment>
			<SmartMoment title="Checksum fails, bank unknown" how="The groups to check are underlined in the problem's own colour." focused={false}>
				{@render ib('iban-s11', { value: DEMO_IBANS.swappedBankCode })}
			</SmartMoment>
			<SmartMoment title="Prefilled, incomplete" how="Never touched: it waits for leave or a submit." focused={false}>
				{@render ib('iban-s12', { value: 'DE2070150000001234' })}
			</SmartMoment>
			<SmartMoment title="Rejected by the server" focused={false}>
				{@render ib('iban-s7', { value: DEMO_IBANS.gls, error: 'Dieses Konto nimmt keine Überweisungen an.' })}
			</SmartMoment>
			<SmartMoment title="Disabled" focused={false}>
				{@render ib('iban-s8', { value: DEMO_IBANS.commerzbank, disabled: true })}
			</SmartMoment>
			<SmartMoment title="Read-only" how="No verdict; the bank is information." focused={false}>
				{@render ib('iban-s13', { value: DEMO_IBANS.commerzbank, readonly: true })}
			</SmartMoment>
			<SmartMoment title="Long (MT, 31 places)" how="At rest it steps down, never under 13 px: whole in an input of 283 px or more (a 375 phone form), its tail fades in a narrower one (360 and below)." focused={false}>
				{@render ib('iban-s9', { value: DEMO_IBANS.malta })}
			</SmartMoment>
			<SmartMoment title="Hero" how="size=&quot;hero&quot;: one value, the whole IBAN." focused={false}>
				{@render ib('iban-s10', { value: DEMO_IBANS.commerzbank, size: 'hero' })}
			</SmartMoment>
		</div>
	{/if}
</div>
