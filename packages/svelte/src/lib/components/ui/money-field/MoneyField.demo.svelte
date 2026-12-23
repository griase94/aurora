<script lang="ts">
	// Story demo (not exported from the kit): the MoneyField where a Verein
	// uses it — the Betrag of an Auslage with three receipts, a Buchung with
	// the hero skin, a unit price that does not calculate, an English page —
	// plus a states grid. Every switch is a prop, so each story is one line.
	import { Button } from '../button/index.js';
	import { FieldGroup } from '../field-group/index.js';
	import { Input } from '../input/index.js';
	import type { SmartFieldState } from '../smart-field/index.js';
	import MoneyField from './MoneyField.svelte';
	import type { MoneyParsed } from './money-mask.js';
	import SmartMoment from '../smart-field/SmartMoment.svelte';
	import { provideDemoLanguage } from '../_shared/demo-language.js';

	let {
		show = 'auslage',
		initial = null,
		touch = false,
		glyphs = 'typed',
		currencyPlace = 'hairline',
		density,
		refusal,
		fieldCharge
	}: {
		show?: 'auslage' | 'hero' | 'english' | 'plain' | 'states' | 'moments';
		/** Seed in cents. */
		initial?: number | null;
		/** Show the ＋ key as on a phone (the story canvas has a fine pointer). */
		touch?: boolean;
		glyphs?: 'typed' | 'math';
		currencyPlace?: 'hairline' | 'edge';
		density?: 'compact';
		refusal?: 'tint' | 'pop' | 'escalate';
		fieldCharge?: 'ring' | 'edge' | 'ring+edge' | 'none';
	} = $props();

	// German product copy, German pack, de-DE and EUR; the English story
	// provides the English pack and the `en` locale.
	provideDemoLanguage(() => (show === 'english' ? 'en' : 'de'));

	// svelte-ignore state_referenced_locally
	let betrag = $state<number | null>(initial);
	let typed = $state('');
	let s = $state<SmartFieldState<MoneyParsed> | null>(null);
	let submitted = $state('');
	let heroType = $state<'ausgabe' | 'einnahme' | 'spende'>('ausgabe');
	const accentVar = {
		ausgabe: 'var(--type-ausgabe)',
		einnahme: 'var(--einnahme-ink-aa)',
		spende: 'var(--type-spende)'
	} as const;
	const label = { ausgabe: 'Ausgabe', einnahme: 'Einnahme', spende: 'Spende' } as const;
</script>

