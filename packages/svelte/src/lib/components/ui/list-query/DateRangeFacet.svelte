<script lang="ts">
	/**
	 * DateRangeFacet: a period, by preset or by its two ends.
	 *
	 * The presets ("This month", "Last month", "This quarter", "Last 30
	 * days", the year) are one single-select chip row; they resolve
	 * against the page's Buchungsjahr and today, both passed in, never read from
	 * the clock. Von and Bis are the kit's DateField (typed `31.10.2026` or
	 * picked), so a range typed by hand speaks the same date grammar as every
	 * form. Either end may stay open („ab 01.10.2026“).
	 *
	 * A Bis before its Von is refused with a sentence and the invalid
	 * treatment, and is not applied: the list keeps the last valid range.
	 * A preset, a month or a typed range all clear through FacetBody's one
	 * footer („Eingereicht zurücksetzen“).
	 */
	import FilterChips from '../FilterChips.svelte';
	import { DateField } from '../date-field/index.js';
	import { FieldGroup, formRhythmAttrs } from '../field-group/index.js';
	import { presetFor, resolveDatePresets } from './date-presets.js';
	import type { FacetBodyProps } from './facet-body.js';
	import { monthNames } from '../../../engines/date/locale.js';
	import { useAurora, useMessages } from '../_shared/aurora-context.js';
	import { listMessages } from './messages.js';

	let { facet, value, onChange, ctx = {}, idPrefix, messages: ownMessages }: FacetBodyProps = $props();
	const aurora = useAurora();
	const t = useMessages(listMessages, () => ownMessages);

	const presets = $derived(
		resolveDatePresets(facet.kind === 'date-range' ? facet.presets : undefined, ctx, t.datePresets)
	);
	const committed = $derived(value?.kind === 'date-range' ? value : undefined);

	// The two fields hold their own draft, so a refused end stays visible.
	let von = $state('');
	let bis = $state('');
	let seen = '';
	$effect.pre(() => {
		const key = `${committed?.von ?? ''}|${committed?.bis ?? ''}`;
		if (key === seen) return;
		seen = key;
		von = committed?.von ?? '';
		bis = committed?.bis ?? '';
	});

	const reversed = $derived(von !== '' && bis !== '' && bis < von);
	/** The preset the committed range equals, if any; a hand-typed range lights none. */
	const activePreset = $derived(
		committed ? (presetFor(presets, committed.von, committed.bis) ?? '') : ''
	);

	function apply(nextVon: string, nextBis: string) {
		von = nextVon;
		bis = nextBis;
		if (nextVon && nextBis && nextBis < nextVon) return;
		seen = `${nextVon}|${nextBis}`;
		onChange(
			nextVon || nextBis
				? { kind: 'date-range', von: nextVon || undefined, bis: nextBis || undefined }
				: null
		);
	}

	function pickPreset(id: string) {
		const p = presets.find((x) => x.id === id);
		if (p) apply(p.von, p.bis);
		else apply('', '');
	}

	/** The month chips, short and standalone in the app's locale (de-DE: Jan, Feb, Mär ... Dez). */
	const MONTHS = $derived(monthNames(aurora.locale, 'short'));
	const showMonths = $derived(facet.kind === 'date-range' && facet.months === true && ctx.scopeYear !== undefined);
	function monthRange(m: number): { von: string; bis: string } {
		const y = ctx.scopeYear!;
		const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
		const mm = String(m).padStart(2, '0');
		return { von: `${y}-${mm}-01`, bis: `${y}-${mm}-${String(last).padStart(2, '0')}` };
	}
	const activeMonth = $derived.by(() => {
		if (!showMonths || !committed?.von || !committed.bis) return [];
		for (let m = 1; m <= 12; m++) {
			const r = monthRange(m);
			if (r.von === committed.von && r.bis === committed.bis) return [String(m)];
		}
		return [];
	});

	const yearSpan = $derived<[number, number] | undefined>(
		ctx.scopeYear !== undefined ? [ctx.scopeYear - 10, ctx.scopeYear + 1] : undefined
	);
</script>

<div class="@container flex min-w-0 flex-col gap-4" data-slot="date-range-facet">
	{#if presets.length > 0}
		<!-- Toggles, not a radiogroup: with no range set, no chip is on (a
		     „Beliebig“ chip would be a pink „nothing“ on every open facet). A
		     second press clears the range. -->
		<FilterChips
			mode="multiple"
			options={presets.map((p) => ({ value: p.id, label: p.label }))}
			value={activePreset ? [activePreset] : []}
			onValueChange={(next) => {
				const id = next.find((x) => x !== activePreset);
				if (id) pickPreset(id);
				else apply('', '');
			}}
			ariaLabel={t.pickPeriod(facet.label)}
			showReset={false}
			testIdPrefix="{idPrefix}-preset"
		/>
	{/if}
	{#if showMonths}
		<FilterChips
			mode="multiple"
			layout="grid"
			columns={4}
			options={MONTHS.map((label, i) => ({ value: String(i + 1), label }))}
			value={activeMonth}
			onValueChange={(v) => {
				// One month at a time: the newest press wins, a second press clears.
				const m = v.find((x) => !activeMonth.includes(x));
				if (m) {
					const r = monthRange(Number(m));
					apply(r.von, r.bis);
				} else apply('', '');
			}}
			ariaLabel={t.monthsOf({ facet: facet.label, year: ctx.scopeYear! })}
			showReset={false}
			testIdPrefix="{idPrefix}-month"
		/>
	{/if}
	<!-- GAP: G-002 (in a popover host the DateField's calendar floats over the facet popover) -->
	<!-- One pair rule for every Von/Bis (here and in
	     MoneyRangeFacet): side by side from 18rem of body, stacked below.
	     A date and its calendar button need about 140px; at 22rem the dates
	     stacked while the amounts under them sat two-up.
	     `form-rows` at the tight rhythm: a DateField alone keeps a chip row
	     free under itself, in a tight form a row opens when a field speaks. -->
	<div class="min-w-0">
	<div class="form-rows grid min-w-0 gap-3 @[18rem]:grid-cols-2" {...formRhythmAttrs('tight')} data-slot="range-pair">
		<FieldGroup label={t.from} for="{idPrefix}-von">
			{#snippet children({ describedBy })}
				<DateField
					id="{idPrefix}-von"
					name="{idPrefix}-von"
					value={von}
					label={t.fromOf(facet.label)}
					years={yearSpan}
					aria-describedby={describedBy}
					onchange={(iso) => apply(iso, bis)}
				/>
			{/snippet}
		</FieldGroup>
		<FieldGroup label={t.to} for="{idPrefix}-bis">
			{#snippet children({ describedBy })}
				<DateField
					id="{idPrefix}-bis"
					name="{idPrefix}-bis"
					value={bis}
					label={t.toOf(facet.label)}
					years={yearSpan}
					aria-invalid={reversed ? true : undefined}
					aria-describedby={[describedBy, reversed && `${idPrefix}-bis-error`].filter(Boolean).join(' ') || undefined}
					onchange={(iso) => apply(von, iso)}
				/>
			{/snippet}
		</FieldGroup>
	</div>
	<!-- Under both columns, as MoneyRangeFacet's: a region that is always
	     there, so the sentence is announced as it appears. -->
	<div aria-live="polite" class="min-w-0 not-empty:mt-3">{#if reversed}<p
				id="{idPrefix}-bis-error"
				data-slot="field-error"
				class="max-w-[70ch] text-meta text-balance text-severity-critical-text"
			>{t.dateReversed}</p>{/if}</div>
	</div>
</div>
