<script lang="ts">
	// Story demo (not exported from the kit): the smart date in the forms it
	// lives in. `beleg` is an Auslage (the date looks back, quick chips, a
	// charging Weiter), `frist` a Zahlungsfrist (it looks forward), `hero` the
	// entry-modal skin beside an amount, `english` the same Beleg under
	// lang="en", `states` every resting state side by side, `moments` the
	// engine's own states as stills (the Handbuch never runs a play), `pair`
	// the paired date in half a phone column. `echo` and `keyboard` switch
	// the two open alternatives.
	import { Button } from '../button/index.js';
	import { FieldGroup } from '../field-group/index.js';
	import { Input } from '../input/index.js';
	import { AmountField, HeroPair } from '../hero-field/index.js';
	import SmartMoment from '../smart-field/SmartMoment.svelte';
	import type { FieldCharge, RefusalMode } from '../smart-field/index.js';
	import { useAurora } from '../_shared/aurora-context.js';
	import { provideDemoLanguage } from '../_shared/demo-language.js';
	import SmartDateField from './SmartDateField.svelte';

	let {
		show = 'beleg',
		echo = 'line',
		keyboard = 'numeric',
		fieldCharge,
		refusal,
		initial = ''
	}: {
		show?: 'beleg' | 'frist' | 'hero' | 'english' | 'states' | 'moments';
		echo?: 'line' | 'field' | 'leave';
		keyboard?: 'numeric' | 'text' | 'switch';
		fieldCharge?: FieldCharge;
		refusal?: RefusalMode;
		initial?: string;
	} = $props();

	// German product copy speaks the German pack; the English Beleg the
	// English one (the kit reads no `lang` attribute).
	provideDemoLanguage(() => (show === 'english' ? 'en' : 'de'));
	const today = useAurora().today();
	/** The stills count from a fixed Wednesday, so their sentences never drift. */
	const STILL_TODAY = '2026-10-14';
	/** One step of the arrow keys, the way a keyboard sends it. */
	const press = (key: string) => (root: HTMLElement) => {
		root
			.querySelector<HTMLInputElement>('[data-slot="smart-input"]')
			?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
	};
	let sent = $state('');

	function submit(e: SubmitEvent & { currentTarget: HTMLFormElement }) {
		e.preventDefault();
		sent = String(new FormData(e.currentTarget).get('datum') ?? '');
	}
</script>

