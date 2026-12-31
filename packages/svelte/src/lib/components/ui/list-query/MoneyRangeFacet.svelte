<script lang="ts">
	/**
	 * MoneyRangeFacet: an amount from and to, typed as the reader writes it.
	 *
	 * Each field reads money in AuroraContext's locale and currency (German
	 * `1.250,50`, English `1,250.50`, with or without the symbol) into integer
	 * minor units with the MoneyField's reader (`facet-money.ts`), and carries
	 * the currency's own symbol; without a currency it holds a plain number.
	 * A field applies on Enter or when it loses focus, never per keystroke
	 * (`1` on the way to `120` must not flash the list).
	 *
	 * Refused input gets the invalid treatment: the red edge and the in-field
	 * icon from FIELD_CLASS, the sentence under the field through FieldGroup
	 * (`aria-describedby`), together with focus. A refused value is not applied,
 * and neither is one that equals what is committed (a blur that changes
 * nothing). Both ends read „beliebig“ while open.
	 */
	import { FieldGroup } from '../field-group/index.js';
	import { Input } from '../input/index.js';
	import { cn } from '../../../utils.js';
	import type { FacetBodyProps } from './facet-body.js';
	import { facetMoney } from './facet-money.js';
	import { useListFormat } from './use-list-format.js';

	let { facet: _facet, value, onChange, idPrefix, messages: ownMessages }: FacetBodyProps = $props();

	const lf = useListFormat(() => ownMessages);
	const t = lf.messages;
	const money = $derived(facetMoney(lf));
	/** The examples the refusals give, as the field itself writes them. */
	const example = $derived({
		cents: money.write(1250),
		whole: new Intl.NumberFormat(lf.locale, { numberingSystem: 'latn' }).format(100)
	});
	/** Room for the symbol; a code (`CHF`) needs more than a sign does. */
	const markRoom = $derived.by(() => {
		if (!money.mark) return '';
		const long = money.mark.text.length > 2;
		if (money.mark.first) return long ? 'pl-12' : 'pl-8';
		return long ? 'pr-12 aria-invalid:pr-18' : 'pr-8 aria-invalid:pr-14';
	});
	const committed = $derived(value?.kind === 'money-range' ? value : undefined);

	/** An amount as the field writes it: „12,50“, without the symbol. */
	function asField(cents: number | undefined): string {
		return cents === undefined ? '' : money.write(cents);
	}

	const rangeKey = (r: { min?: number; max?: number } | undefined) =>
		`${lf.locale}|${lf.currency ?? ''}|${r?.min ?? ''}|${r?.max ?? ''}`;

	let minText = $state('');
	let maxText = $state('');
	let seen = '';
	/** Which end was refused, and whether the range was: decided when a field is applied, gone with the next key. */
	let touched = $state<{ min: boolean; max: boolean }>({ min: false, max: false });
	let reversed = $state(false);
	$effect.pre(() => {
		// The locale and currency too: a runtime switch writes the range anew.
		const key = rangeKey(committed);
		if (key === seen) return;
		seen = key;
		minText = asField(committed?.min);
		maxText = asField(committed?.max);
		touched = { min: false, max: false };
		reversed = false;
	});

	const minCents = $derived(money.read(minText));
	const maxCents = $derived(money.read(maxText));

	const minError = $derived(
		touched.min && minCents === null ? t.notAnAmount(example.cents) : undefined
	);
	const maxError = $derived(
		reversed
			? t.amountReversed
			: touched.max && maxCents === null
				? t.notAnAmount(example.whole)
				: undefined
	);

	/** A key in a field takes its refusal back until the field is applied again. */
	function typing(which: 'min' | 'max') {
		touched = { ...touched, [which]: false };
		reversed = false;
	}

	function apply(which: 'min' | 'max') {
		// The end that cannot be read says so, also when the other one was left:
		// it is the reason nothing is applied.
		touched = {
			min: which === 'min' || touched.min || minCents === null,
			max: which === 'max' || touched.max || maxCents === null
		};
		if (minCents === null || maxCents === null) return;
		reversed = minCents !== undefined && maxCents !== undefined && maxCents < minCents;
		if (reversed) return;
		const next = { min: minCents, max: maxCents };
		seen = rangeKey(next);
		if (next.min !== undefined) minText = asField(next.min);
		if (next.max !== undefined) maxText = asField(next.max);
		// Tabbing through the fields (the rail is always open) commits nothing
		// that is already committed: no reload, no Back entry.
		if (next.min === committed?.min && next.max === committed?.max) return;
		onChange(next.min === undefined && next.max === undefined ? null : { kind: 'money-range', ...next });
	}

	function onKeydown(e: KeyboardEvent, which: 'min' | 'max') {
		if (e.key === 'Enter') {
			e.preventDefault();
			apply(which);
		}
	}
