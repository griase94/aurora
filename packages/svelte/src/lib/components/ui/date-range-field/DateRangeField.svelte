<script lang="ts" module>
	import type { HTMLAttributes } from 'svelte/elements';
	import type { WithElementRef } from '../../../utils.js';
	import type { FieldWidth } from '../_shared/control-size.js';
	import type { DateRangePreset } from './date-range-presets.js';
	import type { DateRangeFieldMessages } from './messages.js';

	/** The two days, ISO (`2026-10-01`), each "" while it is empty. */
	export interface DateRangeValue {
		from: string;
		to: string;
	}

	export type DateRangeFieldProps = WithElementRef<Omit<HTMLAttributes<HTMLDivElement>, 'children'>, HTMLDivElement> & {
		/** The first and the last day, ISO, each `""` while it is empty; both days belong to the period. */
		value?: DateRangeValue;
		/** Fires once for each change the person makes, a preset included, with both days. */
		onValueChange?: (value: DateRangeValue) => void;
		/** The name of the first day in the form's post (ISO). */
		fromName?: string;
		/** The name of the last day in the form's post (ISO). */
		toName?: string;
		/** The earliest day of both, ISO. */
		min?: string;
		/** The latest day of both, ISO. */
		max?: string;
		/** Both days are needed. Without it either may stay empty: an open start or an open end. */
		required?: boolean;
		disabled?: boolean;
		readonly?: boolean;
		/** Caps the pair, not each field; default `full`. Side by side it keeps at least 18rem. */
		width?: FieldWidth;
		/** Names the pair for a screen reader; default "Period". Not drawn: a visible heading is a `Fieldset`. */
		label?: string;
		/** Overrides the two labels, `from` and `to`. */
		labels?: { from?: string; to?: string };
		/** Quiet help under each field, `from` and `to`. */
		hints?: { from?: string; to?: string };
		/** Server or form errors under each field, `from` and `to`; one goes with the next edit of its field. */
		errors?: { from?: string; to?: string };
		/** Ready periods under the fields: a name (`last-month`) or one of the app's own. This month, quarter and year stop at `min` and `max`; any other that reaches over one is left out. */
		presets?: DateRangePreset[];
		/** Inclusive year range of the calendars' year list, as DateField's. */
		years?: [from: number, to: number];
		/** The day "today" is, ISO; default the app's (AuroraContext). */
		today?: string;
		/** Overrides the component's own words. */
		messages?: Partial<DateRangeFieldMessages>;
	};
</script>