<!-- German product copy: the demo provides the German pack (provideDemoLanguage)
     and marks lang="de"; the English story provides and marks English. -->
{#snippet mf(id: string, o: { cents?: number; size?: 'default' | 'hero'; role?: 'ausgabe' | 'einnahme' | 'spende'; error?: string; disabled?: boolean; readonly?: boolean; touch?: boolean; required?: boolean; edge?: boolean; label?: string } = {})}
	<FieldGroup label={o.label ?? 'Betrag'} for={id} hint={o.size === 'hero' ? 'Der Betrag vom Beleg.' : 'Mehrere Belege? Einfach mit + rechnen.'} required={o.required} error={o.error}>
		{#snippet children({ describedBy, invalid })}
			<MoneyField
				{id}
				cents={o.cents ?? null}
				size={o.size ?? 'default'}
				accent={o.role ? accentVar[o.role] : undefined}
				sign={o.role ? (o.role === 'ausgabe' ? 'minus' : 'plus') : 'none'}
				touch={o.touch || undefined}
				currencyPlace={o.edge ? 'edge' : 'hairline'}
				required={o.required}
				disabled={o.disabled}
				readonly={o.readonly}
				{describedBy}
				{invalid}
			/>
		{/snippet}
	</FieldGroup>
{/snippet}

<div
	class={['money-demo flex flex-col gap-4', show === 'states' || show === 'moments' ? 'max-w-5xl' : 'max-w-md']}
	lang={show === 'english' ? 'en' : 'de'}
	data-aurora-density={density}
>
	{#if show === 'auslage'}
		<form
			class="flex flex-col gap-3"
			onsubmit={(e) => {
				e.preventDefault();
				submitted = String(new FormData(e.currentTarget).get('betragCents') ?? '');
			}}
		>
			<FieldGroup label="Wofür?" for="demo-zweck" required>
				{#snippet children({ describedBy })}
					<Input id="demo-zweck" name="zweck" value="Getränke Sommerfest" aria-describedby={describedBy} />
				{/snippet}
			</FieldGroup>
			<FieldGroup
				label="Betrag"
				for="demo-betrag"
				hint="Mehrere Belege? Einfach mit + rechnen."
				required
			>
				{#snippet children({ describedBy, invalid })}
					<MoneyField
						id="demo-betrag"
						name="betragCents"
						bind:cents={betrag}
					bind:text={typed}
						{glyphs}
						{currencyPlace}
						touch={touch || undefined}
						{refusal}
						{fieldCharge}
						required
						{describedBy}
						{invalid}
						onstate={(x) => (s = x)}
						class="max-w-56"
					/>
				{/snippet}
			</FieldGroup>
			<Button type="submit" size="cta" class="w-full">Auslage einreichen</Button>
			<!-- The readout shows once there is something to read (empty, it was
			     „cents · text · posted" with nothing after the words). -->
			<p class="text-meta text-ink-500" hidden={!typed && !submitted}>
				Das Formular erhält: cents <output data-testid="demo-value">{betrag ?? ''}</output> · text
				<output data-testid="demo-text">{typed}</output> · posted
				<output data-testid="demo-submitted">{submitted}</output>
				{#if s?.parsed?.expression}· working <output data-testid="demo-expression">{s.parsed.expression}</output>{/if}
			</p>
		</form>
	{:else if show === 'hero'}
		<div class="flex gap-1.5" role="group" aria-label="Art">
			{#each ['ausgabe', 'einnahme', 'spende'] as const as t (t)}
				<Button
					size="sm"
					variant={heroType === t ? 'default' : 'outline'}
					aria-pressed={heroType === t}
					onclick={() => (heroType = t)}>{label[t]}</Button
				>
			{/each}
		</div>
		<FieldGroup label="Betrag" for="demo-hero" required>
			{#snippet children({ describedBy, invalid })}
				<MoneyField
					id="demo-hero"
					name="betragCents"
					bind:cents={betrag}
					bind:text={typed}
					size="hero"
					accent={accentVar[heroType]}
					sign={heroType === 'ausgabe' ? 'minus' : 'plus'}
					required
					{describedBy}
					{invalid}
				/>
			{/snippet}
		</FieldGroup>
	{:else if show === 'english'}
		<FieldGroup label="Amount" for="demo-en" hint="Several receipts? Add them with +." required>
			{#snippet children({ describedBy, invalid })}
				<MoneyField
					id="demo-en"
					name="amount"
					locale="en-GB"
					currency="GBP"
					bind:cents={betrag}
					bind:text={typed}
					required
					{describedBy}
					{invalid}
				/>
			{/snippet}
		</FieldGroup>
	{:else if show === 'plain'}
		<FieldGroup label="Preis pro Stück" for="demo-plain" hint="Ein Betrag, keine Rechnung.">
			{#snippet children({ describedBy, invalid })}
				<MoneyField
					id="demo-plain"
					bind:cents={betrag}
					bind:text={typed}
					calculate={false}
					{describedBy}
					{invalid}
					class="max-w-44"
				/>
			{/snippet}
		</FieldGroup>
	{:else if show === 'moments'}
		<!-- Stills: each field acts focused (or was left) and holds its moment. -->
		<div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-x-8 gap-y-6">
			<SmartMoment title="A live sum" how="Typed 12,50+3,20+8,90: the line says what it comes to." type="12,50+3,20+8,90">
				{@render mf('mm-live')}
			</SmartMoment>
			<SmartMoment title="Settled, the working one tap away" how="The same sum, then Tab." type="12,50+3,20+8,90" leave>
				{@render mf('mm-settled')}
			</SmartMoment>
			<SmartMoment title="Rounded to the cent" how="10 : 3, then Tab." type="10:3" leave>
				{@render mf('mm-rounded')}
			</SmartMoment>
			<SmartMoment title="An ambiguous paste asks" how="Pasted 1,234: a thousand or a euro?" paste="1,234">
				{@render mf('mm-ask')}
			</SmartMoment>
			<SmartMoment title="A look-alike letter asks" how="Pasted 1O,50: the O is read as a 0 only if you say so." paste="1O,50">
				{@render mf('mm-lookalike')}
			</SmartMoment>
			<SmartMoment title="A pasted list is summed" how="Pasted 12,50 / 3,20 / 8,90 EUR from a mail." paste="12,50 / 3,20 / 8,90 EUR">
				{@render mf('mm-list')}
			</SmartMoment>
			<SmartMoment title="A refused key, mid-pop" how="A letter after 12: it never goes in." type="12b">
				{@render mf('mm-refuse')}
			</SmartMoment>
			<SmartMoment title="Divided by zero, left" how="5 : 0, then Tab: red." type="5:0" leave>
				{@render mf('mm-zero-div')}
			</SmartMoment>
			<SmartMoment title="0,00 € on a required Betrag, left" how="0, then Tab." type="0" leave>
				{@render mf('mm-zero', { required: true })}
			</SmartMoment>
			<SmartMoment title="Touch: the ＋ key" how="A finger: the ＋ key adds the next receipt." type="12,50">
				{@render mf('mm-plus', { touch: true })}
			</SmartMoment>
			<SmartMoment title="Hero, a live sum" how="An Ausgabe: the sign steps back while you sum and the line carries it („= −15,70 €“), under the figure; the € stays at the figure's end." type="12,50+3,20">
				{@render mf('mm-hero-live', { size: 'hero', role: 'ausgabe' })}
			</SmartMoment>
			<SmartMoment title="Hero, divided by zero, left" how="The edge, the alert and the line go red; the figure keeps its role." type="5:0" leave>
				{@render mf('mm-hero-zero', { size: 'hero', role: 'ausgabe' })}
			</SmartMoment>
		</div>
	{:else}
		<div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-x-8 gap-y-6">
			<SmartMoment title="Empty" focused={false}>{@render mf('st-empty')}</SmartMoment>
			<SmartMoment title="Prefilled" focused={false}>{@render mf('st-filled', { cents: 2460 })}</SmartMoment>
			<SmartMoment title="A large amount" focused={false}>{@render mf('st-big', { cents: 123456789 })}</SmartMoment>
			<SmartMoment title="Rejected by the server" focused={false}>
				{@render mf('st-error', { cents: 2460, error: 'Der Betrag passt nicht zum Beleg.' })}
			</SmartMoment>
			<SmartMoment title="Disabled" focused={false}>{@render mf('st-disabled', { cents: 1250, disabled: true })}</SmartMoment>
			<SmartMoment title="Read-only" focused={false}>{@render mf('st-readonly', { cents: 1250, readonly: true })}</SmartMoment>
			<SmartMoment title="€ at the edge" focused={false}>{@render mf('st-edge', { cents: 2460, edge: true })}</SmartMoment>
			<SmartMoment title="Hero · Ausgabe" focused={false}>{@render mf('st-hero', { cents: 2460, size: 'hero', role: 'ausgabe' })}</SmartMoment>
			<SmartMoment title="Hero · Einnahme" focused={false}>{@render mf('st-hero-ein', { cents: 2460, size: 'hero', role: 'einnahme' })}</SmartMoment>
			<SmartMoment title="Hero · Spende" focused={false}>{@render mf('st-hero-sp', { cents: 25000, size: 'hero', role: 'spende' })}</SmartMoment>
			<SmartMoment title="Hero · disabled" focused={false}>
				{@render mf('st-hero-dis', { cents: 2460, size: 'hero', role: 'ausgabe', disabled: true })}
			</SmartMoment>
			<SmartMoment title="Hero · read-only" focused={false}>
				{@render mf('st-hero-ro', { cents: 2460, size: 'hero', role: 'ausgabe', readonly: true })}
			</SmartMoment>
			<SmartMoment title="Hero · rejected by the server" focused={false}>
				{@render mf('st-hero-err', { cents: 2460, size: 'hero', role: 'ausgabe', error: 'Der Betrag passt nicht zum Beleg.' })}
			</SmartMoment>
		</div>
	{/if}
</div>

