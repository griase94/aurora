<script lang="ts">
	/**
	 * MoneyRangeFacet: „Betrag von / bis“, typed the German way.
	 *
	 * Each field reads de-DE money (`12,50`, `1.250`, `12.50`, `50 €`) into
	 * integer cents with the matcher's own parser, so a range typed here and
	 * an amount typed in the search mean the same number. A field applies on
	 * Enter or when it loses focus, never per keystroke (`1` on the way to
	 * `120` must not flash the list).
	 *
	 * Refused input gets the invalid treatment: the red edge and the in-field
	 * icon from FIELD_CLASS, the sentence under the field through FieldGroup
	 * (`aria-describedby`), together with focus. A refused value is not applied,
 * and neither is one that equals what is committed (a blur that changes
 * nothing). Both ends read „beliebig“ while open.
	 */
	import { FieldGroup } from '../field-group/index.js';
	import { Input } from '../input/index.js';
	import { formatMoney } from '../money/index.js';
	import { parseMoneyToken } from '../../../engines/query/tokens.js';
	import type { FacetBodyProps } from './facet-body.js';
	import { useListFormat } from './use-list-format.js';

	let { facet: _facet, value, onChange, idPrefix, messages: ownMessages }: FacetBodyProps = $props();

	const lf = useListFormat(() => ownMessages);
	const t = lf.messages;
	/** The examples the refusals give, in the locale's own decimal mark. */
	const example = $derived({
		cents: new Intl.NumberFormat(lf.locale, { minimumFractionDigits: 2 }).format(12.5),
		whole: new Intl.NumberFormat(lf.locale).format(100)
	});
	const committed = $derived(value?.kind === 'money-range' ? value : undefined);

	/** A cents value as the field writes it: „12,50“, without the € sign. */
	function asField(cents: number | undefined): string {
		return cents === undefined ? '' : formatMoney(cents).replace(/\s*€$/, '');
	}

	let minText = $state('');
	let maxText = $state('');
	let seen = '';
	$effect.pre(() => {
		const key = `${committed?.min ?? ''}|${committed?.max ?? ''}`;
		if (key === seen) return;
		seen = key;
		minText = asField(committed?.min);
		maxText = asField(committed?.max);
	});

	function read(text: string): number | undefined | null {
		const t = text.trim();
		if (!t) return undefined;
		return parseMoneyToken(t);
	}

	const minCents = $derived(read(minText));
	const maxCents = $derived(read(maxText));
	let touched = $state<{ min: boolean; max: boolean }>({ min: false, max: false });

	const minError = $derived(
		touched.min && minCents === null ? t.notAnAmount(example.cents) : undefined
	);
	const maxError = $derived.by(() => {
		if (!touched.max) return undefined;
		if (maxCents === null) return t.notAnAmount(example.whole);
		if (typeof minCents === 'number' && typeof maxCents === 'number' && maxCents < minCents) {
			return t.amountReversed;
		}
		return undefined;
	});

	function apply(which: 'min' | 'max') {
		touched = { ...touched, [which]: true };
		if (minCents === null || maxCents === null) return;
		if (typeof minCents === 'number' && typeof maxCents === 'number' && maxCents < minCents) return;
		const next = { min: minCents, max: maxCents };
		seen = `${next.min ?? ''}|${next.max ?? ''}`;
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
					aria-invalid={minError ? true : undefined}
					aria-describedby={minError ? `${idPrefix}-min-error` : describedBy}
					class="peer pr-8 text-right tabular-nums aria-invalid:pr-14"
					data-testid="{idPrefix}-min"
					onkeydown={(e) => onKeydown(e, 'min')}
					onblur={() => apply('min')}
				/>
				<span
					aria-hidden="true"
					class="pointer-events-none absolute inset-y-0 right-3 grid place-items-center text-body text-ink-500 peer-aria-invalid:right-9"
					>€</span
				>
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
					class="peer pr-8 text-right tabular-nums aria-invalid:pr-14"
					data-testid="{idPrefix}-max"
					onkeydown={(e) => onKeydown(e, 'max')}
					onblur={() => apply('max')}
				/>
				<span
					aria-hidden="true"
					class="pointer-events-none absolute inset-y-0 right-3 grid place-items-center text-body text-ink-500 peer-aria-invalid:right-9"
					>€</span
				>
			</div>
		{/snippet}
	</FieldGroup>
	<!-- The sentences span both columns (the Bis column alone broke „Bis ist
	     kleiner als Von …“ into three lines), each still tied to its own
	     field. A region that is always there, so a sentence is announced as it
	     appears; empty, it gives the grid's row gap back. The fields draw the
	     invalid icon themselves (FIELD_CLASS). -->
	<div aria-live="polite" class="min-w-0 empty:-mt-3 @[16rem]:col-span-2">{#if minError}<p
				id="{idPrefix}-min-error"
				data-slot="field-error"
				class="max-w-[70ch] text-meta text-balance text-severity-critical-text"
			>{minError}</p>{/if}{#if maxError}<p
				id="{idPrefix}-max-error"
				data-slot="field-error"
				class="max-w-[70ch] text-meta text-balance text-severity-critical-text"
			>{maxError}</p>{/if}</div>
</div>
</div>