<!--
@component
A period of days: two DateFields, from and to, as one answer. The end cannot
lie before the start, each calendar shows the period and opens where the other
day lies, and ready periods fill both. A stay, an absence, the days of an export.
-->
<script lang="ts">
	import { announce } from '../../../a11y/announce.js';
	import { isoToDisplay } from '../../../engines/date/input.js';
	import { dateOrderOf } from '../../../engines/date/order.js';
	import { cn } from '../../../utils.js';
	import { useAurora, useMessages } from '../_shared/aurora-context.js';
	import { fieldWidthKnob } from '../_shared/control-size.js';
	import DateQuickPicks from '../date-field/DateQuickPicks.svelte';
	import type { DateFieldProps } from '../date-field/index.js';
	import DateRangeHalf from './DateRangeHalf.svelte';
	import { isDay, resolveRangePresets, spokenPeriod } from './date-range-presets.js';
	import { dateRangeFieldMessages } from './messages.js';

	type FieldState = Parameters<NonNullable<DateFieldProps['onstate']>>[0];

	let {
		ref = $bindable(null),
		class: className,
		id,
		value = $bindable({ from: '', to: '' }),
		onValueChange,
		fromName,
		toName,
		min,
		max,
		required = false,
		disabled = false,
		readonly = false,
		width,
		label,
		labels,
		hints,
		errors,
		presets,
		years,
		today: todayProp,
		messages,
		...rest
	}: DateRangeFieldProps = $props();

	const uid = $props.id();
	const base = $derived(id ?? uid);
	const aurora = useAurora();
	const m = useMessages(dateRangeFieldMessages, () => messages);
	const today = $derived(todayProp ?? aurora.today());

	const from = $derived(isDay(value?.from ?? '') ? value.from : '');
	const to = $derived(isDay(value?.to ?? '') ? value.to : '');

	/**
	 * The end's own lower bound: the start. DateField does the rest with it, the
	 * sentence, the greyed days, the held submit and the summary's line. The
	 * start has no bound of the end: one mistake is told once, at the end.
	 */
	const startsLater = $derived(from !== '' && (!min || from >= min));
	const toMin = $derived(startsLater ? from : min);
	const toMinError = $derived(
		// Written as the field beside it writes the day.
		startsLater ? m.beforeStart(isoToDisplay(from, dateOrderOf(aurora.locale))) : undefined
	);

	/** What the end's field reads now: a day it refused is not in `value`. */
	let toState: FieldState | undefined;

	/** A field reports only what the person changed, once `value` holds it. */
	function edited(half: 'from' | 'to') {
		// A last day that was refused for the old start, and fits the new one,
		// stands in its field as valid now: the period takes it with this change.
		if (half === 'from' && to === '' && toState?.verdict === 'invalid') {
			const waiting = toState.parsed ?? '';
			if (isDay(waiting) && !(toMin && waiting < toMin) && !(max && waiting > max)) value = { from, to: waiting };
		}
		onValueChange?.({ from, to });
	}

	const interval = (p: DateRangeValue) => `${p.from}/${p.to}`;
	const offered = $derived(
		readonly ? [] : resolveRangePresets(presets, { today, min, max, years, names: m.presets })
	);
	const picks = $derived(offered.map((p) => ({ key: p.key, label: p.label, iso: interval(p) })));

	function takePreset(picked: string) {
		const preset = offered.find((p) => interval(p) === picked);
		if (!preset) return;
		// Under a finger the keypad has nothing left to do.
		const active = document.activeElement;
		if (active instanceof HTMLInputElement && ref?.contains(active) && window.matchMedia?.('(pointer: coarse)').matches)
			active.blur();
		const before = interval({ from, to });
		value = { from: preset.from, to: preset.to };
		if (interval({ from, to }) === before) return;
		announce(spokenPeriod(from, to, { locale: aurora.locale, through: m.through }), { from: ref ?? undefined });
		onValueChange?.({ from, to });
	}

	// ── the room of a half ─────────────────────────────────────────────────
	/**
	 * A whole date, its status and its calendar need 12.5rem in one frame.
	 * Under that the status takes the calendar glyph's place while it shows, as
	 * for every paired date.
	 */
	let halves = $state<HTMLElement | null>(null);
	let close = $state(false);
	$effect(() => {
		const el = halves;
		if (!el || typeof ResizeObserver === 'undefined') return;
		const read = () => {
			const half = el.firstElementChild?.clientWidth ?? 0;
			const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
			close = half > 0 && half < 12.5 * rem;
		};
		read();
		const ro = new ResizeObserver(read);
		ro.observe(el);
		return () => ro.disconnect();
	});

	const words = $derived({ start: m.start, end: m.end, inside: m.inside });
	const shared = $derived({
		max,
		required,
		disabled,
		readonly,
		years,
		today,
		words,
		statusAt: close ? ('badge' as const) : undefined
	});
</script>

<div
	bind:this={ref}
	{id}
	role="group"
	aria-label={label ?? m.label}
	data-slot="date-range-field"
	data-disabled={disabled ? '' : undefined}
	data-readonly={readonly ? '' : undefined}
	class={cn('@container/date-range-field min-w-0 [contain-intrinsic-inline-size:20rem]', className)}
	{...rest}