</script>

{#snippet currencyMark()}
	{#if money.mark}
		<span
			aria-hidden="true"
			data-slot="money-range-currency"
			class={cn(
				'pointer-events-none absolute inset-y-0 grid place-items-center text-body text-placeholder',
				money.mark.first ? 'left-3' : 'right-3 peer-aria-invalid:right-9'
			)}>{money.mark.text}</span
		>
	{/if}
{/snippet}

<div class="@container min-w-0" data-slot="money-range-facet">
<!-- Side by side from 18rem, stacked below: the one pair rule of
     DateRangeFacet, so Betrag and Eingereicht never disagree in one sheet. -->
<div class="grid min-w-0 gap-3 @[18rem]:grid-cols-2" data-slot="range-pair">
	<FieldGroup label={t.from} for="{idPrefix}-min">
		{#snippet children({ describedBy })}
			<div class="relative">
				<Input
					id="{idPrefix}-min"
					inputmode="decimal"
					autocomplete="off"
					bind:value={minText}
					placeholder={t.anyAmount}
					aria-invalid={minError || reversed ? true : undefined}
					aria-describedby={minError ? `${idPrefix}-min-error` : reversed ? `${idPrefix}-max-error` : describedBy}
					class={cn('peer text-right tabular-nums', markRoom)}
					data-testid="{idPrefix}-min"
					oninput={() => typing('min')}
					onkeydown={(e) => onKeydown(e, 'min')}
					onblur={() => apply('min')}
				/>
				{@render currencyMark()}
			</div>
		{/snippet}
	</FieldGroup>
	<FieldGroup label={t.to} for="{idPrefix}-max">
		{#snippet children({ describedBy })}
			<div class="relative">
				<Input
					id="{idPrefix}-max"
					inputmode="decimal"
					autocomplete="off"
					bind:value={maxText}
					placeholder={t.anyAmount}
					aria-invalid={maxError ? true : undefined}
					aria-describedby={maxError ? `${idPrefix}-max-error` : describedBy}
					class={cn('peer text-right tabular-nums', markRoom)}
					data-testid="{idPrefix}-max"
					oninput={() => typing('max')}
					onkeydown={(e) => onKeydown(e, 'max')}
					onblur={() => apply('max')}
				/>
				{@render currencyMark()}
			</div>
		{/snippet}
	</FieldGroup>
</div>
<!-- The sentences stand under both columns (the Bis column alone broke „Bis
     ist kleiner als Von …“ into three lines), each still tied to its own
     field. A region that is always there, so a sentence is announced as it
     appears; outside the grid, whose row gap an empty row would still take.
     The fields draw the invalid icon themselves (FIELD_CLASS). -->
<div aria-live="polite" class="min-w-0 not-empty:mt-3">{#if minError}<p
				id="{idPrefix}-min-error"
				data-slot="field-error"
				class="max-w-(--au-field-line-width,60ch) text-meta text-balance text-severity-critical-text"
			>{minError}</p>{/if}{#if maxError}<p
				id="{idPrefix}-max-error"
				data-slot="field-error"
				class="max-w-(--au-field-line-width,60ch) text-meta text-balance text-severity-critical-text"
			>{maxError}</p>{/if}</div>
</div>