{#snippet belegForm(lang: 'de' | 'en')}
	<form class="form-rows flex w-full max-w-[420px] flex-col" onsubmit={submit} {lang}>
		<FieldGroup
			label={lang === 'en' ? 'Receipt date' : 'Belegdatum'}
			for="sd-beleg"
			hint={lang === 'en' ? 'The date on the receipt.' : 'Das Datum auf dem Kassenzettel.'}
			required
		>
			{#snippet children({ describedBy, invalid })}
				<SmartDateField {today}
					id="sd-beleg"
					name="datum"
					label={lang === 'en' ? 'Receipt date' : 'Belegdatum'}
					max={today}
					maxError={lang === 'en' ? 'Today at the latest.' : undefined}
					quick={['today', 'yesterday']}
					required
					value={initial}
					{echo}
					{keyboard}
					{fieldCharge}
					{refusal}
					{describedBy}
					{invalid}
				/>
			{/snippet}
		</FieldGroup>
		<FieldGroup label={lang === 'en' ? 'What for?' : 'Wofür?'} for="sd-zweck">
			{#snippet children({ describedBy })}
				<Input id="sd-zweck" aria-describedby={describedBy} placeholder="Kreide fürs Training" />
			{/snippet}
		</FieldGroup>
		<Button type="submit" size="cta" chargeFor="sd-beleg">{lang === 'en' ? 'Continue' : 'Weiter'}</Button>
		<output class="text-meta text-ink-500" data-testid="sd-sent">{sent ? `POST datum=${sent}` : ''}</output>
	</form>
{/snippet}

{#snippet beleg(id: string, o: { value?: string; variant?: 'compact' | 'hero'; size?: 'field' | 'pair'; quick?: boolean } = {})}
	<FieldGroup label="Belegdatum" for={id} hint="Das Datum auf dem Kassenzettel.">
		{#snippet children({ describedBy, invalid })}
			<SmartDateField
				{id}
				name="datum"
				label="Belegdatum"
				today={STILL_TODAY}
				max={STILL_TODAY}
				value={o.value ?? ''}
				variant={o.variant}
				size={o.size}
				quick={o.quick ? ['today', 'yesterday'] : undefined}
				{describedBy}
				{invalid}
			/>
		{/snippet}
	</FieldGroup>
{/snippet}

{#if show === 'moments'}
	<!-- Stills: each field acts focused (or was left) and holds its moment.
	     „Today" is Wednesday 14.10.2026 in every still. -->
	<div lang="de" class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,19rem),1fr))] gap-x-8 gap-y-6">
		<SmartMoment title="A word finishes itself" how="Typed gest: → or End takes “ern”." type="gest">
			{@render beleg('sdm-ghost')}
		</SmartMoment>
		<SmartMoment title="The year arrives" how="Typed 15.3.: the year a Beleg looks back to." type="15.3.">
			{@render beleg('sdm-year')}
		</SmartMoment>
		<SmartMoment title="A word, understood" how="Typed gestern and a pause: the check, the line names the day." type="gestern" frozen={false}>
			{@render beleg('sdm-word')}
		</SmartMoment>
		<SmartMoment title="Complete: the check" how="Typed 12.10.2026 and paused." type="12.10.2026" frozen={false}>
			{@render beleg('sdm-check')}
		</SmartMoment>
		<SmartMoment title="Only a day" how="Typed 15 and left: a question, never a guess." type="15" leave frozen={false}>
			{@render beleg('sdm-day')}
		</SmartMoment>
		<SmartMoment title="A weekday that contradicts" how="Typed Fr 01.10.2026; the 1st is a Thursday." type="Fr 01.10.2026" frozen={false}>
			{@render beleg('sdm-weekday')}
		</SmartMoment>
		<SmartMoment title="Far in the past: the quiet ?" how="Typed 12.03.2024 and paused." type="12.03.2024" frozen={false}>
			{@render beleg('sdm-far')}
		</SmartMoment>
		<SmartMoment title="A day that cannot be" how="Typed 35 and paused." type="35" frozen={false}>
			{@render beleg('sdm-day35')}
		</SmartMoment>
		<SmartMoment title="Not understood, on leave" how="Typed morgen früh and left." type="morgen früh" leave frozen={false}>
			{@render beleg('sdm-blub')}
		</SmartMoment>
		<SmartMoment title="In the future, on leave" how="Typed morgen and left; a Beleg ends today." type="morgen" leave frozen={false}>
			{@render beleg('sdm-future')}
		</SmartMoment>
		<SmartMoment title="The wall" how="Today, then ↑: the step stops at max and says so." then={press('ArrowUp')}>
			{@render beleg('sdm-wall', { value: STILL_TODAY })}
		</SmartMoment>
		<SmartMoment title="Quick chips under the line" how="At rest: Heute and Gestern, the phone's way to words." focused={false}>
			{@render beleg('sdm-quick', { quick: true })}
		</SmartMoment>
		<SmartMoment title="The figure, a word typed" how="variant=hero: typed gestern and a pause." type="gestern" frozen={false}>
			{@render beleg('sdm-hero', { variant: 'hero' })}
		</SmartMoment>
		<SmartMoment title="Paired, half a phone column" how="size=pair at 152 px: the status rides on the calendar." type="27.09.2026" frozen={false}>
			<div style:width="152px">{@render beleg('sdm-pair', { size: 'pair' })}</div>
		</SmartMoment>
	</div>
{:else if show === 'beleg'}
	{@render belegForm('de')}
{:else if show === 'english'}
	{@render belegForm('en')}
{:else if show === 'frist'}
	<form class="form-rows flex w-full max-w-[420px] flex-col" onsubmit={submit} lang="de">
		<FieldGroup label="Zahlungsfrist" for="sd-frist" hint="Bis wann soll die Rechnung bezahlt sein?">
			{#snippet children({ describedBy, invalid })}
				<SmartDateField {today}
					id="sd-frist"
					name="datum"
					label="Zahlungsfrist"
					min={today}
					value={initial}
					{echo}
					{describedBy}
					{invalid}
				/>
			{/snippet}
		</FieldGroup>
		<Button type="submit" size="cta" chargeFor="sd-frist">Rechnung anlegen</Button>
		<output class="text-meta text-ink-500" data-testid="sd-sent">{sent ? `POST datum=${sent}` : ''}</output>
	</form>
{:else if show === 'hero'}
	<form class="form-rows flex w-full max-w-[520px] flex-col" onsubmit={submit} lang="de">
		<!-- The Betrag first, as in the entry modal: the real AmountField hero
		     beside the date's figure anatomy. -->
		<HeroPair>
			<FieldGroup label="Betrag" for="sd-betrag">
				{#snippet children({ describedBy })}
					<AmountField id="sd-betrag" name="betrag" value="42,80" direction="out" sign="minus" aria-describedby={describedBy} />
				{/snippet}
			</FieldGroup>
			<FieldGroup label="Wann?" for="sd-hero">
				{#snippet children({ describedBy, invalid })}
					<SmartDateField {today}
						id="sd-hero"
						name="datum"
						label="Wann?"
						variant="hero"
						max={today}
						quick={['today', 'yesterday']}
						value={initial}
						{describedBy}
						{invalid}
					/>
				{/snippet}
			</FieldGroup>
		</HeroPair>
		<Button type="submit" size="cta" chargeFor="sd-hero">Ausgabe buchen</Button>
	</form>
{:else}
	<div class="grid w-full max-w-[760px] gap-x-6 gap-y-2 sm:grid-cols-2" lang="de">
		<FieldGroup label="Leer" for="st-empty" hint="Ziffern oder ein Wort wie ‚gestern‘.">
			{#snippet children({ describedBy, invalid })}
				<SmartDateField {today} id="st-empty" label="Leer" max={today} {describedBy} {invalid} />
			{/snippet}
		</FieldGroup>
		<FieldGroup label="Vorbelegt" for="st-prefill" hint="Das Datum auf dem Kassenzettel.">
			{#snippet children({ describedBy, invalid })}
				<SmartDateField {today} id="st-prefill" label="Vorbelegt" value="2026-09-28" {describedBy} {invalid} />
			{/snippet}
		</FieldGroup>
		<FieldGroup label="Mit Schnellwahl" for="st-quick">
			{#snippet children({ describedBy, invalid })}
				<SmartDateField {today} id="st-quick" label="Mit Schnellwahl" quick={['today', 'yesterday']} max={today} {describedBy} {invalid} />
			{/snippet}
		</FieldGroup>
		<FieldGroup label="Vom Server abgelehnt" for="st-error" error="Das Jahr 2025 ist schon festgeschrieben.">
			{#snippet children({ describedBy, invalid })}
				<SmartDateField {today} id="st-error" label="Vom Server abgelehnt" value="2025-12-30" {describedBy} {invalid} />
			{/snippet}
		</FieldGroup>
		<FieldGroup label="Gesperrt" for="st-disabled">
			{#snippet children({ describedBy, invalid })}
				<SmartDateField {today} id="st-disabled" label="Gesperrt" value="2026-09-28" disabled {describedBy} {invalid} />
			{/snippet}
		</FieldGroup>
		<FieldGroup label="Werkzeugleiste (row)" for="st-row">
			{#snippet children({ describedBy, invalid })}
				<SmartDateField {today} id="st-row" label="Werkzeugleiste" size="row" {describedBy} {invalid} />
			{/snippet}
		</FieldGroup>
	</div>
{/if}