>
	<div
		bind:this={halves}
		class="date-range-halves"
		data-presets={picks.length ? '' : undefined}
		style:--au-field-width={fieldWidthKnob(width)}
	>
		<DateRangeHalf
			{...shared}
			half="from"
			id="{base}-from"
			name={fromName}
			label={labels?.from ?? m.from}
			calendarName={labels?.from ?? m.start}
			hint={hints?.from}
			error={errors?.from}
			bind:value={() => from, (day) => (value = { from: day ?? '', to })}
			other={to}
			{min}
			onValueChange={() => edited('from')}
		/>
		<DateRangeHalf
			{...shared}
			half="to"
			id="{base}-to"
			name={toName}
			label={labels?.to ?? m.to}
			calendarName={labels?.to ?? m.end}
			hint={hints?.to}
			error={errors?.to}
			bind:value={() => to, (day) => (value = { from, to: day ?? '' })}
			other={from}
			min={toMin}
			minError={toMinError}
			onValueChange={() => edited('to')}
			onstate={(s) => (toState = s)}
		/>
	</div>
	{#if picks.length}
		<div class="date-range-presets" data-slot="date-range-field-presets">
			<DateQuickPicks
				{picks}
				value={interval({ from, to })}
				{disabled}
				label={m.presetGroup}
				testIdPrefix="date-range-field-preset"
				testIdKey={(key) => key}
				onpick={takePreset}
			/>
		</div>
	{/if}
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		/* One column while the pair is narrow: two rows of the form around it. */
		.date-range-halves {
			--_least: 18rem;
			display: grid;
			grid-template-columns: minmax(0, 1fr);
			/* `width` caps the pair, never under two whole dates side by side, and
			   that floor fills a column hardly wider too (see fieldWidthKnob). */
			max-inline-size: max(var(--au-field-width, 100%), var(--_least), (1.25 * var(--_least) - 100%) * 9999);
		}
		.date-range-halves > :global(.date-range-half) {
			--au-field-width: initial;
		}
		.date-range-halves > :global(.date-range-half + .date-range-half) {
			margin-block-start: var(--_form-gap, var(--space-stack, 1rem));
		}
		/* Side by side the labels share a row and so do the frames, however many
		   lines a label takes or a sentence under one of them. The step between
		   the rows is a margin, so a line that keeps no room gives its own back,
		   as in a FieldGroup by itself. Important: FieldGroup's utilities say
		   `flex`. */
		@container date-range-field (inline-size >= 18rem) {
			.date-range-halves {
				grid-template-columns: repeat(2, minmax(0, 1fr));
				grid-template-rows: repeat(3, auto);
				column-gap: 0.75rem;
			}
			.date-range-halves > :global(.date-range-half) {
				display: grid !important;
				grid-row: span 3;
				grid-template-rows: subgrid;
				grid-template-columns: minmax(0, 1fr);
				gap: 0 !important;
				align-items: start;
			}
			.date-range-halves > :global(.date-range-half + .date-range-half) {
				margin-block-start: 0;
			}
			.date-range-halves > :global(.date-range-half > :first-child) {
				align-self: end;
			}
			.date-range-halves > :global(.date-range-half > * + *) {
				margin-block-start: var(--space-label, 0.375rem);
			}
		}

		/* A whole date in half a phone column: the steps of a paired date. First
		   the insets and the calendar's zone give way, never the date. */
		.date-range-halves :global([data-slot='date-field']) {
			container-type: inline-size;
			contain-intrinsic-inline-size: 8.625rem;
		}
		@container (max-width: 11rem) {
			.date-range-halves :global(.date-shell) {
				--smart-pad-x: 0.625rem;
				--smart-gap: 0.375rem;
				--smart-glyph-zone: min(2.25rem, 36px);
			}
			/* The format's letters are wider than the digits of any date. */
			.date-range-halves :global(.date-shell .smart-input::placeholder) {
				font-size: var(--text-body);
			}
		}
		@container (max-width: 9rem) {
			.date-range-halves :global(.date-shell) {
				--smart-pad-x: 0.5rem;
				--smart-glyph-zone: min(2rem, 32px);
			}
		}

		/* What stands right above the ready periods has them as its neighbour, not
		   the form's gap: a sentence ends above them instead of reaching in. */
		.date-range-halves[data-presets] > :global(.date-range-half:last-child) {
			--_form-gap: 0.575rem;
		}
		@container date-range-field (inline-size >= 18rem) {
			.date-range-halves[data-presets] > :global(.date-range-half) {
				--_form-gap: 0.575rem;
			}
		}
		/* A grid, so the row can scroll in it and its margins stay inside. */
		.date-range-presets {
			display: grid;
			grid-template-columns: minmax(0, 1fr);
			margin-block-start: 0.25rem;
		}
	}
</style>
