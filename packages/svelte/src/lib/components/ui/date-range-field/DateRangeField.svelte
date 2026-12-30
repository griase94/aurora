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
		/**
		 * The first and the last day, ISO, both part of the period. A day is `""` while its field is empty or
		 * refuses what stands in it, a last day before the first included: `value` never holds a period that
		 * runs backwards.
		 */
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
		/** Both days are needed, or only the one it names: `"from"` for a period that may have no end yet. */
		required?: boolean | 'from' | 'to';
		/** Marks both labels "optional", or only the one it names. */
		optional?: boolean | 'from' | 'to';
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
	import { untrack } from 'svelte';
	import { announce } from '../../../a11y/announce.js';
	import { isoToDisplay } from '../../../engines/date/input.js';
	import { dateOrderOf } from '../../../engines/date/order.js';
	import { cn } from '../../../utils.js';
	import { useAurora, useMessages } from '../_shared/aurora-context.js';
	import { fieldWidthKnob } from '../_shared/control-size.js';
	import DateQuickPicks from '../date-field/DateQuickPicks.svelte';
	import type { DateRangeEnd } from '../date-field/date-range-marks.js';
	import type { DateFieldProps } from '../date-field/index.js';
	import DateRangeHalf from './DateRangeHalf.svelte';
	import { isDay, resolveRangePresets, spokenPeriod } from './date-range-presets.js';
	import { dateRangeFieldMessages } from './messages.js';

	type FieldState = Parameters<NonNullable<DateFieldProps['onstate']>>[0];
	type Half = 'from' | 'to';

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
		optional = false,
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

	const interval = (p: DateRangeValue) => `${p.from}/${p.to}`;
	const dayOf = (day: string | undefined) => (isDay(day ?? '') ? day! : '');
	const daysOf = (v: DateRangeValue | undefined) => ({ from: dayOf(v?.from), to: dayOf(v?.to) });

	/**
	 * What the two fields hold. `value` is the same but for a last day the start
	 * has moved past: its field keeps it and says why, the page gets none.
	 */
	let held = $state.raw(untrack(() => daysOf(value)));
	const from = $derived(held.from);
	const to = $derived(held.to);
	/** The pair as `value` last held it, to tell a write of the page from our own. */
	let known = untrack(() => interval(daysOf(value)));

	/** What each field reads now: a day it refused is not in `held`. */
	const states: Partial<Record<Half, FieldState>> = {};
	const ends: Partial<Record<Half, DateRangeEnd>> = {};

	/** The fields' new days, given to the page. */
	function give(next: DateRangeValue) {
		const was = { held, known };
		const given = next.from && next.to && next.to < next.from ? { from: next.from, to: '' } : next;
		held = next;
		value = given;
		const after = daysOf(value);
		known = interval(after);
		// The page took another pair, or none: the fields go back to what it holds.
		if (known !== interval(given)) held = known === was.known ? was.held : after;
	}

	$effect.pre(() => {
		const now = daysOf(value);
		untrack(() => {
			if (interval(now) === known) return;
			known = interval(now);
			held = now;
			// The page wrote the pair: a refused text belonged to the old one, and
			// could read as fine beside the new days while `value` holds nothing.
			for (const half of ['from', 'to'] as const)
				if (!now[half] && states[half]?.verdict === 'invalid') ends[half]?.empty();
		});
	});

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

	/**
	 * A start on its way (`12.1` before `12.10.`) is a day for a moment. The end
	 * keeps the bound it had until then, or it would turn red for a day nobody meant.
	 */
	let growing = $state(false);
	const stood: { min?: string; minError?: string } = {};
	const endBound = $derived({ ...(growing ? stood : Object.assign(stood, { min: toMin, minError: toMinError })) });
	function startTyping(now: boolean) {
		untrack(() => {
			if (now === growing) return;
			growing = now;
			if (!now && to && from && to < from) ends.to?.wake();
		});
	}

	/** A last day its field would take now. */
	const fits = (day: string) =>
		isDay(day) &&
		!(toMin && day < toMin) &&
		!(max && day > max) &&
		!(years && (Number(day.slice(0, 4)) < years[0] || Number(day.slice(0, 4)) > years[1]));

	/** A field reports only what the person changed, once `value` holds it. */
	function edited(half: Half) {
		if (half === 'from') {
			// A last day that was refused for the old start, and fits the new one,
			// stands in its field as valid now: the period takes it with this change.
			const waiting = states.to?.verdict === 'invalid' ? (states.to.parsed ?? '') : '';
			if (to === '' && fits(waiting)) {
				give({ from, to: waiting });
				ends.to?.dismissError();
			}
			// The end is wrong now though nobody touched it: its field says so aloud.
			else if (to && from && to < from && !growing) ends.to?.wake();
		}
		onValueChange?.(daysOf(value));
	}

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
		const before = known;
		give({ from: preset.from, to: preset.to });
		if (known === before) return;
		// What the server said was about the days that stood there.
		ends.from?.dismissError();
		ends.to?.dismissError();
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
			required={required === true || required === 'from'}
			optional={optional === true || optional === 'from'}
			bind:value={() => from, (day) => give({ from: day ?? '', to })}
			other={to}
			{min}
			onValueChange={() => edited('from')}
			onstate={(s) => (states.from = s)}
			typing={startTyping}
			hold={(end) => (ends.from = end)}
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
			required={required === true || required === 'to'}
			optional={optional === true || optional === 'to'}
			bind:value={() => to, (day) => give({ from, to: day ?? '' })}
			other={from}
			min={endBound.min}
			minError={endBound.minError}
			onValueChange={() => edited('to')}
			onstate={(s) => (states.to = s)}
			hold={(end) => (ends.to = end)}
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
			.date-range-halves > :global(.date-range-half > :where(:not(:first-child))) {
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
				/* Read-only the lock takes no more room than the calendar did. */
				--_lock-gap: 0px;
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
		/* The pill of a suggestion belongs to the field: 8 px under its frame, 12 px over them. */
		.date-range-halves[data-presets] :global([data-chips]:has(.smart-chip)) {
			--_form-gap: -0.3rem;
		}
		/* A grid, so the row can scroll in it and its margins stay inside. */
		.date-range-presets {
			display: grid;
			grid-template-columns: minmax(0, 1fr);
			margin-block-start: 0.25rem;
		}
		/* A suggestion under the first day answers a finger down to here
		   (form-rhythm.css): the ready periods keep their own ground. */
		@media (any-pointer: coarse) {
			.date-range-presets {
				position: relative;
				z-index: 1;
			}
		}
	}
</style>
